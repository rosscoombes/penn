import { createServerSupabaseClient } from '@/lib/supabase-server'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()

    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get user profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()

    if (!profile || profile.role !== 'agent') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()
    const { company_id, action, outcome, note } = body

    if (!company_id || !action) {
      return NextResponse.json({ error: 'Company ID and action required' }, { status: 400 })
    }

    // Verify store is in agent's territory
    const { data: store } = await supabase
      .from('companies')
      .select('territories')
      .eq('id', company_id)
      .single()

    if (!store) {
      return NextResponse.json({ error: 'Store not found' }, { status: 404 })
    }

    if (profile.territory && !store.territories?.includes(profile.territory)) {
      return NextResponse.json({ error: 'Store not in your territory' }, { status: 403 })
    }

    // Create activity
    const { data: activity, error } = await supabase
      .from('activities')
      .insert({
        agent_id: user.id,
        company_id,
        action,
        outcome,
        note,
        starts: new Date().toISOString()
      })
      .select()
      .single()

    if (error) {
      console.error('Error creating activity:', error)
      return NextResponse.json({ error: 'Failed to create activity' }, { status: 500 })
    }

    return NextResponse.json({ activity })
  } catch (error) {
    console.error('Error in activity creation:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}