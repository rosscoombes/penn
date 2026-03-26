import { createServerSupabaseClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import AppShell from '@/app/components/AppShell'

export default async function ActivityPage() {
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

  // Get recent activities
  const { data: activities } = await supabase
    .from('activities')
    .select(`
      *,
      companies (
        name,
        customer_number
      ),
      visits (
        id
      )
    `)
    .eq('agent_id', user.id)
    .order('created_at', { ascending: false })
    .limit(50)

  return (
    <AppShell>
      <div className="h-full overflow-y-auto w-full">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">Activity Log</h1>
            <p className="mt-2 text-gray-400">Your recent interactions with stores</p>
          </div>
          <Link
            href="/agent/activity/new"
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
          >
            Log Activity
          </Link>
        </div>

        {activities && activities.length > 0 ? (
          <div className="bg-gray-900 shadow overflow-hidden sm:rounded-md">
            <ul className="divide-y divide-gray-700">
              {activities.map((activity) => (
                <li key={activity.id}>
                  <div className="px-4 py-4 sm:px-6">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center">
                          <p className="text-lg font-medium text-white">{activity.action}</p>
                          {activity.outcome && (
                            <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-700 text-gray-200">
                              {activity.outcome}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-gray-400">
                          {activity.companies?.name} ({activity.companies?.customer_number})
                        </p>
                        {activity.note && (
                          <p className="mt-1 text-sm text-gray-400">{activity.note}</p>
                        )}
                        <div className="mt-2 flex items-center text-sm text-gray-400">
                          <span>{new Date(activity.created_at).toLocaleString()}</span>
                          {activity.visit_id && (
                            <span className="ml-2">• Part of visit</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="bg-gray-900 shadow rounded-lg p-12 text-center">
            <p className="text-gray-400">
              No activities logged yet.{' '}
              <Link href="/agent/activity/new" className="text-blue-400 hover:text-blue-300">
                Log your first activity
              </Link>.
            </p>
          </div>
        )}
      </div>
      </div>
    </AppShell>
  )
}