import { config } from 'dotenv'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

config({ path: join(__dirname, '../.env.local') })

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

const BATCH_SIZE = 100
const INTERVAL_MS = 2 * 60 * 1000 // 2 minutes

interface PostcodesIoResult {
  query: string
  result: { latitude: number; longitude: number } | null
}

async function bulkLookup(postcodes: string[]): Promise<PostcodesIoResult[]> {
  const res = await fetch('https://api.postcodes.io/postcodes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ postcodes }),
  })

  if (!res.ok) {
    throw new Error(`postcodes.io returned ${res.status}: ${await res.text()}`)
  }

  const json = await res.json()
  return json.result
}

async function processBatch(): Promise<boolean> {
  // Fetch addresses that have a postcode but no latitude
  const { data: addresses, error } = await supabase
    .from('addresses')
    .select('id, postcode')
    .not('postcode', 'is', null)
    .is('latitude', null)
    .limit(BATCH_SIZE)

  if (error) {
    console.error('Error querying addresses:', error.message)
    return false
  }

  if (!addresses || addresses.length === 0) {
    console.log('No more addresses to geocode.')
    return false
  }

  console.log(`\nProcessing ${addresses.length} addresses...`)

  // Clean postcodes for lookup
  const postcodes = addresses.map((a) => a.postcode!.trim())
  const results = await bulkLookup(postcodes)

  let updated = 0
  let notFound = 0

  for (const result of results) {
    if (!result.result) {
      notFound++
      continue
    }

    // Find the address(es) matching this postcode
    const matching = addresses.filter(
      (a) => a.postcode!.trim() === result.query
    )

    for (const addr of matching) {
      const { error: updateError } = await supabase
        .from('addresses')
        .update({
          latitude: result.result.latitude,
          longitude: result.result.longitude,
        })
        .eq('id', addr.id)

      if (updateError) {
        console.error(`  Failed to update ${addr.id}:`, updateError.message)
      } else {
        updated++
      }
    }
  }

  console.log(`  Updated: ${updated} | Not found: ${notFound}`)
  return true
}

async function main() {
  // Count how many need geocoding
  const { count } = await supabase
    .from('addresses')
    .select('id', { count: 'exact', head: true })
    .not('postcode', 'is', null)
    .is('latitude', null)

  console.log(`${count ?? '?'} addresses need geocoding`)
  console.log(`Processing ${BATCH_SIZE} every ${INTERVAL_MS / 60000} minutes\n`)

  let hasMore = true

  while (hasMore) {
    const startTime = Date.now()
    hasMore = await processBatch()

    if (hasMore) {
      const remaining = await supabase
        .from('addresses')
        .select('id', { count: 'exact', head: true })
        .not('postcode', 'is', null)
        .is('latitude', null)

      console.log(`  ${remaining.count ?? '?'} remaining`)

      const elapsed = Date.now() - startTime
      const waitMs = Math.max(0, INTERVAL_MS - elapsed)
      console.log(`  Waiting ${(waitMs / 1000).toFixed(0)}s until next batch...`)
      await new Promise((resolve) => setTimeout(resolve, waitMs))
    }
  }

  console.log('\nGeocoding complete!')
}

main().catch(console.error)
