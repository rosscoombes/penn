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

    if (!profile || !['super_admin', 'brand_admin'].includes(profile.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const formData = await request.formData()
    const name = formData.get('name') as string
    const description = formData.get('description') as string
    const brand_org_id = formData.get('brand_org_id') as string
    const style = formData.get('style') as string
    const tags = formData.get('tags') as string
    const show_last_response = formData.get('show_last_response') === 'on'

    if (!name || !brand_org_id || !style) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    // Validate that brand_org_id is accessible to this user
    if (profile.role === 'brand_admin' && brand_org_id !== profile.brand_org_id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Parse tags
    const tagsArray = tags ? tags.split(',').map(tag => tag.trim()).filter(tag => tag) : []

    // Create survey
    const { data: survey, error } = await supabase
      .from('surveys')
      .insert({
        name,
        description,
        brand_org_id,
        style,
        show_last_response,
        tags: tagsArray
      })
      .select()
      .single()

    if (error) {
      console.error('Error creating survey:', error)
      return NextResponse.json({ error: 'Failed to create survey' }, { status: 500 })
    }

    return NextResponse.redirect(new URL(`/admin/surveys/${survey.id}`, request.url))
  } catch (error) {
    console.error('Error in survey creation:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}