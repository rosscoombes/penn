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
    const { company_id, check_in_latitude, check_in_longitude, geo_verified } = body

    if (!company_id) {
      return NextResponse.json({ error: 'Company ID required' }, { status: 400 })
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

    // Check for existing in-progress visit
    const { data: existingVisit } = await supabase
      .from('visits')
      .select('id')
      .eq('agent_id', user.id)
      .eq('company_id', company_id)
      .eq('status', 'in_progress')
      .single()

    if (existingVisit) {
      return NextResponse.json({ error: 'Visit already in progress for this store' }, { status: 400 })
    }

    // Create visit
    const { data: visit, error } = await supabase
      .from('visits')
      .insert({
        agent_id: user.id,
        company_id,
        status: 'in_progress',
        checked_in_at: new Date().toISOString(),
        check_in_latitude,
        check_in_longitude,
        geo_verified
      })
      .select()
      .single()

    if (error) {
      console.error('Error creating visit:', error)
      return NextResponse.json({ error: 'Failed to create visit' }, { status: 500 })
    }

    // Create check-in activity
    await supabase
      .from('activities')
      .insert({
        agent_id: user.id,
        company_id,
        visit_id: visit.id,
        action: 'Check-In',
        latitude: check_in_latitude,
        longitude: check_in_longitude
      })

    return NextResponse.json({ visit })
  } catch (error) {
    console.error('Error in visit creation:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}