'use client'

import { useState, useRef, useEffect, useCallback } from 'react'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  toolResults?: ToolResultCard[]
  createdAt: Date
}

interface ToolResultCard {
  toolName: string
  data: any
}

const QUICK_PROMPTS = [
  { label: '📍 Plan my visits', prompt: 'Which stores should I visit today? Prioritise ones I haven\'t visited recently.' },
  { label: '📞 Log a call', prompt: 'I just made a phone call to a store, help me log it.' },
  { label: '📊 My stats', prompt: 'Show me a summary of my activity this week.' },
  { label: '🏪 Dormant stores', prompt: 'Which stores in my territory haven\'t ordered recently?' },
]

export default function ChatWindow() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages, scrollToBottom])

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 160) + 'px'
    }
  }, [input])

  const sendMessage = async (text?: string) => {
    const messageText = text || input.trim()
    if (!messageText || isStreaming) return

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: messageText,
      createdAt: new Date(),
    }

    setMessages(prev => [...prev, userMessage])
    setInput('')
    setIsStreaming(true)

    // Build messages array for API
    const apiMessages = [...messages, userMessage].map(m => ({
      role: m.role,
      content: m.content,
    }))

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: apiMessages }),
      })

      if (!response.ok) {
        throw new Error('Chat request failed')
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()

      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: '',
        toolResults: [],
        createdAt: new Date(),
      }

      setMessages(prev => [...prev, assistantMessage])

      if (reader) {
        let buffer = ''
        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6)
              if (data === '[DONE]') continue

              try {
                const parsed = JSON.parse(data)
                if (parsed.type === 'text') {
                  setMessages(prev => {
                    const updated = [...prev]
                    const lastIndex = updated.length - 1
                    const last = updated[lastIndex]
                    if (last && last.role === 'assistant') {
                      updated[lastIndex] = {
                        ...last,
                        content: last.content + parsed.content
                      }
                    }
                    return updated
                  })
                } else if (parsed.type === 'tool_result') {
                  setMessages(prev => {
                    const updated = [...prev]
                    const lastIndex = updated.length - 1
                    const last = updated[lastIndex]
                    if (last && last.role === 'assistant') {
                      updated[lastIndex] = {
                        ...last,
                        toolResults: [
                          ...(last.toolResults || []),
                          { toolName: parsed.toolName, data: parsed.data },
                        ]
                      }
                    }
                    return updated
                  })
                }
              } catch {
                // skip malformed JSON
              }
            }
          }
        }
      }
    } catch (error) {
      setMessages(prev => [
        ...prev.filter(m => m.role !== 'assistant' || m.content !== ''),
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: 'Sorry, I couldn\'t process that. Please check your connection and try again.',
          createdAt: new Date(),
        },
      ])
    } finally {
      setIsStreaming(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const isEmpty = messages.length === 0

  return (
    <div className="flex flex-col h-full" style={{ background: 'var(--penn-bg)' }}>
      {/* Messages area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6">
        <div className="max-w-3xl mx-auto py-6">
          {isEmpty ? (
            /* Welcome state */
            <div className="flex flex-col items-center justify-center min-h-[60vh]">
              <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-6"
                style={{ background: 'var(--penn-accent-subtle)' }}
              >
                <span className="text-3xl">💬</span>
              </div>
              <h1 className="text-2xl font-bold text-[var(--penn-text)] mb-2">
                Good morning! 👋
              </h1>
              <p className="text-[var(--penn-text-secondary)] text-center max-w-md mb-8">
                I&apos;m your Penn AI assistant. I can help you plan store visits,
                log activities, check store details, and more.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-lg">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp.label}
                    onClick={() => sendMessage(qp.prompt)}
                    className="glass-card px-4 py-3 text-left text-sm hover:border-[var(--penn-accent)] transition-colors cursor-pointer"
                    style={{ color: 'var(--penn-text-secondary)' }}
                  >
                    <span className="block font-medium text-[var(--penn-text)] mb-0.5">{qp.label}</span>
                    <span className="text-xs" style={{ color: 'var(--penn-text-muted)' }}>
                      {qp.prompt.substring(0, 60)}…
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* Message list */
            <div className="space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex animate-slide-up ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                      message.role === 'user'
                        ? 'rounded-br-md'
                        : 'rounded-bl-md'
                    }`}
                    style={{
                      background: message.role === 'user' ? 'var(--penn-chat-user)' : 'var(--penn-chat-assistant)',
                      color: 'var(--penn-text)',
                      border: message.role === 'assistant' ? '1px solid var(--penn-border)' : 'none',
                    }}
                  >
                    {/* Tool result cards */}
                    {message.toolResults && message.toolResults.length > 0 && (
                      <div className="space-y-2 mb-3">
                        {message.toolResults.map((tr, i) => (
                          <ToolResultDisplay key={i} toolName={tr.toolName} data={tr.data} />
                        ))}
                      </div>
                    )}
                    <div className="text-sm whitespace-pre-wrap leading-relaxed">
                      {message.content}
                    </div>
                  </div>
                </div>
              ))}

              {/* Typing indicator */}
              {isStreaming && messages[messages.length - 1]?.content === '' && (
                <div className="flex justify-start animate-slide-up">
                  <div className="rounded-2xl rounded-bl-md px-4 py-3 flex gap-1.5 items-center"
                    style={{ background: 'var(--penn-chat-assistant)', border: '1px solid var(--penn-border)' }}
                  >
                    <span className="typing-dot w-2 h-2 rounded-full" style={{ background: 'var(--penn-text-muted)' }} />
                    <span className="typing-dot w-2 h-2 rounded-full" style={{ background: 'var(--penn-text-muted)' }} />
                    <span className="typing-dot w-2 h-2 rounded-full" style={{ background: 'var(--penn-text-muted)' }} />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Input area */}
      <div className="flex-shrink-0 px-4 sm:px-6 pb-4 pt-2">
        <div className="max-w-3xl mx-auto">
          <div
            className="flex items-end gap-2 rounded-2xl p-2"
            style={{ background: 'var(--penn-surface)', border: '1px solid var(--penn-border)' }}
          >
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask me anything..."
              rows={1}
              disabled={isStreaming}
              className="flex-1 bg-transparent resize-none text-sm text-[var(--penn-text)] placeholder:text-[var(--penn-text-muted)] focus:outline-none px-3 py-2 max-h-40"
              style={{ lineHeight: '1.5' }}
            />
            <button
              onClick={() => sendMessage()}
              disabled={!input.trim() || isStreaming}
              className="flex-shrink-0 w-9 h-9 rounded-xl flex items-center justify-center text-white transition-all duration-150 disabled:opacity-30"
              style={{ background: input.trim() ? 'var(--penn-accent)' : 'var(--penn-border)' }}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M2 8L14 2L8 14L7 9L2 8Z" fill="currentColor" />
              </svg>
            </button>
          </div>
          <p className="text-center text-xs mt-2" style={{ color: 'var(--penn-text-muted)' }}>
            Penn AI can make mistakes. Always verify important information.
          </p>
        </div>
      </div>
    </div>
  )
}

function ToolResultDisplay({ toolName, data }: { toolName: string; data: any }) {
  if (toolName === 'generateStoreVisits' && Array.isArray(data?.stores)) {
    return (
      <div className="glass-card p-3 text-xs">
        <div className="flex items-center gap-2 mb-2">
          <span>📍</span>
          <span className="font-medium text-[var(--penn-text)]">Recommended Visits</span>
        </div>
        <div className="space-y-1.5">
          {data.stores.map((store: any, i: number) => (
            <div key={i} className="flex items-center justify-between py-1 border-b last:border-0"
              style={{ borderColor: 'var(--penn-border)' }}
            >
              <div>
                <span className="text-[var(--penn-text)] font-medium">{store.name}</span>
                <span className="ml-2 text-[var(--penn-text-muted)]">{store.postcode}</span>
              </div>
              <div className="flex items-center gap-2">
                {store.rag_rating && (
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                    store.rag_rating === 'GREEN' ? 'bg-green-900/30 text-green-400' :
                    store.rag_rating === 'AMBER' ? 'bg-yellow-900/30 text-yellow-400' :
                    'bg-red-900/30 text-red-400'
                  }`}>
                    {store.rag_rating}
                  </span>
                )}
                <span className="text-[var(--penn-text-muted)]">{store.reason}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (toolName === 'getStoreDetails' && data?.store) {
    const s = data.store
    return (
      <div className="glass-card p-3 text-xs">
        <div className="flex items-center gap-2 mb-2">
          <span>🏪</span>
          <span className="font-medium text-[var(--penn-text)]">{s.name}</span>
          {s.rag_rating && (
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
              s.rag_rating === 'GREEN' ? 'bg-green-900/30 text-green-400' :
              s.rag_rating === 'AMBER' ? 'bg-yellow-900/30 text-yellow-400' :
              'bg-red-900/30 text-red-400'
            }`}>
              {s.rag_rating}
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[var(--penn-text-secondary)]">
          {s.address && <div><span className="text-[var(--penn-text-muted)]">Address:</span> {s.address}</div>}
          {s.store_group && <div><span className="text-[var(--penn-text-muted)]">Group:</span> {s.store_group}</div>}
          {s.fascia && <div><span className="text-[var(--penn-text-muted)]">Fascia:</span> {s.fascia}</div>}
          {s.last_visit && <div><span className="text-[var(--penn-text-muted)]">Last visit:</span> {s.last_visit}</div>}
          {s.last_order && <div><span className="text-[var(--penn-text-muted)]">Last order:</span> {s.last_order}</div>}
        </div>
      </div>
    )
  }

  // Generic tool result
  return (
    <div className="glass-card p-3 text-xs">
      <div className="flex items-center gap-2 mb-1">
        <span>🔧</span>
        <span className="font-medium text-[var(--penn-text)]">{toolName}</span>
      </div>
      <pre className="text-[var(--penn-text-muted)] overflow-auto max-h-32">
        {JSON.stringify(data, null, 2)}
      </pre>
    </div>
  )
}
