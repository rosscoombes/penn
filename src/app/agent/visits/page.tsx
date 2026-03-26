import { createServerSupabaseClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import AppShell from '@/app/components/AppShell'

export default async function MyVisitsPage() {
  const supabase = await createServerSupabaseClient()

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  if (!profile || profile.role !== 'agent') {
    redirect('/')
  }

  const { data: visits } = await supabase
    .from('visits')
    .select(`
      id,
      status,
      created_at,
      submitted_at,
      company:companies (
        name,
        customer_number
      )
    `)
    .eq('agent_id', user.id)
    .order('created_at', { ascending: false })
    .limit(50)

  return (
    <AppShell>
      <div className="h-full overflow-y-auto w-full">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">My Visits</h1>
            <p className="mt-2 text-gray-400">Your recent store visits</p>
          </div>
          <Link
            href="/agent"
            className="bg-gray-700 text-white px-4 py-2 rounded-md hover:bg-gray-600"
          >
            Back to Dashboard
          </Link>
        </div>

        {visits && visits.length > 0 ? (
          <div className="bg-gray-900 shadow rounded-lg overflow-hidden divide-y divide-gray-700">
            {visits.map((visit) => {
              const company = visit.company as any
              const isInProgress = visit.status === 'in_progress'
              const displayDate = visit.submitted_at || visit.created_at

              return (
                <Link
                  key={visit.id}
                  href={`/agent/visits/${visit.id}`}
                  className="block p-4 hover:bg-gray-800 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-white font-medium truncate">
                        {company?.name ?? 'Unknown Store'}
                      </h3>
                      <p className="text-sm text-gray-400 mt-1">
                        {company?.customer_number ?? '-'} &middot;{' '}
                        {new Date(displayDate).toLocaleDateString()}
                      </p>
                    </div>
                    <span
                      className={`ml-4 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${
                        isInProgress
                          ? 'bg-yellow-900/30 text-yellow-400'
                          : 'bg-green-900/30 text-green-400'
                      }`}
                    >
                      {isInProgress ? 'In Progress' : 'Submitted'}
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        ) : (
          <div className="bg-gray-900 shadow rounded-lg p-12 text-center">
            <p className="text-gray-400">No visits yet.</p>
          </div>
        )}
      </div>
      </div>
    </AppShell>
  )
}
