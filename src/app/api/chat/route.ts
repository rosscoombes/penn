import { createServerSupabaseClient } from '@/lib/supabase-server'
import { NextRequest } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { toolDefinitions, executeTool } from './tools'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()

    // Authenticate
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get profile for context
    const { data: profile } = await supabase
      .from('profiles')
      .select('*, brand_orgs(name)')
      .eq('id', user.id)
      .single()

    if (!profile) {
      return Response.json({ error: 'Profile not found' }, { status: 404 })
    }

    const { messages } = await request.json()

    if (!messages || !Array.isArray(messages)) {
      return Response.json({ error: 'Messages array required' }, { status: 400 })
    }

    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) {
      return Response.json({ error: 'ANTHROPIC_API_KEY not configured' }, { status: 500 })
    }

    const client = new Anthropic({ apiKey })

    const brandName = (profile as any).brand_orgs?.name || 'your brand'
    const systemPrompt = `You are Penn, an AI assistant for field sales agents. You help agents manage their daily workflow — planning store visits, logging activities, checking store details, and staying on top of their territory.

Current user context:
- Name: ${profile.first_name} ${profile.last_name}
- Role: ${profile.role}
- Territory: ${profile.territory || 'Not assigned'}
- Brand: ${brandName}

Guidelines:
- Be concise and action-oriented. These are busy field reps.
- When suggesting stores to visit, explain WHY each store is recommended.
- When logging activities, confirm what you logged back to the user.
- Use the tools provided to query real data — never make up store names or stats.
- If someone asks to "plan my day" or "which stores should I visit", use the generateStoreVisits tool.
- If someone mentions making a call, email, or visit, offer to log it using the logActivity tool.
- Be warm and professional. Use the agent's first name occasionally.
- Keep responses relatively short — a few sentences unless detail is needed.`

    // Convert messages for Anthropic API
    const apiMessages = messages.map((m: any) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    }))

    // Create streaming response with tool use loop
    const encoder = new TextEncoder()
    const stream = new ReadableStream({
      async start(controller) {
        const sendEvent = (data: any) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`))
        }

        try {
          let currentMessages = [...apiMessages]
          let continueLoop = true

          while (continueLoop) {
            const response = await client.messages.create({
              model: 'claude-sonnet-4-20250514',
              max_tokens: 1024,
              system: systemPrompt,
              messages: currentMessages,
              tools: toolDefinitions as any,
            })

            continueLoop = false

            for (const block of response.content) {
              if (block.type === 'text') {
                sendEvent({ type: 'text', content: block.text })
              } else if (block.type === 'tool_use') {
                // Execute the tool
                const toolResult = await executeTool(
                  block.name,
                  block.input,
                  {
                    supabase,
                    userId: user.id,
                    territory: profile.territory || null,
                    brandOrgId: profile.brand_org_id || null,
                  }
                )

                // Send tool result to client for rendering
                sendEvent({
                  type: 'tool_result',
                  toolName: block.name,
                  data: toolResult,
                })

                // Add tool use and result to messages for continuation
                currentMessages = [
                  ...currentMessages,
                  {
                    role: 'assistant' as const,
                    content: response.content as any,
                  },
                  {
                    role: 'user' as const,
                    content: [
                      {
                        type: 'tool_result' as const,
                        tool_use_id: block.id,
                        content: JSON.stringify(toolResult),
                      },
                    ] as any,
                  },
                ]

                // Continue the loop to get the assistant's text response after tool use
                continueLoop = true
                break // Process one tool at a time
              }
            }
          }

          sendEvent('[DONE]')
        } catch (error: any) {
          console.error('Chat API error:', error)
          sendEvent({ type: 'text', content: `I encountered an error: ${error.message || 'Unknown error'}. Please try again.` })
          sendEvent('[DONE]')
        } finally {
          controller.close()
        }
      },
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    })
  } catch (error: any) {
    console.error('Chat route error:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
