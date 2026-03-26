import { createServerSupabaseClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export default async function NewSurveyPage() {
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

  // Get brand orgs for super_admin, or just the user's brand org
  let brandOrgsQuery = supabase
    .from('brand_orgs')
    .select('id, name, prefix')
    .order('name')

  if (profile.role === 'brand_admin') {
    brandOrgsQuery = brandOrgsQuery.eq('id', profile.brand_org_id)
  }

  const { data: brandOrgs } = await brandOrgsQuery

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <Link
            href="/admin/surveys"
            className="text-blue-400 hover:text-blue-300"
          >
            ← Back to Surveys
          </Link>
        </div>

        <div className="bg-gray-900 shadow sm:rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg leading-6 font-medium text-white mb-4">
              Create New Survey
            </h3>

            <form action="/api/surveys" method="POST" className="space-y-6">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-300">
                  Survey Name *
                </label>
                <input
                  type="text"
                  name="name"
                  id="name"
                  required
                  className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  placeholder="e.g. Monthly Store Audit"
                />
              </div>

              <div>
                <label htmlFor="description" className="block text-sm font-medium text-gray-300">
                  Description
                </label>
                <textarea
                  name="description"
                  id="description"
                  rows={3}
                  className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Brief description of the survey purpose"
                />
              </div>

              <div>
                <label htmlFor="brand_org_id" className="block text-sm font-medium text-gray-300">
                  Brand Organization *
                </label>
                <select
                  name="brand_org_id"
                  id="brand_org_id"
                  required
                  className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Select a brand organization</option>
                  {brandOrgs?.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name} ({org.prefix})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="style" className="block text-sm font-medium text-gray-300">
                  Survey Style *
                </label>
                <select
                  name="style"
                  id="style"
                  required
                  className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Select survey style</option>
                  <option value="instance-monthly">Instance Monthly - New response per company per month</option>
                  <option value="once">Once - One response per company ever</option>
                  <option value="editable">Editable - Single response that can be updated</option>
                </select>
              </div>

              <div>
                <label htmlFor="tags" className="block text-sm font-medium text-gray-300">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  name="tags"
                  id="tags"
                  className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  placeholder="compliance, monthly, audit"
                />
              </div>

              <div className="flex items-center">
                <input
                  id="show_last_response"
                  name="show_last_response"
                  type="checkbox"
                  className="h-4 w-4 text-blue-400 focus:ring-blue-500 border-gray-600 rounded"
                />
                <label htmlFor="show_last_response" className="ml-2 block text-sm text-white">
                  Show last response as default values
                </label>
              </div>

              <div className="flex justify-end space-x-3">
                <Link
                  href="/admin/surveys"
                  className="bg-gray-900 py-2 px-4 border border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-300 hover:bg-gray-800"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  className="bg-blue-600 py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white hover:bg-blue-700"
                >
                  Create Survey
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}