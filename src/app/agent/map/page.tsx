import { createServerSupabaseClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import AppShell from '@/app/components/AppShell'
import StoreMap from './StoreMap'

export default async function AgentMapPage() {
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

  const { data: stores } = await supabase
    .from('companies')
    .select(`
      id,
      name,
      store_front,
      addresses (
        latitude,
        longitude
      )
    `)
    .contains('territories', [profile.territory])
    .order('name')

  // Flatten to pins — only stores with geocoded addresses
  const pins = (stores || [])
    .filter((s) => s.addresses?.[0]?.latitude && s.addresses?.[0]?.longitude)
    .map((s) => ({
      id: s.id,
      name: s.name,
      storeFront: s.store_front,
      lat: s.addresses[0].latitude as number,
      lng: s.addresses[0].longitude as number,
    }))

  return (
    <AppShell>
      <div className="h-full flex flex-col">
        <div className="px-4 sm:px-6 lg:px-8 py-4 flex-shrink-0">
          <h1 className="text-2xl font-bold text-[var(--penn-text)]">Map</h1>
          <p className="mt-1 text-sm text-[var(--penn-text-secondary)]">
            {pins.length} stores in {profile.territory}
          </p>
        </div>
        <div className="flex-1 min-h-0">
          <StoreMap pins={pins} />
        </div>
      </div>
    </AppShell>
  )
}
