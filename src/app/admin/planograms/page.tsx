import { createServerSupabaseClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export default async function AdminPlanogramsPage() {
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

  // Get planograms for this brand org (or all for super_admin)
  let query = supabase
    .from('planograms')
    .select(`
      *,
      brand_orgs (
        name,
        prefix
      )
    `)
    .order('created_at', { ascending: false })

  if (profile.role === 'brand_admin') {
    query = query.eq('brand_org_id', profile.brand_org_id)
  }

  const { data: planograms } = await query

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">Planograms</h1>
            <p className="mt-2 text-gray-400">Manage product shelf layouts</p>
          </div>
          <Link
            href="/admin/planograms/new"
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
          >
            Create Planogram
          </Link>
        </div>

        <div className="bg-gray-900 shadow overflow-hidden sm:rounded-md">
          <ul className="divide-y divide-gray-700">
            {planograms?.map((planogram) => {
              const products = planogram.products as any
              const totalProducts = products?.containers?.reduce((total: number, shelf: any[]) =>
                total + (shelf?.filter(p => p.sku)?.length || 0), 0) || 0

              return (
                <li key={planogram.id}>
                  <div className="px-4 py-4 sm:px-6">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center">
                          <p className="text-lg font-medium text-white">{planogram.name}</p>
                        </div>
                        <div className="mt-2 flex items-center text-sm text-gray-400">
                          <span>Brand: {planogram.brand_orgs?.name || 'N/A'}</span>
                          <span className="mx-2">•</span>
                          <span>{products?.rows || 0} shelves</span>
                          <span className="mx-2">•</span>
                          <span>{totalProducts} products</span>
                        </div>
                      </div>
                      <div className="flex items-center space-x-4">
                        <Link
                          href={`/admin/planograms/${planogram.id}`}
                          className="text-blue-400 hover:text-blue-300"
                        >
                          Edit
                        </Link>
                      </div>
                    </div>
                  </div>
                </li>
              )
            }) || (
              <li>
                <div className="px-4 py-8 text-center text-gray-400">
                  No planograms found. <Link href="/admin/planograms/new" className="text-blue-400 hover:text-blue-300">Create your first planogram</Link>.
                </div>
              </li>
            )}
          </ul>
        </div>
      </div>
    </div>
  )
}