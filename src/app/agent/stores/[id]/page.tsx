import { createServerSupabaseClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import AppShell from '@/app/components/AppShell'

export default async function AgentStorePage({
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

  if (!profile || profile.role !== 'agent') {
    redirect('/')
  }

  // Get store details
  const { data: store } = await supabase
    .from('companies')
    .select(`
      *,
      addresses (*),
      rag_scores (*),
      visits (
        id,
        status,
        submitted_at,
        created_at,
        agent_id,
        profiles (
          first_name,
          last_name
        )
      )
    `)
    .eq('id', id)
    .single()

  if (!store) {
    redirect('/agent')
  }

  // Get available surveys for this store
  const { data: surveys } = await supabase
    .from('surveys')
    .select(`
      id,
      name,
      description,
      style,
      brand_org_id,
      brand_orgs (
        name
      )
    `)
    .eq('status', 'active')
    .eq('brand_org_id', profile.brand_org_id)

  // Get existing survey responses for this store
  const { data: existingResponses } = await supabase
    .from('survey_responses')
    .select(`
      survey_id,
      status,
      created_at,
      updated_at,
      surveys (
        name,
        style
      )
    `)
    .eq('company_id', id)
    .order('created_at', { ascending: false })

  // Group responses by survey and style
  const responsesBySurvey = existingResponses?.reduce((acc, response) => {
    const key = `${response.survey_id}-${(response as any).surveys?.style}`
    if (!acc[key] || new Date(response.updated_at) > new Date(acc[key].updated_at)) {
      acc[key] = response
    }
    return acc
  }, {} as Record<string, any>) || {}

  // Filter available surveys based on style and existing responses
  const availableSurveys = surveys?.filter(survey => {
    const key = `${survey.id}-${survey.style}`
    const existing = responsesBySurvey[key]

    if (survey.style === 'once' && existing) {
      return false // Already completed once
    }
    if (survey.style === 'instance-monthly') {
      // Check if completed this month
      if (existing) {
        const responseDate = new Date(existing.created_at)
        const now = new Date()
        if (responseDate.getMonth() === now.getMonth() && responseDate.getFullYear() === now.getFullYear()) {
          return false // Already completed this month
        }
      }
    }
    // editable and others are always available
    return true
  }) || []

  const address = store.addresses?.[0]
  const lastVisit = store.visits?.sort((a: any, b: any) =>
    new Date(b.submitted_at || b.created_at).getTime() - new Date(a.submitted_at || a.created_at).getTime()
  )?.[0]

  return (
    <AppShell>
      <div className="h-full overflow-y-auto w-full">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <Link
            href="/agent"
            className="text-blue-400 hover:text-blue-300"
          >
            ← Back to My Stores
          </Link>
        </div>

        <div className="bg-gray-900 shadow sm:rounded-lg mb-8">
          <div className="px-4 py-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg leading-6 font-medium text-white">
                  {store.name}
                </h3>
                <p className="mt-1 text-sm text-gray-400">{store.customer_number}</p>
              </div>
              {store.rag_scores?.rag_rating && (
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                  store.rag_scores.rag_rating === 'GREEN' ? 'bg-green-900/30 text-green-400' :
                  store.rag_scores.rag_rating === 'AMBER' ? 'bg-yellow-900/30 text-yellow-400' :
                  'bg-red-900/30 text-red-400'
                }`}>
                  {store.rag_scores.rag_rating}
                </span>
              )}
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div>
                <h4 className="text-sm font-medium text-gray-400">Store Details</h4>
                <dl className="mt-2 space-y-1">
                  <div>
                    <dt className="text-sm text-gray-400 inline">Group: </dt>
                    <dd className="text-sm text-white inline">{store.store_group}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-400 inline">Fascia: </dt>
                    <dd className="text-sm text-white inline">{store.fascia}</dd>
                  </div>
                  {store.contact_first_name && (
                    <div>
                      <dt className="text-sm text-gray-400 inline">Contact: </dt>
                      <dd className="text-sm text-white inline">
                        {store.contact_first_name} {store.contact_last_name}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              <div>
                <h4 className="text-sm font-medium text-gray-400">Address</h4>
                {address ? (
                  <div className="mt-2 text-sm text-white">
                    {address.line1}<br />
                    {address.line2 && <>{address.line2}<br /></>}
                    {address.city} {address.postcode}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-gray-400">No address on file</p>
                )}
              </div>
            </div>

            {lastVisit && (
              <div className="mt-6">
                <h4 className="text-sm font-medium text-gray-400">Last Visit</h4>
                <p className="mt-1 text-sm text-white">
                  {new Date(lastVisit.submitted_at || lastVisit.created_at).toLocaleDateString()} by {lastVisit.profiles?.first_name} {lastVisit.profiles?.last_name}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="bg-gray-900 shadow sm:rounded-lg mb-8">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg leading-6 font-medium text-white mb-4">
              Start New Visit
            </h3>
            <p className="text-sm text-gray-400 mb-4">
              Begin a visit to complete surveys and log activities at this store.
            </p>
            <Link
              href={`/agent/visits/new?store=${id}`}
              className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700"
            >
              Start Visit
            </Link>
          </div>
        </div>

        <div className="bg-gray-900 shadow sm:rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg leading-6 font-medium text-white mb-4">
              Available Surveys ({availableSurveys.length})
            </h3>

            {availableSurveys.length === 0 ? (
              <p className="text-sm text-gray-400">No surveys available for this store.</p>
            ) : (
              <div className="space-y-4">
                {availableSurveys.map((survey) => {
                  const key = `${survey.id}-${survey.style}`
                  const existing = responsesBySurvey[key]

                  return (
                    <div key={survey.id} className="border border-gray-700 rounded-lg p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <h4 className="text-sm font-medium text-white">{survey.name}</h4>
                          <p className="text-sm text-gray-400">{survey.description}</p>
                          <div className="mt-1 flex items-center space-x-4 text-xs text-gray-400">
                            <span>Brand: {(survey as any).brand_orgs?.name}</span>
                            <span>Style: {survey.style}</span>
                            {existing && (
                              <span>Last completed: {new Date(existing.updated_at).toLocaleDateString()}</span>
                            )}
                          </div>
                        </div>
                        <div className="ml-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-900/30 text-blue-400">
                            Available
                          </span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
      </div>
    </AppShell>
  )
}