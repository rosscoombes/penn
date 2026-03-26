import { createServerSupabaseClient } from '@/lib/supabase-server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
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

    // Get stores assigned to this agent's territory
    const { data: stores } = await supabase
      .from('companies')
      .select(`
        id,
        name,
        customer_number,
        fascia,
        store_group,
        territories,
        addresses (
          line1,
          city,
          postcode
        )
      `)
      .contains('territories', profile.territory ? [profile.territory] : [])
      .order('name')

    return NextResponse.json(stores || [])
  } catch (error) {
    console.error('Error fetching agent stores:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}