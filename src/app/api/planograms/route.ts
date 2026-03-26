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
    const brand_org_id = formData.get('brand_org_id') as string
    const rows = parseInt(formData.get('rows') as string)
    const columns = parseInt(formData.get('columns') as string)
    const max_products = parseInt(formData.get('max_products') as string) || columns

    if (!name || !brand_org_id || !rows || !columns) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    // Validate that brand_org_id is accessible to this user
    if (profile.role === 'brand_admin' && brand_org_id !== profile.brand_org_id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Create empty planogram structure
    const containers = Array.from({ length: rows }, () =>
      Array.from({ length: max_products }, () => null)
    )

    const planogramData = {
      rows,
      columns: 1, // Always 1 column of shelves
      containers
    }

    // Create planogram
    const { data: planogram, error } = await supabase
      .from('planograms')
      .insert({
        name,
        brand_org_id,
        products: planogramData
      })
      .select()
      .single()

    if (error) {
      console.error('Error creating planogram:', error)
      return NextResponse.json({ error: 'Failed to create planogram' }, { status: 500 })
    }

    return NextResponse.redirect(new URL(`/admin/planograms/${planogram.id}`, request.url))
  } catch (error) {
    console.error('Error in planogram creation:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}