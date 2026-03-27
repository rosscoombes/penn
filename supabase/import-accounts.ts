import { config } from 'dotenv'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

config({ path: join(__dirname, '../.env.local') })

import { createClient } from '@supabase/supabase-js'
import { createReadStream } from 'fs'
import { parse } from 'csv-parse'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing environment variables. Please set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { autoRefreshToken: false, persistSession: false }
})

const BATCH_SIZE = 500

interface CsvRow {
  id: string
  name: string
  p2r_customer_no: string
  contact_first_name: string
  contact_last_name: string
  email: string
  phone: string
  note: string
  status: string
  tier: string
  fascia: string
  classification: string
  store_group: string
  store_front: string
  operator_type: string
  grade_score: string
  territories: string
  tags: string
  city: string
  post_code: string
  zone: string
  rag_rating: string
  potential_status: string
  paid_spend_total: string
  spend_per_active_month: string
  active_months: string
  first_paid_order_date: string
  agent: string
}

function parseJsonArray(val: string): string[] {
  if (!val) return []
  try {
    const parsed = JSON.parse(val)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function normaliseStatus(val: string): string {
  const s = (val || '').toLowerCase().trim()
  if (s === 'active') return 'active'
  if (s === 'closed') return 'closed'
  return 'inactive'
}

function toCompanyRow(row: CsvRow) {
  return {
    customer_number: row.p2r_customer_no,
    name: row.name,
    contact_first_name: row.contact_first_name || null,
    contact_last_name: row.contact_last_name || null,
    email: row.email || null,
    phone: row.phone || null,
    note: row.note || null,
    status: normaliseStatus(row.status),
    tier: row.tier || null,
    fascia: row.fascia || null,
    classification: row.classification || null,
    store_group: row.store_group || null,
    store_front: row.store_front || null,
    operator_type: row.operator_type || null,
    grade_score: row.grade_score || null,
    territories: parseJsonArray(row.territories),
    tags: parseJsonArray(row.tags),
  }
}

function toRagRow(companyId: string, row: CsvRow) {
  return {
    company_id: companyId,
    rag_rating: row.rag_rating || null,
    potential_status: row.potential_status || null,
    paid_spend_total: parseFloat(row.paid_spend_total) || 0,
    spend_per_active_month: parseFloat(row.spend_per_active_month) || 0,
    active_months: parseInt(row.active_months) || 0,
    first_paid_order_date: row.first_paid_order_date || null,
  }
}

function toAddressRow(companyId: string, row: CsvRow) {
  if (!row.city && !row.post_code) return null
  return {
    company_id: companyId,
    type: 'shipping' as const,
    city: row.city || null,
    postcode: row.post_code || null,
    country: 'GB',
  }
}

async function readCsv(filePath: string): Promise<CsvRow[]> {
  return new Promise((resolve, reject) => {
    const rows: CsvRow[] = []
    createReadStream(filePath)
      .pipe(parse({ columns: true, skip_empty_lines: true, trim: true, bom: true }))
      .on('data', (row: CsvRow) => rows.push(row))
      .on('end', () => resolve(rows))
      .on('error', reject)
  })
}

async function importAccounts() {
  const csvPath = join(__dirname, '../Stores.csv')
  console.log('Reading CSV...')
  const allRows = await readCsv(csvPath)
  console.log(`Parsed ${allRows.length} rows from CSV`)

  const withP2r = allRows.filter(r => r.p2r_customer_no && r.p2r_customer_no.trim())
  // Deduplicate — last row per p2r_customer_no wins
  const deduped = new Map<string, CsvRow>()
  for (const row of withP2r) deduped.set(row.p2r_customer_no, row)
  const rows = [...deduped.values()]
  console.log(`${withP2r.length} rows have p2r_customer_no, ${rows.length} unique (skipping ${allRows.length - withP2r.length} without, ${withP2r.length - rows.length} dupes)`)

  // Step 1: Insert companies in batches
  console.log('\n--- Step 1: Inserting companies ---')
  let companiesCreated = 0
  let errors = 0

  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE)
    const companyRows = batch.map(toCompanyRow)

    const { error } = await supabase.from('companies').insert(companyRows)

    if (error) {
      console.error(`\nError batch ${i / BATCH_SIZE + 1}:`, error.message)
      errors++
    } else {
      companiesCreated += batch.length
    }

    process.stdout.write(`\r  Companies: ${companiesCreated}/${rows.length}`)
  }
  console.log('')

  // Step 2: Build customer_number -> UUID lookup (paginated)
  console.log('\n--- Step 2: Building ID lookup ---')
  const idLookup = new Map<string, string>()
  const PAGE_SIZE = 1000
  let from = 0
  let hasMore = true

  while (hasMore) {
    const { data: page, error } = await supabase
      .from('companies')
      .select('id, customer_number')
      .range(from, from + PAGE_SIZE - 1)

    if (error) {
      console.error('Failed to query companies:', error.message)
      process.exit(1)
    }

    for (const c of page) {
      if (c.customer_number) idLookup.set(c.customer_number, c.id)
    }

    hasMore = page.length === PAGE_SIZE
    from += PAGE_SIZE
  }
  console.log(`  Loaded ${idLookup.size} company IDs`)

  // Step 3: Insert addresses and rag_scores
  console.log('\n--- Step 3: Importing addresses & RAG scores ---')
  let addressesCreated = 0
  let ragScoresCreated = 0

  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE)

    const addressRows: NonNullable<ReturnType<typeof toAddressRow>>[] = []
    const ragRows: ReturnType<typeof toRagRow>[] = []

    for (const row of batch) {
      const companyId = idLookup.get(row.p2r_customer_no)
      if (!companyId) continue

      const addr = toAddressRow(companyId, row)
      if (addr) addressRows.push(addr)

      ragRows.push(toRagRow(companyId, row))
    }

    if (addressRows.length > 0) {
      const { error } = await supabase.from('addresses').insert(addressRows)
      if (error) {
        console.error(`\nError inserting addresses batch ${i / BATCH_SIZE + 1}:`, error.message)
        errors++
      } else {
        addressesCreated += addressRows.length
      }
    }

    if (ragRows.length > 0) {
      const { error } = await supabase.from('rag_scores').upsert(ragRows, { onConflict: 'company_id' })
      if (error) {
        console.error(`\nError inserting rag_scores batch ${i / BATCH_SIZE + 1}:`, error.message)
        errors++
      } else {
        ragScoresCreated += ragRows.length
      }
    }

    const progress = Math.min(i + BATCH_SIZE, rows.length)
    process.stdout.write(`\r  Addresses: ${addressesCreated} | RAG Scores: ${ragScoresCreated} | Progress: ${progress}/${rows.length}`)
  }
  console.log('')

  console.log('\n--- Import Summary ---')
  console.log(`Companies:  ${companiesCreated}`)
  console.log(`Addresses:  ${addressesCreated}`)
  console.log(`RAG Scores: ${ragScoresCreated}`)
  console.log(`Skipped (no p2r_customer_no): ${allRows.length - rows.length}`)
  if (errors > 0) console.log(`Errors:     ${errors}`)
  console.log('Done!')
}

importAccounts().catch(console.error)
