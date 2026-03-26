import { createServerSupabaseClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

interface Store {
  id: string
  name: string
  customer_number: string
  fascia: string
  store_group: string
  territories: string[]
  tags: string[]
  addresses: { postcode: string }[]
}

export default async function StoresPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; store_group?: string; fascia?: string; rag_rating?: string }>
}) {
  const resolvedSearchParams = await searchParams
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

  // Build query based on user role
  let query = supabase
    .from('companies')
    .select(`
      id,
      name,
      customer_number,
      fascia,
      store_group,
      territories,
      tags,
      addresses!inner(postcode)
    `)

  // Filter by brand org for brand_admin
  if (profile.role === 'brand_admin' && profile.brand_org_id) {
    const { data: brandOrg } = await supabase
      .from('brand_orgs')
      .select('prefix')
      .eq('id', profile.brand_org_id)
      .single()

    if (brandOrg) {
      query = query.contains('territories', [brandOrg.prefix])
    }
  }

  // Apply search filters
  if (resolvedSearchParams.search) {
    query = query.or(`name.ilike.%${resolvedSearchParams.search}%,customer_number.ilike.%${resolvedSearchParams.search}%`)
  }

  if (resolvedSearchParams.store_group) {
    query = query.eq('store_group', resolvedSearchParams.store_group)
  }

  if (resolvedSearchParams.fascia) {
    query = query.eq('fascia', resolvedSearchParams.fascia)
  }

  const { data: stores, error } = await query

  if (error) {
    console.error('Error fetching stores:', error)
  }

  // Get unique values for filters
  const storeGroups = [...new Set((stores || []).map(s => s.store_group).filter(Boolean))]
  const fascias = [...new Set((stores || []).map(s => s.fascia).filter(Boolean))]

  return (
    <div className="min-h-screen bg-gray-950">
      <header className="bg-gray-900 shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-semibold text-white">
                Penn Field Intelligence - Admin
              </h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-300">
                {profile.first_name} {profile.last_name} ({profile.role})
              </span>
              <form action="/api/auth/signout" method="post">
                <button
                  type="submit"
                  className="text-sm text-gray-300 hover:text-white"
                >
                  Logout
                </button>
              </form>
            </div>
          </div>
        </div>
      </header>

      <nav className="bg-gray-900 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-8">
            <Link
              href="/admin/stores"
              className="border-indigo-400 text-indigo-400 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium"
            >
              Stores
            </Link>
            <Link
              href="/admin/users"
              className="border-transparent text-gray-400 hover:border-gray-600 hover:text-gray-300 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium"
            >
              Users
            </Link>
            {profile.role === 'super_admin' && (
              <Link
                href="/admin/brands"
                className="border-transparent text-gray-400 hover:border-gray-600 hover:text-gray-300 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium"
              >
                Brands
              </Link>
            )}
            <Link
              href="/admin/surveys"
              className="border-transparent text-gray-400 hover:border-gray-600 hover:text-gray-300 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium"
            >
              Surveys
            </Link>
            <Link
              href="/admin/planograms"
              className="border-transparent text-gray-400 hover:border-gray-600 hover:text-gray-300 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium"
            >
              Planograms
            </Link>
            <Link
              href="/admin/reports"
              className="border-transparent text-gray-400 hover:border-gray-600 hover:text-gray-300 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium"
            >
              Reports
            </Link>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-white">Store Management</h2>
            <button className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">
              Add New Store
            </button>
          </div>

          {/* Filters */}
          <div className="bg-gray-900 shadow rounded-lg mb-6">
            <div className="px-4 py-5 sm:p-6">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label htmlFor="search" className="block text-sm font-medium text-gray-300">
                    Search
                  </label>
                  <input
                    type="text"
                    name="search"
                    id="search"
                    defaultValue={resolvedSearchParams.search}
                    className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-400 sm:text-sm"
                    placeholder="Store name or customer number"
                  />
                </div>
                <div>
                  <label htmlFor="store_group" className="block text-sm font-medium text-gray-300">
                    Store Group
                  </label>
                  <select
                    id="store_group"
                    name="store_group"
                    defaultValue={resolvedSearchParams.store_group}
                    className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-400 sm:text-sm"
                  >
                    <option value="">All Groups</option>
                    {storeGroups.map(group => (
                      <option key={group} value={group}>{group}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="fascia" className="block text-sm font-medium text-gray-300">
                    Fascia
                  </label>
                  <select
                    id="fascia"
                    name="fascia"
                    defaultValue={resolvedSearchParams.fascia}
                    className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-400 sm:text-sm"
                  >
                    <option value="">All Fascias</option>
                    {fascias.map(fascia => (
                      <option key={fascia} value={fascia}>{fascia}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700"
                  >
                    Filter
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Stores Table */}
          <div className="bg-gray-900 shadow overflow-hidden sm:rounded-md">
            <ul className="divide-y divide-gray-700">
              {stores?.map((store: Store) => (
                <li key={store.id}>
                  <Link href={`/admin/stores/${store.id}`} className="block hover:bg-gray-800">
                    <div className="px-4 py-4 sm:px-6">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10">
                            <div className="h-10 w-10 rounded-full bg-gray-600 flex items-center justify-center">
                              <span className="text-sm font-medium text-gray-300">
                                {store.name.charAt(0)}
                              </span>
                            </div>
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-white">
                              {store.name}
                            </div>
                            <div className="text-sm text-gray-400">
                              {store.customer_number} • {store.fascia} • {store.store_group}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-4">
                          <div className="text-sm text-gray-400">
                            {store.addresses?.[0]?.postcode || 'No address'}
                          </div>
                          <div className="text-sm text-gray-400">
                            Territories: {store.territories?.join(', ') || 'None'}
                          </div>
                          <div className="text-sm text-gray-400">
                            RAG: <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-900/30 text-green-400">
                              Green
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Link>
                </li>
              )) || (
                <li className="px-4 py-4 sm:px-6 text-center text-gray-400">
                  No stores found
                </li>
              )}
            </ul>
          </div>
        </div>
      </main>
    </div>
  )
}