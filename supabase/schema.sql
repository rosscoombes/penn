-- Penn Field Intelligence Platform Database Schema
-- Run this in Supabase SQL Editor

-- ============================================================
-- ORGANISATIONS & USERS
-- ============================================================

CREATE TABLE brand_orgs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,                    -- e.g. "FUMi", "IVG", "Vape Local"
  prefix TEXT NOT NULL UNIQUE,           -- e.g. "FUM-", "IVG-", "TER-"
  logo_url TEXT,
  filter_brand TEXT,                     -- brand name for filtering products
  filter_tag TEXT,                       -- tag for filtering products
  filter_types TEXT[],                   -- product types to filter on
  zones BOOLEAN DEFAULT FALSE,          -- whether this org uses zone-based territories
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id),
  email TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  full_name TEXT GENERATED ALWAYS AS (first_name || ' ' || last_name) STORED,
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'brand_admin', 'manager', 'agent')),
  brand_org_id UUID REFERENCES brand_orgs(id),
  territory TEXT,                        -- territory code for agents
  region TEXT,                           -- region for managers
  manager_id UUID REFERENCES profiles(id),
  phone TEXT,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- STORES / ACCOUNTS
-- ============================================================

CREATE TABLE companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  customer_number TEXT UNIQUE,            -- P2R customer number
  contact_first_name TEXT,
  contact_last_name TEXT,
  email TEXT,
  phone TEXT,
  note TEXT,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'closed')),

  -- Classification
  fascia TEXT,                           -- e.g. "Rontec", "Bourne Leisure", "Spar"
  store_group TEXT,                      -- e.g. "Rontec", "Park Group", "Indie"
  classification TEXT,                   -- store classification
  store_front TEXT,                      -- storefront type
  operator_type TEXT,                    -- operator type
  tier TEXT,                             -- account tier
  grade_score TEXT,                      -- grading score

  -- Territories (multi-brand)
  territories TEXT[] DEFAULT '{}',       -- e.g. ["FUM-London","IVG-London","TER-009"]

  -- Tags
  tags TEXT[] DEFAULT '{}',

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('billing', 'shipping', 'registered')),
  line1 TEXT,
  line2 TEXT,
  city TEXT,
  county TEXT,
  postcode TEXT,
  country TEXT DEFAULT 'GB',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION
);

-- ============================================================
-- PRODUCTS & PLANOGRAMS
-- ============================================================

CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku TEXT NOT NULL UNIQUE,              -- e.g. "P2R-6366"
  name TEXT NOT NULL,
  brand TEXT,                            -- e.g. "FUMI", "IVG", "Ignite"
  type TEXT,                             -- e.g. "Nic Pouches", "Pre-Filled Pods"
  tags TEXT,                             -- comma-separated tags
  image_url TEXT,
  pack_size INTEGER,
  price NUMERIC(10,2),
  cost_price NUMERIC(10,2),
  rrp NUMERIC(10,2),
  status TEXT DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE planograms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,                    -- e.g. "Bourne Leisure 1m"
  brand_org_id UUID REFERENCES brand_orgs(id),
  products JSONB NOT NULL,              -- { rows: N, columns: 1, containers: [[{sku, name, image_url, pack_size},...], ...] }
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- SURVEYS & QUESTIONS
-- ============================================================

CREATE TABLE surveys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,                    -- e.g. "Bourne Leisure 2M"
  description TEXT,
  brand_org_id UUID REFERENCES brand_orgs(id),
  style TEXT NOT NULL CHECK (style IN ('instance-monthly', 'once', 'editable')),
    -- instance-monthly: new response per company per month
    -- once: one response per company ever
    -- editable: single response that gets updated
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'archived')),
  show_last_response BOOLEAN DEFAULT FALSE,
  tags TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question TEXT NOT NULL,
  description TEXT,
  style TEXT NOT NULL CHECK (style IN ('radio', 'single', 'multi', 'text', 'number', 'date', 'file', 'planogram')),
    -- radio: yes/no or similar binary
    -- single: single select from options
    -- multi: multi select from options
    -- text: free text
    -- number: numeric input
    -- date: date picker
    -- file: photo/file upload
    -- planogram: interactive planogram grid (tick visible SKUs)
  options JSONB,
    -- For radio/single/multi: ["Option A", "Option B", ...]
    -- For planogram: { rows: N, columns: 1, containers: [[{sku, name, image_url, pack_size},...], ...] }
    -- For other types: null
  section TEXT,                          -- optional section grouping within survey
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE survey_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  survey_id UUID NOT NULL REFERENCES surveys(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(id),
  sequence INTEGER NOT NULL,             -- display order
  UNIQUE(survey_id, question_id)
);

-- ============================================================
-- VISITS & ACTIVITIES
-- ============================================================

CREATE TABLE visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES profiles(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  status TEXT DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'reviewed')),

  -- Check-in data
  checked_in_at TIMESTAMPTZ,
  check_in_latitude DOUBLE PRECISION,
  check_in_longitude DOUBLE PRECISION,
  geo_verified BOOLEAN DEFAULT FALSE,    -- true if within acceptable radius of store

  -- Submission
  submitted_at TIMESTAMPTZ,
  notes TEXT,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES profiles(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  visit_id UUID REFERENCES visits(id),   -- optional link to visit
  action TEXT NOT NULL,                   -- "Check-In", "Call", "Email", "Note", etc.
  outcome TEXT,                           -- "Spoke to DM", "Didn't speak to DM", etc.
  note TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  starts TIMESTAMPTZ DEFAULT NOW(),
  ends TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- SURVEY RESPONSES
-- ============================================================

CREATE TABLE survey_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  survey_id UUID NOT NULL REFERENCES surveys(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  agent_id UUID NOT NULL REFERENCES profiles(id),
  visit_id UUID REFERENCES visits(id),   -- link to the visit this was completed in
  status TEXT DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE survey_response_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  response_id UUID NOT NULL REFERENCES survey_responses(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(id),
  answer JSONB NOT NULL,
    -- radio/single: "Yes" or "Option A"
    -- multi: ["Option A", "Option B"]
    -- text: "Free text answer"
    -- number: 42
    -- date: "2026-03-25"
    -- file: ["path/to/file1.jpg", "path/to/file2.jpg"]
    -- planogram: [[{sku, enabled, quantity}, ...], ...]  (per shelf)
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ORDERS & REVENUE
-- ============================================================

CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  order_number TEXT NOT NULL UNIQUE,
  payment_status TEXT CHECK (payment_status IN ('paid', 'pending', 'partially_refunded', 'refunded', 'voided')),
  fulfillment_status TEXT CHECK (fulfillment_status IN ('fulfilled', 'unfulfilled', 'partial')),
  discount_codes TEXT,
  tags TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE order_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  sku TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  price NUMERIC(10,2) NOT NULL,          -- unit price ex-VAT
  cost_price NUMERIC(10,2),
  brand TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ASSETS (CTUs, Displays, etc.)
-- ============================================================

CREATE TABLE assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  agent_id UUID REFERENCES profiles(id),
  name TEXT NOT NULL,
  sku TEXT,
  brand TEXT,
  description TEXT,
  quantity INTEGER DEFAULT 1,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'purchased', 'installed', 'removed', 'lost')),
  image_url TEXT,
  order_number TEXT,
  purchase_date TIMESTAMPTZ,
  install_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- RAG SCORING
-- ============================================================

CREATE TABLE rag_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) UNIQUE,
  paid_spend_total NUMERIC(12,2) DEFAULT 0,
  first_paid_order_date TIMESTAMPTZ,
  active_months INTEGER DEFAULT 0,
  spend_per_active_month NUMERIC(10,2) DEFAULT 0,
  rag_rating TEXT CHECK (rag_rating IN ('RED', 'AMBER', 'GREEN')),
  potential_status TEXT,                  -- "Top Potential", "No Potential", etc.
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- MEDIA (Photos, Voice Notes)
-- ============================================================

CREATE TABLE media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID REFERENCES visits(id),
  survey_response_id UUID REFERENCES survey_responses(id),
  uploaded_by UUID NOT NULL REFERENCES profiles(id),
  company_id UUID REFERENCES companies(id),
  type TEXT NOT NULL CHECK (type IN ('photo', 'voice_note', 'document')),
  storage_path TEXT NOT NULL,            -- Supabase Storage path
  original_filename TEXT,
  mime_type TEXT,
  caption TEXT,
  transcript TEXT,                        -- voice-to-text result (Phase 2)
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX idx_profiles_brand_org ON profiles(brand_org_id);
CREATE INDEX idx_profiles_manager ON profiles(manager_id);
CREATE INDEX idx_companies_territories ON companies USING GIN(territories);
CREATE INDEX idx_companies_store_group ON companies(store_group);
CREATE INDEX idx_companies_fascia ON companies(fascia);
CREATE INDEX idx_visits_agent ON visits(agent_id);
CREATE INDEX idx_visits_company ON visits(company_id);
CREATE INDEX idx_visits_status ON visits(status);
CREATE INDEX idx_activities_agent ON activities(agent_id);
CREATE INDEX idx_activities_company ON activities(company_id);
CREATE INDEX idx_survey_responses_survey ON survey_responses(survey_id);
CREATE INDEX idx_survey_responses_company ON survey_responses(company_id);
CREATE INDEX idx_survey_responses_agent ON survey_responses(agent_id);
CREATE INDEX idx_orders_company ON orders(company_id);
CREATE INDEX idx_order_lines_order ON order_lines(order_id);
CREATE INDEX idx_order_lines_brand ON order_lines(brand);
CREATE INDEX idx_assets_company ON assets(company_id);
CREATE INDEX idx_media_visit ON media(visit_id);