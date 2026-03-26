import { config } from 'dotenv'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

config({ path: join(__dirname, '../.env.local') })

import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'fs'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY // Need service role key for admin operations

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing environment variables. Please set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
})

async function seedDatabase() {
  try {
    console.log('Starting database seeding...')

    // Create test users
    const users = [
      { email: 'admin@penn.com', password: 'password123', firstName: 'Super', lastName: 'Admin', role: 'super_admin' },
      { email: 'brand@penn.com', password: 'password123', firstName: 'Brand', lastName: 'Admin', role: 'brand_admin' },
      { email: 'manager@penn.com', password: 'password123', firstName: 'Team', lastName: 'Manager', role: 'manager' },
      { email: 'agent@penn.com', password: 'password123', firstName: 'Field', lastName: 'Agent', role: 'agent' }
    ]

    for (const user of users) {
      console.log(`Processing user: ${user.email}`)

      // Get user by email from auth.users (this requires admin access)
      // Since we can't query auth.users directly, we'll try to create profile and handle errors
      const { data: authUsers } = await supabase.auth.admin.listUsers()
      const existingUser = authUsers.users.find(u => u.email === user.email)

      if (!existingUser) {
        console.log(`User ${user.email} not found, skipping profile creation`)
        continue
      }

      const userId = existingUser.id

      // Create profile
      const { error: profileError } = await supabase
        .from('profiles')
        .upsert({
          id: userId,
          email: user.email,
          first_name: user.firstName,
          last_name: user.lastName,
          role: user.role,
          brand_org_id: user.role === 'brand_admin' ? (await getBrandOrgId('FUM-')) : null,
          status: 'active'
        })

      if (profileError) {
        console.error(`Error creating profile for ${user.email}:`, profileError)
      } else {
        console.log(`Profile created for ${user.email}`)
      }
    }

    console.log('Database seeding completed!')
  } catch (error) {
    console.error('Seeding failed:', error)
  }
}

async function getBrandOrgId(prefix: string) {
  const { data } = await supabase
    .from('brand_orgs')
    .select('id')
    .eq('prefix', prefix)
    .single()
  return data?.id
}

// Run the seeding
seedDatabase()