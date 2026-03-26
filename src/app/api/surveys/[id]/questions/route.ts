import { createServerSupabaseClient } from '@/lib/supabase-server'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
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

    // Get survey
    const { data: survey } = await supabase
      .from('surveys')
      .select('id, brand_org_id')
      .eq('id', id)
      .single()

    if (!survey) {
      return NextResponse.json({ error: 'Survey not found' }, { status: 404 })
    }

    // Check access
    if (profile.role === 'brand_admin' && survey.brand_org_id !== profile.brand_org_id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const formData = await request.formData()
    const question = formData.get('question') as string
    const description = formData.get('description') as string
    const style = formData.get('style') as string
    const options = formData.get('options') as string
    const planogram_id = formData.get('planogram_id') as string
    const section = formData.get('section') as string

    if (!question || !style) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    // Validate question type
    const validStyles = ['radio', 'single', 'multi', 'text', 'number', 'date', 'file', 'planogram']
    if (!validStyles.includes(style)) {
      return NextResponse.json({ error: 'Invalid question style' }, { status: 400 })
    }

    // Parse options
    let optionsJson = null
    if (['radio', 'single', 'multi'].includes(style)) {
      if (!options) {
        return NextResponse.json({ error: 'Options required for this question type' }, { status: 400 })
      }
      const optionsArray = options.split('\n').map(opt => opt.trim()).filter(opt => opt)
      optionsJson = optionsArray
    } else if (style === 'planogram') {
      if (!planogram_id) {
        return NextResponse.json({ error: 'Planogram required for planogram questions' }, { status: 400 })
      }

      // Get planogram data
      const { data: planogram } = await supabase
        .from('planograms')
        .select('products')
        .eq('id', planogram_id)
        .single()

      if (!planogram) {
        return NextResponse.json({ error: 'Planogram not found' }, { status: 404 })
      }

      optionsJson = planogram.products
    }

    // Get next sequence number
    const { data: maxSequence } = await supabase
      .from('survey_questions')
      .select('sequence')
      .eq('survey_id', id)
      .order('sequence', { ascending: false })
      .limit(1)

    const nextSequence = (maxSequence?.[0]?.sequence || 0) + 1

    // Create question
    const { data: newQuestion, error: questionError } = await supabase
      .from('questions')
      .insert({
        question,
        description,
        style,
        options: optionsJson,
        section
      })
      .select()
      .single()

    if (questionError) {
      console.error('Error creating question:', questionError)
      return NextResponse.json({ error: 'Failed to create question' }, { status: 500 })
    }

    // Link question to survey
    const { error: linkError } = await supabase
      .from('survey_questions')
      .insert({
        survey_id: id,
        question_id: newQuestion.id,
        sequence: nextSequence
      })

    if (linkError) {
      console.error('Error linking question to survey:', linkError)
      // Clean up the question if linking failed
      await supabase.from('questions').delete().eq('id', newQuestion.id)
      return NextResponse.json({ error: 'Failed to link question to survey' }, { status: 500 })
    }

    return NextResponse.redirect(new URL(`/admin/surveys/${id}`, request.url))
  } catch (error) {
    console.error('Error in question creation:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}