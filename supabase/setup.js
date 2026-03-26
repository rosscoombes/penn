import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing environment variables')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
})

async function runSqlFile(filePath: string) {
  try {
    const sql = readFileSync(filePath, 'utf8')
    console.log(`Running ${filePath}...`)

    const { error } = await supabase.rpc('exec_sql', { sql })

    if (error) {
      console.error(`Error running ${filePath}:`, error)
      return false
    }

    console.log(`${filePath} completed successfully`)
    return true
  } catch (error) {
    console.error(`Failed to run ${filePath}:`, error)
    return false
  }
}

async function setupDatabase() {
  console.log('Setting up database...')

  // Run schema
  const schemaSuccess = await runSqlFile(join(__dirname, 'schema.sql'))
  if (!schemaSuccess) {
    console.error('Schema setup failed')
    return
  }

  // Run seed
  const seedSuccess = await runSqlFile(join(__dirname, 'seed.sql'))
  if (!seedSuccess) {
    console.error('Seed setup failed')
    return
  }

  console.log('Database setup completed!')
}

setupDatabase()