import { createServerSupabaseClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

interface Survey {
  id: string
  name: string
  description: string
  brand_org_id: string
  style: string
  status: string
  show_last_response: boolean
  tags: string[]
  brand_orgs: {
    name: string
    prefix: string
  }
}

interface Question {
  id: string
  question: string
  description: string
  style: string
  options: any
  section: string
  status: string
  sequence: number
}

export default async function EditSurveyPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createServerSupabaseClient()

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Get user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  if (!profile || !['super_admin', 'brand_admin'].includes(profile.role)) {
    redirect('/')
  }

  // Get survey with brand org
  const { data: survey } = await supabase
    .from('surveys')
    .select(`
      *,
      brand_orgs (
        name,
        prefix
      )
    `)
    .eq('id', id)
    .single()

  if (!survey) {
    redirect('/admin/surveys')
  }

  // Check access
  if (profile.role === 'brand_admin' && survey.brand_org_id !== profile.brand_org_id) {
    redirect('/admin/surveys')
  }

  // Get questions for this survey
  const { data: surveyQuestions } = await supabase
    .from('survey_questions')
    .select(`
      sequence,
      questions (
        id,
        question,
        description,
        style,
        options,
        section,
        status
      )
    `)
    .eq('survey_id', id)
    .order('sequence')

  const questions = surveyQuestions?.map((sq: any) => ({
    ...sq.questions,
    sequence: sq.sequence
  })) || []

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <Link
            href="/admin/surveys"
            className="text-blue-400 hover:text-blue-300"
          >
            ← Back to Surveys
          </Link>
        </div>

        <div className="bg-gray-900 shadow sm:rounded-lg mb-8">
          <div className="px-4 py-5 sm:p-6">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-lg leading-6 font-medium text-white">
                  {survey.name}
                </h3>
                <p className="mt-1 text-sm text-gray-400">{survey.description}</p>
                <div className="mt-2 flex items-center space-x-4 text-sm text-gray-400">
                  <span>Brand: {survey.brand_orgs?.name}</span>
                  <span>Style: {survey.style}</span>
                  <span>Status: {survey.status}</span>
                  {survey.show_last_response && <span>Shows last response</span>}
                </div>
              </div>
              <div className="flex space-x-3">
                <Link
                  href={`/admin/surveys/${survey.id}/questions/new`}
                  className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 text-sm"
                >
                  Add Question
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-gray-900 shadow overflow-hidden sm:rounded-md">
          <div className="px-4 py-5 sm:px-6 border-b border-gray-700">
            <h4 className="text-md font-medium text-white">Questions ({questions.length})</h4>
          </div>

          {questions.length === 0 ? (
            <div className="px-4 py-8 text-center text-gray-400">
              No questions added yet.{' '}
              <Link href={`/admin/surveys/${survey.id}/questions/new`} className="text-blue-400 hover:text-blue-300">
                Add your first question
              </Link>.
            </div>
          ) : (
            <ul className="divide-y divide-gray-700">
              {questions.map((question) => (
                <li key={question.id}>
                  <div className="px-4 py-4 sm:px-6">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center">
                          <span className="text-sm font-medium text-gray-400 mr-3">
                            {question.sequence}.
                          </span>
                          <div>
                            <p className="text-sm font-medium text-white">{question.question}</p>
                            <p className="text-sm text-gray-400">{question.description}</p>
                            <div className="mt-1 flex items-center space-x-4 text-xs text-gray-400">
                              <span>Type: {question.style}</span>
                              {question.section && <span>Section: {question.section}</span>}
                              <span className={`px-2 py-1 rounded-full ${
                                question.status === 'active' ? 'bg-green-900/30 text-green-400' : 'bg-gray-700 text-gray-200'
                              }`}>
                                {question.status}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-4">
                        <Link
                          href={`/admin/surveys/${survey.id}/questions/${question.id}`}
                          className="text-blue-400 hover:text-blue-300 text-sm"
                        >
                          Edit
                        </Link>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}