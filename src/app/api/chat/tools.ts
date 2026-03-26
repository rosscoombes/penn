import { createServerSupabaseClient } from '@/lib/supabase-server'
import { SupabaseClient } from '@supabase/supabase-js'

interface ToolContext {
  supabase: SupabaseClient
  userId: string
  territory: string | null
  brandOrgId: string | null
}

// Tool definitions for Claude API (Anthropic format)
export const toolDefinitions = [
  {
    name: 'generateStoreVisits',
    description: 'Generate a prioritised list of stores the agent should visit today. Queries stores by last visit date, order recency, and RAG score. Returns store names, postcodes, RAG ratings, and reasons for recommendation.',
    input_schema: {
      type: 'object' as const,
      properties: {
        count: {
          type: 'number',
          description: 'Number of stores to recommend (default: 5)',
        },
        priority: {
          type: 'string',
          enum: ['dormant', 'big_accounts', 'overdue', 'all'],
          description: 'Priority filter: dormant = no recent orders, big_accounts = high spend stores, overdue = not visited recently, all = balanced mix',
        },
      },
      required: [],
    },
  },
  {
    name: 'getStoreDetails',
    description: 'Get full details for a specific store including address, contact info, last visit, last order, RAG score, and recent activity.',
    input_schema: {
      type: 'object' as const,
      properties: {
        storeName: {
          type: 'string',
          description: 'Name or partial name of the store to look up',
        },
      },
      required: ['storeName'],
    },
  },
  {
    name: 'logActivity',
    description: 'Log an activity (call, email, SMS, note, visit) against a store. Used when the agent tells you they made a call, sent an email, etc.',
    input_schema: {
      type: 'object' as const,
      properties: {
        storeName: {
          type: 'string',
          description: 'Name of the store to log the activity against',
        },
        action: {
          type: 'string',
          enum: ['Call', 'Email', 'SMS', 'Note', 'Visit', 'Meeting'],
          description: 'Type of activity',
        },
        outcome: {
          type: 'string',
          enum: ['Spoke to DM', 'Spoke to Staff Member', "Didn't speak to DM", 'Appointment Booked', 'Rescheduled', 'Left Message', 'No Answer', 'N/A'],
          description: 'Outcome of the interaction',
        },
        note: {
          type: 'string',
          description: 'Free-text notes about the interaction',
        },
      },
      required: ['storeName', 'action'],
    },
  },
  {
    name: 'getMySchedule',
    description: 'Get the agent\'s recent activity summary and any in-progress visits. Shows what they\'ve done today/this week.',
    input_schema: {
      type: 'object' as const,
      properties: {
        period: {
          type: 'string',
          enum: ['today', 'this_week', 'this_month'],
          description: 'Time period to summarise (default: today)',
        },
      },
      required: [],
    },
  },
]

// Tool executors
export async function executeTool(
  toolName: string,
  toolInput: any,
  context: ToolContext
): Promise<any> {
  switch (toolName) {
    case 'generateStoreVisits':
      return generateStoreVisits(context, toolInput)
    case 'getStoreDetails':
      return getStoreDetails(context, toolInput)
    case 'logActivity':
      return logActivity(context, toolInput)
    case 'getMySchedule':
      return getMySchedule(context, toolInput)
    default:
      return { error: `Unknown tool: ${toolName}` }
  }
}

async function generateStoreVisits(
  ctx: ToolContext,
  input: { count?: number; priority?: string }
) {
  const count = input.count || 5
  const priority = input.priority || 'all'

  // Get stores in territory with their last visit and RAG scores
  let query = ctx.supabase
    .from('companies')
    .select(`
      id,
      name,
      store_group,
      fascia,
      territories,
      addresses (postcode, latitude, longitude),
      rag_scores (rag_rating, paid_spend_total, spend_per_active_month),
      visits (submitted_at, created_at)
    `)
    .eq('status', 'active')

  if (ctx.territory) {
    query = query.contains('territories', [ctx.territory])
  }

  const { data: stores, error } = await query

  if (error || !stores) {
    return { error: 'Failed to fetch stores', details: error?.message }
  }

  // Score and sort stores
  const scored = stores.map((store: any) => {
    const lastVisit = store.visits
      ?.map((v: any) => new Date(v.submitted_at || v.created_at))
      .sort((a: Date, b: Date) => b.getTime() - a.getTime())[0]

    const daysSinceVisit = lastVisit
      ? Math.floor((Date.now() - lastVisit.getTime()) / (1000 * 60 * 60 * 24))
      : 999

    const ragRating = store.rag_scores?.rag_rating
    const totalSpend = store.rag_scores?.paid_spend_total || 0
    const postcode = store.addresses?.[0]?.postcode || ''

    let score = daysSinceVisit // Base: prioritise least recently visited

    if (priority === 'dormant') {
      score = ragRating === 'RED' ? score + 100 : score
    } else if (priority === 'big_accounts') {
      score = totalSpend > 1000 ? score + 50 : score - 50
    } else if (priority === 'overdue') {
      score = daysSinceVisit > 14 ? score + 100 : score
    }

    let reason = ''
    if (daysSinceVisit > 30) reason = `Not visited in ${daysSinceVisit} days`
    else if (daysSinceVisit > 14) reason = `Last visit ${daysSinceVisit} days ago`
    else if (ragRating === 'RED') reason = 'Red RAG - needs attention'
    else reason = `Last visited ${daysSinceVisit} days ago`

    return {
      name: store.name,
      postcode,
      rag_rating: ragRating,
      days_since_visit: daysSinceVisit,
      total_spend: totalSpend,
      reason,
      score,
    }
  })

  scored.sort((a: any, b: any) => b.score - a.score)

  return {
    stores: scored.slice(0, count),
    total_stores_in_territory: stores.length,
  }
}

async function getStoreDetails(
  ctx: ToolContext,
  input: { storeName: string }
) {
  const { data: stores, error } = await ctx.supabase
    .from('companies')
    .select(`
      id,
      name,
      customer_number,
      contact_first_name,
      contact_last_name,
      email,
      phone,
      store_group,
      fascia,
      note,
      territories,
      addresses (line1, city, postcode, latitude, longitude),
      rag_scores (rag_rating, paid_spend_total, active_months, spend_per_active_month),
      visits (id, submitted_at, created_at, status),
      orders (id, order_number, created_at, payment_status)
    `)
    .ilike('name', `%${input.storeName}%`)
    .limit(1)

  if (error || !stores || stores.length === 0) {
    return { error: `No store found matching "${input.storeName}"` }
  }

  const store = stores[0] as any
  const addr = store.addresses?.[0]
  const lastVisit = store.visits
    ?.sort((a: any, b: any) => new Date(b.submitted_at || b.created_at).getTime() - new Date(a.submitted_at || a.created_at).getTime())[0]
  const lastOrder = store.orders
    ?.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0]

  return {
    store: {
      name: store.name,
      customer_number: store.customer_number,
      contact: store.contact_first_name
        ? `${store.contact_first_name} ${store.contact_last_name || ''}`
        : null,
      email: store.email,
      phone: store.phone,
      address: addr ? `${addr.line1}, ${addr.city} ${addr.postcode}` : null,
      store_group: store.store_group,
      fascia: store.fascia,
      rag_rating: store.rag_scores?.rag_rating,
      total_spend: store.rag_scores?.paid_spend_total,
      spend_per_month: store.rag_scores?.spend_per_active_month,
      last_visit: lastVisit
        ? new Date(lastVisit.submitted_at || lastVisit.created_at).toLocaleDateString()
        : 'Never',
      total_visits: store.visits?.length || 0,
      last_order: lastOrder
        ? `${lastOrder.order_number} on ${new Date(lastOrder.created_at).toLocaleDateString()}`
        : 'No orders',
      note: store.note,
    },
  }
}

async function logActivity(
  ctx: ToolContext,
  input: { storeName: string; action: string; outcome?: string; note?: string }
) {
  // Find the store
  const { data: stores } = await ctx.supabase
    .from('companies')
    .select('id, name')
    .ilike('name', `%${input.storeName}%`)
    .limit(1)

  if (!stores || stores.length === 0) {
    return { error: `No store found matching "${input.storeName}"` }
  }

  const store = stores[0]

  // Create activity
  const { data: activity, error } = await ctx.supabase
    .from('activities')
    .insert({
      agent_id: ctx.userId,
      company_id: store.id,
      action: input.action,
      outcome: input.outcome || null,
      note: input.note || null,
      starts: new Date().toISOString(),
    })
    .select()
    .single()

  if (error) {
    return { error: 'Failed to log activity', details: error.message }
  }

  return {
    success: true,
    activity: {
      id: activity.id,
      store: store.name,
      action: input.action,
      outcome: input.outcome,
      note: input.note,
      logged_at: new Date().toLocaleString(),
    },
  }
}

async function getMySchedule(
  ctx: ToolContext,
  input: { period?: string }
) {
  const period = input.period || 'today'

  let since: Date
  if (period === 'today') {
    since = new Date()
    since.setHours(0, 0, 0, 0)
  } else if (period === 'this_week') {
    since = new Date()
    since.setDate(since.getDate() - since.getDay())
    since.setHours(0, 0, 0, 0)
  } else {
    since = new Date()
    since.setDate(1)
    since.setHours(0, 0, 0, 0)
  }

  // Get activities
  const { data: activities } = await ctx.supabase
    .from('activities')
    .select(`
      action,
      outcome,
      note,
      created_at,
      companies (name)
    `)
    .eq('agent_id', ctx.userId)
    .gte('created_at', since.toISOString())
    .order('created_at', { ascending: false })

  // Get in-progress visits
  const { data: inProgress } = await ctx.supabase
    .from('visits')
    .select(`
      id,
      created_at,
      companies (name)
    `)
    .eq('agent_id', ctx.userId)
    .eq('status', 'in_progress')

  // Summarise
  const activitySummary = activities?.reduce((acc: any, a: any) => {
    acc[a.action] = (acc[a.action] || 0) + 1
    return acc
  }, {}) || {}

  return {
    period,
    in_progress_visits: inProgress?.map((v: any) => ({
      store: v.companies?.name,
      started: new Date(v.created_at).toLocaleString(),
    })) || [],
    activity_count: activities?.length || 0,
    activity_breakdown: activitySummary,
    recent_activities: activities?.slice(0, 10).map((a: any) => ({
      store: a.companies?.name,
      action: a.action,
      outcome: a.outcome,
      note: a.note,
      time: new Date(a.created_at).toLocaleString(),
    })) || [],
  }
}
