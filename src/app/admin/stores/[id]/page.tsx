import { createServerSupabaseClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

interface StoreDetail {
  id: string
  name: string
  customer_number: string
  fascia: string
  store_group: string
  territories: string[]
  tags: string[]
  contact_first_name: string
  contact_last_name: string
  email: string
  phone: string
  note: string
  addresses: Array<{
    type: string
    line1: string
    line2: string
    city: string
    county: string
    postcode: string
    country: string
  }>
}

export default async function StoreDetailPage({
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

  // Get store details
  const { data: store, error } = await supabase
    .from('companies')
    .select(`
      id,
      name,
      customer_number,
      fascia,
      store_group,
      territories,
      tags,
      contact_first_name,
      contact_last_name,
      email,
      phone,
      note,
      addresses (
        type,
        line1,
        line2,
        city,
        county,
        postcode,
        country
      )
    `)
    .eq('id', id)
    .single()

  if (error || !store) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-white mb-4">Store Not Found</h2>
          <Link
            href="/admin/stores"
            className="text-indigo-400 hover:text-indigo-400"
          >
            Back to Stores
          </Link>
        </div>
      </div>
    )
  }

  // Check permissions for brand_admin
  if (profile.role === 'brand_admin' && profile.brand_org_id) {
    const { data: brandOrg } = await supabase
      .from('brand_orgs')
      .select('prefix')
      .eq('id', profile.brand_org_id)
      .single()

    if (brandOrg && !store.territories?.some((t: string) => t.startsWith(brandOrg.prefix))) {
      redirect('/admin/stores')
    }
  }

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
            <div>
              <h2 className="text-2xl font-bold text-white">{store.name}</h2>
              <p className="text-gray-400">Customer #{store.customer_number}</p>
            </div>
            <div className="flex space-x-3">
              <button className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">
                Edit Store
              </button>
              <Link
                href="/admin/stores"
                className="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700"
              >
                Back to Stores
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Store Information */}
            <div className="lg:col-span-2">
              <div className="bg-gray-900 shadow rounded-lg">
                <div className="px-4 py-5 sm:p-6">
                  <h3 className="text-lg font-medium text-white mb-4">Store Information</h3>
                  <dl className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
                    <div>
                      <dt className="text-sm font-medium text-gray-400">Fascia</dt>
                      <dd className="mt-1 text-sm text-white">{store.fascia}</dd>
                    </div>
                    <div>
                      <dt className="text-sm font-medium text-gray-400">Store Group</dt>
                      <dd className="mt-1 text-sm text-white">{store.store_group}</dd>
                    </div>
                    <div>
                      <dt className="text-sm font-medium text-gray-400">Territories</dt>
                      <dd className="mt-1 text-sm text-white">
                        {store.territories?.join(', ') || 'None assigned'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm font-medium text-gray-400">Tags</dt>
                      <dd className="mt-1 text-sm text-white">
                        {store.tags?.map((tag: string) => (
                          <span key={tag} className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-700 text-gray-200 mr-1">
                            {tag}
                          </span>
                        )) || 'No tags'}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              {/* Contact Information */}
              <div className="bg-gray-900 shadow rounded-lg mt-6">
                <div className="px-4 py-5 sm:p-6">
                  <h3 className="text-lg font-medium text-white mb-4">Contact Information</h3>
                  <dl className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
                    <div>
                      <dt className="text-sm font-medium text-gray-400">Contact Name</dt>
                      <dd className="mt-1 text-sm text-white">
                        {store.contact_first_name} {store.contact_last_name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm font-medium text-gray-400">Email</dt>
                      <dd className="mt-1 text-sm text-white">{store.email || 'Not provided'}</dd>
                    </div>
                    <div>
                      <dt className="text-sm font-medium text-gray-400">Phone</dt>
                      <dd className="mt-1 text-sm text-white">{store.phone || 'Not provided'}</dd>
                    </div>
                  </dl>
                  {store.note && (
                    <div className="mt-4">
                      <dt className="text-sm font-medium text-gray-400">Notes</dt>
                      <dd className="mt-1 text-sm text-white">{store.note}</dd>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Addresses */}
            <div>
              <div className="bg-gray-900 shadow rounded-lg">
                <div className="px-4 py-5 sm:p-6">
                  <h3 className="text-lg font-medium text-white mb-4">Addresses</h3>
                  {store.addresses?.length > 0 ? (
                    <div className="space-y-4">
                      {store.addresses.map((address, index) => (
                        <div key={index} className="border border-gray-700 rounded-md p-4">
                          <div className="text-sm font-medium text-white capitalize mb-2">
                            {address.type} Address
                          </div>
                          <div className="text-sm text-gray-400">
                            {address.line1}<br />
                            {address.line2 && <>{address.line2}<br /></>}
                            {address.city}, {address.county} {address.postcode}<br />
                            {address.country}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-400">No addresses on file</p>
                  )}
                </div>
              </div>

              {/* Quick Actions */}
              <div className="bg-gray-900 shadow rounded-lg mt-6">
                <div className="px-4 py-5 sm:p-6">
                  <h3 className="text-lg font-medium text-white mb-4">Quick Actions</h3>
                  <div className="space-y-3">
                    <button className="w-full bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 text-sm">
                      Start New Visit
                    </button>
                    <button className="w-full bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 text-sm">
                      View Visit History
                    </button>
                    <button className="w-full bg-yellow-600 text-white px-4 py-2 rounded-md hover:bg-yellow-700 text-sm">
                      View Order History
                    </button>
                    <button className="w-full bg-purple-600 text-white px-4 py-2 rounded-md hover:bg-purple-700 text-sm">
                      Manage Assets
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}