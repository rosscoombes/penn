import { createServerSupabaseClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import AppShell from '@/app/components/AppShell'

export default async function AgentStoresPage() {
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
        postcode,
        latitude,
        longitude
      ),
      visits (
        id,
        status,
        submitted_at,
        created_at
      ),
      rag_scores (
        rag_rating
      )
    `)
    .contains('territories', [profile.territory])
    .order('name')

  // Get pending surveys for these stores
  const storeIds = stores?.map(s => s.id) || []
  const { data: surveyResponses } = storeIds.length > 0 ? await supabase
    .from('survey_responses')
    .select(`
      company_id,
      survey_id,
      status,
      created_at,
      surveys (
        name,
        style
      )
    `)
    .in('company_id', storeIds)
    .eq('status', 'in_progress') : { data: [] }

  // Group pending surveys by store
  const pendingSurveysByStore = surveyResponses?.reduce((acc, response) => {
    if (!acc[response.company_id]) {
      acc[response.company_id] = []
    }
    acc[response.company_id].push(response)
    return acc
  }, {} as Record<string, any[]>) || {}

  return (
    <AppShell>
      <div className="h-full overflow-y-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex justify-between items-center mb-8">
            <div>
              <h1 className="text-2xl font-bold text-[var(--penn-text)]">My Stores</h1>
              <p className="mt-1 text-sm text-[var(--penn-text-secondary)]">
                Stores in your territory ({profile.territory})
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {stores?.map((store) => {
              const address = store.addresses?.[0]
              const lastVisit = store.visits?.sort((a, b) =>
                new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
              )?.[0]
              const pendingSurveys = pendingSurveysByStore[store.id] || []
              const ragRating = (store as any).rag_scores?.rag_rating

              return (
                <div key={store.id} className="glass-card overflow-hidden">
                  <div className="p-5">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-semibold text-[var(--penn-text)] truncate">{store.name}</h3>
                      {ragRating && (
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                          ragRating === 'GREEN' ? 'bg-green-900/30 text-green-400' :
                          ragRating === 'AMBER' ? 'bg-yellow-900/30 text-yellow-400' :
                          'bg-red-900/30 text-red-400'
                        }`}>
                          {ragRating}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5 text-xs text-[var(--penn-text-secondary)]">
                      <div className="flex justify-between">
                        <span className="text-[var(--penn-text-muted)]">Group</span>
                        <span>{store.store_group || '—'}</span>
                      </div>
                      {address && (
                        <div className="text-[var(--penn-text-muted)]">
                          {address.line1}, {address.city} {address.postcode}
                        </div>
                      )}
                      {lastVisit && (
                        <div className="flex justify-between">
                          <span className="text-[var(--penn-text-muted)]">Last visit</span>
                          <span>{new Date(lastVisit.submitted_at || lastVisit.created_at).toLocaleDateString()}</span>
                        </div>
                      )}
                      {pendingSurveys.length > 0 && (
                        <div className="text-amber-400 font-medium">
                          {pendingSurveys.length} pending survey{pendingSurveys.length > 1 ? 's' : ''}
                        </div>
                      )}
                    </div>

                    <div className="mt-4">
                      <Link
                        href={`/agent/stores/${store.id}`}
                        className="w-full block text-center text-xs font-medium px-3 py-2 rounded-lg text-[var(--penn-accent-hover)] transition-colors"
                        style={{ background: 'var(--penn-accent-subtle)' }}
                      >
                        View Store
                      </Link>
                    </div>
                  </div>
                </div>
              )
            }) || (
              <div className="col-span-full text-center py-12">
                <p className="text-[var(--penn-text-muted)]">No stores assigned to your territory.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  )
}
