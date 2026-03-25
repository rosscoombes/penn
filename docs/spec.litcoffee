# Penn Field Intelligence Platform — Technical Specification

## Overview

A tablet-first web application for field sales teams to conduct store visits, complete surveys, audit planogram compliance, and report on retail intelligence. Built as a standalone platform (Next.js + Supabase) replacing the current Retool-based system.

This spec is designed to be handed to a developer (or AI) who can iterate on it until a working prototype is complete. Every feature has explicit acceptance criteria.

---

## Tech Stack

| Layer | Choice | Rationale |
|-------|--------|-----------|
| Frontend | Next.js 14+ (App Router) | SSR, PWA support, React ecosystem |
| UI | Tailwind CSS + shadcn/ui | Tablet-optimised, responsive, fast iteration |
| Backend | Supabase (Postgres + Auth + Storage + Realtime) | Managed Postgres, built-in auth, file storage, row-level security |
| Hosting | Vercel | Zero-config Next.js deployment |
| AI (Phase 2) | OpenAI Vision API / Google Cloud Vision | Shelf image analysis — NOT in MVP |

**Target devices:** iPads and Android tablets (landscape + portrait). Desktop secondary. Mobile phone not required but should degrade gracefully.

---

## User Roles

| Role | Description | Permissions |
|------|-------------|-------------|
| `super_admin` | Platform owner (Penn) | Everything. Manage brand orgs, all users, all data |
| `brand_admin` | Brand-level admin (e.g. FUMI admin) | Manage their brand's stores, reps, surveys, planograms, reports |
| `manager` | Regional/team manager | View their team's reps, visits, reports. Cannot edit surveys/planograms |
| `agent` | Field rep / merchandiser | Conduct visits, complete surveys, submit data. Sees only their territory |

### Auth
- Supabase Auth (email/password)
- Role stored in `profiles.role`
- Brand org association stored in `profiles.brand_org_id`
- Row-level security (RLS) on all tables, scoped by role + brand org

---

## Data Model

### Core Tables

```sql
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
  customer_number TEXT,                  -- P2R customer number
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
```

---

## MVP Feature Spec

### Phase 1 — Core Platform (Build This First)

Everything below must work before moving to Phase 2.

---

#### 1. Authentication & Authorisation

**What:** Email/password login via Supabase Auth. Role-based access control.

**Acceptance Criteria:**
- [ ] Users can log in with email/password
- [ ] On first login, user sees role-appropriate dashboard
- [ ] `super_admin` sees all brand orgs and can switch between them
- [ ] `brand_admin` sees only their brand org's data
- [ ] `manager` sees their team's data (agents where `manager_id = self`)
- [ ] `agent` sees only their assigned stores and their own visits
- [ ] RLS policies enforce data isolation at the database level
- [ ] Logged-out users are redirected to login page

---

#### 2. Admin — Brand & Store Management

**What:** Admin interface for managing brand orgs, stores, users, and territories.

**Acceptance Criteria:**
- [ ] `super_admin` can create/edit brand orgs (name, prefix, logo, filter settings)
- [ ] `brand_admin` can view/edit stores assigned to their brand (via `territories` array matching their prefix)
- [ ] Store list shows: name, postcode, store_group, fascia, territory, RAG rating, last visit date
- [ ] Store list supports search (by name, postcode) and filters (by store_group, fascia, RAG rating)
- [ ] Store detail page shows: contact info, address, territory assignments, visit history, order history, assets
- [ ] `super_admin` / `brand_admin` can create/edit/deactivate users within their brand org
- [ ] Agent assignment: agents can be assigned to territories, territories map to stores

---

#### 3. Admin — Survey Builder

**What:** Create and manage surveys with ordered questions of different types.

**Acceptance Criteria:**
- [ ] Admin can create a new survey (name, description, brand_org, style, tags)
- [ ] Admin can add questions to a survey and reorder them (drag-and-drop)
- [ ] Supported question types: radio, single, multi, text, number, date, file, planogram
- [ ] For radio/single/multi: admin defines the options list
- [ ] For planogram: admin selects an existing planogram to link
- [ ] Questions can be grouped into sections
- [ ] Surveys can be activated/deactivated/archived
- [ ] Survey styles work correctly:
  - `instance-monthly`: creates a new response per company per calendar month
  - `once`: only one response ever per company
  - `editable`: single response that can be updated on subsequent visits

---

#### 4. Admin — Planogram Management

**What:** Create and manage planograms (structured shelf layouts with products).

**Acceptance Criteria:**
- [ ] Admin can create a new planogram (name, brand_org)
- [ ] Admin can add products to shelves — search by SKU or name from the products table
- [ ] Planogram editor shows a visual grid: rows = shelves, each shelf shows product images
- [ ] Products can be reordered within a shelf (drag-and-drop)
- [ ] Shelves can be added/removed/reordered
- [ ] Planogram data stored as JSONB: `{ rows: N, columns: 1, containers: [[{sku, name, image_url, pack_size}, ...], ...] }`
- [ ] When a planogram is linked to a question, the question's `options` JSONB is kept in sync

---

#### 5. Agent — Store List & Visit Workflow

**What:** The core field rep experience. This is the most important feature.

**Acceptance Criteria:**

**Store List:**
- [ ] Agent sees a list of stores in their territory
- [ ] Stores show: name, postcode, last visit date, RAG rating, pending surveys
- [ ] Stores can be searched and filtered
- [ ] Stores with overdue/pending surveys are highlighted

**Visit Check-In:**
- [ ] Agent taps a store to start a visit
- [ ] App requests geolocation permission
- [ ] If agent is within 200m of the store's address coordinates: auto-verify ✅
- [ ] If agent is outside 200m: show warning but allow check-in anyway (with `geo_verified = false`)
- [ ] Check-in creates a `visits` record with timestamp, coordinates, agent, company
- [ ] Check-in also creates an `activities` record (action: "Check-In")

**Survey Completion:**
- [ ] After check-in, agent sees list of available surveys for this store
- [ ] Agent taps a survey to begin
- [ ] Questions displayed one section at a time (or one per screen on tablet)
- [ ] Question types render correctly:
  - `radio`: Two buttons (e.g. Yes/No)
  - `single`: Dropdown or button group
  - `multi`: Checkbox group
  - `text`: Text area
  - `number`: Number input
  - `date`: Date picker
  - `file`: Camera capture button + gallery. Photos uploaded to Supabase Storage
  - `planogram`: Interactive grid. For each product on each shelf, agent taps to toggle "visible" (enabled: true/false). Products show thumbnail image + name
- [ ] `show_last_response`: if true, pre-fill answers from the most recent response for this company
- [ ] Answers auto-save as the agent progresses (no lost data on crash/navigation)
- [ ] Agent can navigate back to previous questions

**Visit Submission:**
- [ ] Agent reviews a summary of all answers before submitting
- [ ] Submit button finalises the visit (`visits.status = 'submitted'`, `survey_responses.status = 'submitted'`)
- [ ] After submission, agent returns to store list
- [ ] Submitted visits cannot be edited by agents (only admins)

---

#### 6. Activity Logging

**What:** Track all rep interactions with stores beyond just survey visits.

**Acceptance Criteria:**
- [ ] Agent can log activities from the store detail page
- [ ] Activity types: Check-In, Call, Email, SMS, Note
- [ ] Each activity records: action, outcome (from predefined list), free-text note, timestamp
- [ ] Outcomes: "Spoke to DM", "Spoke To Staff Member", "Didn't speak to DM", "Appointment Booked", "Rescheduled", "N/A"
- [ ] Activities show in the store's history timeline
- [ ] Activities show in the agent's activity feed

---

#### 7. Reporting Dashboard

**What:** Admin/manager view of visit data, compliance, and performance.

**Acceptance Criteria:**
- [ ] **Visit Summary**: Total visits this week/month, visits by rep, visits by store group
- [ ] **Survey Compliance**: For each survey, show % of assigned stores that have been visited this month
- [ ] **Planogram Compliance**: For planogram surveys, show compliance score per store (% of expected SKUs marked visible)
- [ ] **RAG Overview**: Store count by RAG rating (Red/Amber/Green), with drill-down to store list
- [ ] **Rep Performance**: Visits per rep, stores visited, surveys completed
- [ ] **Date range filter**: All reports support date range selection
- [ ] **Brand org filter**: `super_admin` can filter by brand org; `brand_admin` sees only their brand
- [ ] **Export**: CSV export for any table/report view

---

#### 8. Navigation & Layout

**What:** Tablet-optimised layout with persistent navigation.

**Acceptance Criteria:**
- [ ] Sidebar navigation (collapsible on smaller screens)
- [ ] Navigation items vary by role:
  - `agent`: Stores, My Visits, Activity Log
  - `manager`: Team Overview, Stores, Reports
  - `brand_admin`: Dashboard, Stores, Users, Surveys, Planograms, Products, Reports
  - `super_admin`: Everything above + Brand Orgs
- [ ] Top bar shows: current user, current brand org (if applicable), logout
- [ ] Tablet landscape: sidebar visible, content fills remaining width
- [ ] Tablet portrait: sidebar collapses to icons, expands on tap
- [ ] Touch targets minimum 44px
- [ ] No tiny text — minimum 14px body, 16px for form fields

---

### Phase 2 — AI & Advanced Features (After Phase 1 is solid)

These are **not** part of the initial build. Spec them now for planning but do not implement until Phase 1 is complete and tested.

#### 2a. AI Shelf Image Analysis

**Concept:** When an agent uploads a shelf photo during a survey, AI analyses the image and suggests which products are visible.

**Approach:**
- Send shelf image to OpenAI Vision API (or Google Cloud Vision)
- Prompt includes: the planogram's expected product list with images/names
- AI returns: list of detected SKUs with confidence scores
- App pre-fills the planogram toggle grid based on AI detections
- Agent reviews and corrects before submission

**Why Phase 2:** AI shelf recognition is genuinely hard. Product packaging looks similar, lighting varies, shelves are cluttered. The manual planogram survey (Phase 1) gives us ground-truth training data. We can compare AI predictions against human submissions to measure accuracy before relying on it.

**Data needed:** `shelf_analyses` table storing AI results alongside human corrections for future training.

#### 2b. Competitor Detection

**Concept:** Identify non-brand products visible on shelf.

**Approach:** Same AI vision call, but asking for "products not in the expected planogram." Returns brand-level identification where confident, "unknown competitor" otherwise.

**Why Phase 2:** Requires a comprehensive competitor product database. Start with brand-level detection, refine to SKU-level over time.

#### 2c. Voice Notes

**Concept:** Agent records a voice note during a visit. Transcribed to text automatically.

**Approach:** Browser MediaRecorder API → upload audio to Supabase Storage → send to Whisper API → store transcript in `media.transcript`.

**Why Phase 2:** Nice-to-have, not core workflow.

#### 2d. Barcode Scanning

**Concept:** Agent scans a product barcode to quickly identify/confirm SKUs.

**Approach:** Use a browser-based barcode scanner library (e.g. `html5-qrcode`). Match scanned barcode to products table (needs barcode/EAN column added to `products`).

**Why Phase 2:** Useful fallback for AI, but manual planogram toggle works well enough for Phase 1.

---

## Data Migration Notes

The current system (Retool + PostgreSQL) has real production data that will need migrating. Key mappings:

| Current | New | Notes |
|---------|-----|-------|
| `v4_brand_orgs` | `brand_orgs` | Direct mapping. IDs will change (int → UUID) |
| `v4_users` | `profiles` + Supabase Auth | Need to create auth accounts + profile records |
| `v4_companies` | `companies` + `addresses` | Addresses split into separate table |
| `v4_products` | `products` | Direct mapping |
| `v4_planograms` | `planograms` | JSONB structure identical |
| `v4_surveys` | `surveys` | Direct mapping |
| `v4_questions` | `questions` | Direct mapping |
| `v4_survey_questions` | `survey_questions` | Direct mapping |
| `v4_activity` | `activities` | Add `visit_id` link |
| `v4_survey_responses` | `survey_responses` | Add `visit_id` link |
| `v4_survey_response_answers` | `survey_response_answers` | Direct mapping |
| `v4_orders` + `v4_order_lines` | `orders` + `order_lines` | Direct mapping |
| `v4_assets` | `assets` | Direct mapping |
| `v4_rag_system` | `rag_scores` | Direct mapping |

**Important:** Migration is NOT part of the prototype build. Focus on the new app working with seed data first. Migration will be a separate script once the schema is finalised.

---

## Seed Data for Prototype

To build and test the prototype, Claude should create seed data:

1. **2 brand orgs**: "FUMi" (prefix: FUM-) and "IVG" (prefix: IVG-)
2. **4 users**: 1 super_admin, 1 brand_admin (FUMi), 1 manager (FUMi), 1 agent (FUMi)
3. **10 stores**: Mix of fascias and store groups, with addresses and coordinates (use real UK postcodes)
4. **20 products**: 10 FUMi, 10 IVG — with realistic names, SKUs, and Shopify image URLs from the existing data
5. **2 planograms**: 1 small (3 shelves, 15 products) and 1 medium (5 shelves, 30 products)
6. **2 surveys**: Each with 5-8 mixed question types including 1 planogram question
7. **5 sample visits**: With completed survey responses showing different answer types
8. **RAG scores**: For all 10 stores

---

## Non-Functional Requirements

- **Offline resilience**: Answers should be locally cached (localStorage/IndexedDB). If connection drops mid-survey, data is not lost. Sync when connection returns. (Full offline mode is Phase 2)
- **Performance**: Page loads under 2 seconds on 4G. Planogram grid must be smooth even with 100+ products
- **Image uploads**: Compress photos client-side before upload (max 1MB). Use Supabase Storage with signed URLs
- **Security**: All data access through Supabase RLS. No client-side filtering as the only security layer
- **Accessibility**: Minimum contrast ratios. Keyboard navigable. Screen reader labels on form elements

---

## What This Spec Deliberately Excludes

These items from the original brief are **out of scope** for the prototype:

1. **Native mobile app / PWA wrapper** — Build as a web app first. PWA manifest can be added later for home screen install
2. **AI image analysis** — Phase 2 (see above)
3. **Competitor detection** — Phase 2
4. **Voice notes / speech-to-text** — Phase 2
5. **Barcode scanning** — Phase 2
6. **Data migration from current system** — Separate task
7. **Shopify/order webhook integration** — Separate task
8. **Automated RAG score calculation** — Manual/imported for now
9. **Email notifications** — Not needed for prototype
10. **Client viewer role** — Can be added later as a read-only `brand_admin`

---

## Success Criteria

The prototype is "done" when:

1. ✅ All 4 user roles can log in and see role-appropriate views
2. ✅ Admin can create a brand org, add stores, create a survey with all question types, create a planogram
3. ✅ Agent can see their stores, check into a store, complete a survey (including planogram), upload a photo, and submit a visit
4. ✅ Planogram survey shows the interactive product grid with images, agent can toggle products, and the response is correctly saved
5. ✅ Manager/admin can view visit reports, see planogram compliance scores, filter by date/brand/rep
6. ✅ CSV export works for store list and visit report
7. ✅ UI is tablet-optimised (tested at 1024x768 and 1366x1024)
8. ✅ Data is properly isolated by brand org (RLS enforced)
9. ✅ Auto-save works — closing the browser mid-survey does not lose answers
