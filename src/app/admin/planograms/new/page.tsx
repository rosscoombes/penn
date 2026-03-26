import { createServerSupabaseClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export default async function NewPlanogramPage() {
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

  // Get products for the first brand org (or user's brand org)
  const brandOrgId = profile.role === 'brand_admin' ? profile.brand_org_id : brandOrgs?.[0]?.id
  const { data: products } = brandOrgId ? await supabase
    .from('products')
    .select('sku, name, brand, type, image_url, pack_size')
    .eq('brand', brandOrgs?.find(org => org.id === brandOrgId)?.name)
    .order('name') : { data: [] }

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <Link
            href="/admin/planograms"
            className="text-blue-400 hover:text-blue-300"
          >
            ← Back to Planograms
          </Link>
        </div>

        <div className="bg-gray-900 shadow sm:rounded-lg mb-8">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg leading-6 font-medium text-white mb-4">
              Create New Planogram
            </h3>

            <form action="/api/planograms" method="POST" className="space-y-6">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <label htmlFor="name" className="block text-sm font-medium text-gray-300">
                    Planogram Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    id="name"
                    required
                    className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                    placeholder="e.g. Bourne Leisure Standard"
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
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                <div>
                  <label htmlFor="rows" className="block text-sm font-medium text-gray-300">
                    Number of Shelves *
                  </label>
                  <input
                    type="number"
                    name="rows"
                    id="rows"
                    min="1"
                    max="10"
                    defaultValue="3"
                    required
                    className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label htmlFor="columns" className="block text-sm font-medium text-gray-300">
                    Products per Shelf *
                  </label>
                  <input
                    type="number"
                    name="columns"
                    id="columns"
                    min="1"
                    max="20"
                    defaultValue="5"
                    required
                    className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label htmlFor="max_products" className="block text-sm font-medium text-gray-300">
                    Max Products per Shelf
                  </label>
                  <input
                    type="number"
                    name="max_products"
                    id="max_products"
                    min="1"
                    max="20"
                    defaultValue="5"
                    className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3">
                <Link
                  href="/admin/planograms"
                  className="bg-gray-900 py-2 px-4 border border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-300 hover:bg-gray-800"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  className="bg-blue-600 py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white hover:bg-blue-700"
                >
                  Create Planogram
                </button>
              </div>
            </form>
          </div>
        </div>

        <div className="bg-gray-900 shadow sm:rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h4 className="text-md font-medium text-white mb-4">Available Products</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {products?.map((product) => (
                <div key={product.sku} className="border border-gray-700 rounded-lg p-4">
                  <div className="flex items-center space-x-3">
                    {product.image_url && (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="w-12 h-12 object-cover rounded"
                      />
                    )}
                    <div className="flex-1">
                      <p className="text-sm font-medium text-white">{product.name}</p>
                      <p className="text-xs text-gray-400">{product.sku}</p>
                      <p className="text-xs text-gray-400">{product.brand} • {product.type}</p>
                    </div>
                  </div>
                </div>
              )) || (
                <p className="text-gray-400 col-span-full">Select a brand organization to see available products</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}