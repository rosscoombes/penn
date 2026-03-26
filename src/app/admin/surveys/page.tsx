import { createServerSupabaseClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export default async function AdminSurveysPage() {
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

  // Get surveys for this brand org (or all for super_admin)
  let query = supabase
    .from('surveys')
    .select(`
      *,
      brand_orgs (
        name,
        prefix
      )
    `)
    .order('created_at', { ascending: false })

  if (profile.role === 'brand_admin') {
    query = query.eq('brand_org_id', profile.brand_org_id)
  }

  const { data: surveys } = await query

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">Surveys</h1>
            <p className="mt-2 text-gray-400">Manage survey templates and questions</p>
          </div>
          <Link
            href="/admin/surveys/new"
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
          >
            Create Survey
          </Link>
        </div>

        <div className="bg-gray-900 shadow overflow-hidden sm:rounded-md">
          <ul className="divide-y divide-gray-700">
            {surveys?.map((survey) => (
              <li key={survey.id}>
                <div className="px-4 py-4 sm:px-6">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center">
                        <p className="text-lg font-medium text-white">{survey.name}</p>
                        <span className={`ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          survey.status === 'active' ? 'bg-green-900/30 text-green-400' :
                          survey.status === 'inactive' ? 'bg-yellow-900/30 text-yellow-400' :
                          'bg-gray-700 text-gray-200'
                        }`}>
                          {survey.status}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-gray-400">{survey.description}</p>
                      <div className="mt-2 flex items-center text-sm text-gray-400">
                        <span>Brand: {survey.brand_orgs?.name || 'N/A'}</span>
                        <span className="mx-2">•</span>
                        <span>Style: {survey.style}</span>
                        {survey.tags && survey.tags.length > 0 && (
                          <>
                            <span className="mx-2">•</span>
                            <span>Tags: {survey.tags.join(', ')}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <Link
                        href={`/admin/surveys/${survey.id}`}
                        className="text-blue-400 hover:text-blue-300"
                      >
                        Edit
                      </Link>
                    </div>
                  </div>
                </div>
              </li>
            )) || (
              <li>
                <div className="px-4 py-8 text-center text-gray-400">
                  No surveys found. <Link href="/admin/surveys/new" className="text-blue-400 hover:text-blue-300">Create your first survey</Link>.
                </div>
              </li>
            )}
          </ul>
        </div>
      </div>
    </div>
  )
}