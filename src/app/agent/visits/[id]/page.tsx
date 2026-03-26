import { createServerSupabaseClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import AppShell from '@/app/components/AppShell'

export default async function VisitDetailPage({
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

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  if (!profile || profile.role !== 'agent') {
    redirect('/')
  }

  const { data: visit } = await supabase
    .from('visits')
    .select(`
      id,
      agent_id,
      company_id,
      status,
      created_at,
      submitted_at,
      companies (
        name,
        customer_number,
        addresses (
          line1,
          city,
          postcode
        )
      ),
      profiles!visits_agent_id_fkey (
        first_name,
        last_name
      )
    `)
    .eq('id', id)
    .single()

  if (!visit || visit.agent_id !== user.id) {
    redirect('/agent')
  }

  const company = visit.companies as any
  const address = company?.addresses?.[0] ?? null
  const agent = visit.profiles as any

  const isInProgress = visit.status === 'in_progress'
  const statusLabel = isInProgress ? 'In Progress' : 'Submitted'

  return (
    <AppShell>
      <div className="h-full overflow-y-auto w-full">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <Link href="/agent" className="text-blue-400 hover:text-blue-300 text-sm">
            &larr; Agent Dashboard
          </Link>
        </div>

        <div className="bg-gray-900 shadow rounded-lg overflow-hidden">
          <div className="p-6">
            <div className="flex items-center justify-between mb-6">
              <h1 className="text-2xl font-bold text-white">Visit Details</h1>
              <span
                className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                  isInProgress
                    ? 'bg-yellow-900/30 text-yellow-400'
                    : 'bg-green-900/30 text-green-400'
                }`}
              >
                {statusLabel}
              </span>
            </div>

            <div className="divide-y divide-gray-700 space-y-0">
              <div className="flex justify-between py-3">
                <span className="text-gray-400">Store</span>
                <Link
                  href={`/agent/stores/${visit.company_id}`}
                  className="text-blue-400 hover:text-blue-300"
                >
                  {company?.name ?? 'Unknown'}
                </Link>
              </div>

              <div className="flex justify-between py-3">
                <span className="text-gray-400">Customer Number</span>
                <span className="text-white">{company?.customer_number ?? '-'}</span>
              </div>

              {address && (
                <div className="flex justify-between py-3">
                  <span className="text-gray-400">Address</span>
                  <span className="text-white text-right">
                    {address.line1}, {address.city} {address.postcode}
                  </span>
                </div>
              )}

              <div className="flex justify-between py-3">
                <span className="text-gray-400">Agent</span>
                <span className="text-white">
                  {agent?.first_name} {agent?.last_name}
                </span>
              </div>

              <div className="flex justify-between py-3">
                <span className="text-gray-400">Checked In</span>
                <span className="text-white">
                  {new Date(visit.created_at).toLocaleString()}
                </span>
              </div>

              {visit.submitted_at && (
                <div className="flex justify-between py-3">
                  <span className="text-gray-400">Submitted</span>
                  <span className="text-white">
                    {new Date(visit.submitted_at).toLocaleString()}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-8 flex flex-col sm:flex-row gap-4">
              {isInProgress && (
                <button
                  disabled
                  className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-md opacity-60 cursor-not-allowed text-center"
                >
                  Complete Visit
                </button>
              )}
              <Link
                href={`/agent/stores/${visit.company_id}`}
                className="flex-1 bg-gray-700 text-white px-4 py-2 rounded-md hover:bg-gray-600 text-center"
              >
                View Store
              </Link>
              <Link
                href="/agent"
                className="flex-1 bg-gray-700 text-white px-4 py-2 rounded-md hover:bg-gray-600 text-center"
              >
                Back to Dashboard
              </Link>
            </div>
          </div>
        </div>
      </div>
      </div>
    </AppShell>
  )
}
