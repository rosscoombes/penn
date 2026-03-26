import { createServerSupabaseClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'

export default async function ReportsPage() {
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

  if (!profile || !['super_admin', 'brand_admin', 'manager'].includes(profile.role)) {
    redirect('/')
  }

  // Get date range (default to current month)
  const now = new Date()
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0)

  // Get visit summary
  let visitsQuery = supabase
    .from('visits')
    .select(`
      id,
      status,
      submitted_at,
      agent_id,
      company_id,
      profiles!visits_agent_id_fkey (
        first_name,
        last_name,
        brand_org_id
      ),
      companies (
        store_group,
        fascia,
        brand_org_id
      )
    `)
    .gte('submitted_at', startOfMonth.toISOString())
    .lte('submitted_at', endOfMonth.toISOString())
    .eq('status', 'submitted')

  if (profile.role === 'brand_admin') {
    visitsQuery = visitsQuery.eq('profiles.brand_org_id', profile.brand_org_id)
  } else if (profile.role === 'manager') {
    visitsQuery = visitsQuery.eq('profiles.manager_id', profile.manager_id)
  }

  const { data: visits } = await visitsQuery

  // Calculate metrics
  const totalVisits = visits?.length || 0
  const visitsByAgent = visits?.reduce((acc, visit) => {
    const agentId = visit.agent_id
    acc[agentId] = (acc[agentId] || 0) + 1
    return acc
  }, {} as Record<string, number>) || {}

  const visitsByStoreGroup = visits?.reduce((acc, visit: any) => {
    const group = visit.companies?.store_group || 'Unknown'
    acc[group] = (acc[group] || 0) + 1
    return acc
  }, {} as Record<string, number>) || {}

  // Get survey compliance
  const { data: surveys } = await supabase
    .from('surveys')
    .select('id, name, brand_org_id')
    .eq('status', 'active')
    .eq('brand_org_id', profile.role === 'brand_admin' ? profile.brand_org_id : profile.brand_org_id || 'any')

  const surveyCompliance = await Promise.all(
    (surveys || []).map(async (survey) => {
      // Get companies that should have this survey
      const { data: companies } = await supabase
        .from('companies')
        .select('id')
        .contains('territories', [`${profile.brand_org_id}-`]) // Rough filter by brand prefix

      // Get responses for this month
      const { data: responses } = await supabase
        .from('survey_responses')
        .select('company_id')
        .eq('survey_id', survey.id)
        .eq('status', 'submitted')
        .gte('created_at', startOfMonth.toISOString())
        .lte('created_at', endOfMonth.toISOString())

      const completedCount = new Set(responses?.map(r => r.company_id)).size
      const totalCount = companies?.length || 0

      return {
        survey: survey.name,
        completed: completedCount,
        total: totalCount,
        percentage: totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0
      }
    })
  )

  // Get RAG overview
  const { data: ragStats } = await supabase
    .from('rag_scores')
    .select('rag_rating')

  const ragCounts = ragStats?.reduce((acc, score) => {
    acc[score.rag_rating] = (acc[score.rag_rating] || 0) + 1
    return acc
  }, {} as Record<string, number>) || {}

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white">Reports</h1>
          <p className="mt-2 text-gray-400">
            Visit data and survey compliance for {startOfMonth.toLocaleDateString()} - {endOfMonth.toLocaleDateString()}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 mb-8">
          <div className="bg-gray-900 overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-blue-500 rounded-md flex items-center justify-center">
                    <span className="text-white text-sm font-medium">V</span>
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-400 truncate">
                      Total Visits
                    </dt>
                    <dd className="text-lg font-medium text-white">
                      {totalVisits}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-gray-900 overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-green-500 rounded-md flex items-center justify-center">
                    <span className="text-white text-sm font-medium">A</span>
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-400 truncate">
                      Active Agents
                    </dt>
                    <dd className="text-lg font-medium text-white">
                      {Object.keys(visitsByAgent).length}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-gray-900 overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-yellow-500 rounded-md flex items-center justify-center">
                    <span className="text-white text-sm font-medium">S</span>
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-400 truncate">
                      Survey Compliance
                    </dt>
                    <dd className="text-lg font-medium text-white">
                      {surveyCompliance.length > 0
                        ? Math.round(surveyCompliance.reduce((sum, s) => sum + s.percentage, 0) / surveyCompliance.length)
                        : 0}%
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-gray-900 overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-purple-500 rounded-md flex items-center justify-center">
                    <span className="text-white text-sm font-medium">R</span>
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-400 truncate">
                      RAG Overview
                    </dt>
                    <dd className="text-lg font-medium text-white">
                      {ragCounts.RED || 0}R / {ragCounts.AMBER || 0}A / {ragCounts.GREEN || 0}G
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-gray-900 shadow rounded-lg">
            <div className="px-4 py-5 sm:p-6">
              <h3 className="text-lg leading-6 font-medium text-white mb-4">
                Visits by Agent
              </h3>
              <div className="space-y-3">
                {Object.entries(visitsByAgent).map(([agentId, count]) => {
                  const agent = (visits as any)?.find((v: any) => v.agent_id === agentId)?.profiles
                  return (
                    <div key={agentId} className="flex justify-between items-center">
                      <span className="text-sm text-white">
                        {agent?.first_name} {agent?.last_name}
                      </span>
                      <span className="text-sm font-medium text-white">{count}</span>
                    </div>
                  )
                })}
                {Object.keys(visitsByAgent).length === 0 && (
                  <p className="text-sm text-gray-400">No visits this period</p>
                )}
              </div>
            </div>
          </div>

          <div className="bg-gray-900 shadow rounded-lg">
            <div className="px-4 py-5 sm:p-6">
              <h3 className="text-lg leading-6 font-medium text-white mb-4">
                Survey Compliance
              </h3>
              <div className="space-y-3">
                {surveyCompliance.map((survey) => (
                  <div key={survey.survey} className="flex justify-between items-center">
                    <span className="text-sm text-white">{survey.survey}</span>
                    <span className="text-sm font-medium text-white">
                      {survey.completed}/{survey.total} ({survey.percentage}%)
                    </span>
                  </div>
                ))}
                {surveyCompliance.length === 0 && (
                  <p className="text-sm text-gray-400">No active surveys</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}