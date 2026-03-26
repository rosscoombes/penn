export interface BrandOrg {
  id: string
  name: string
  prefix: string
  logo_url?: string
  filter_brand?: string
  filter_tag?: string
  filter_types?: string[]
  zones?: boolean
  created_at: string
}

export interface Profile {
  id: string
  email: string
  first_name: string
  last_name: string
  full_name: string
  role: 'super_admin' | 'brand_admin' | 'manager' | 'agent'
  brand_org_id?: string
  territory?: string
  region?: string
  manager_id?: string
  phone?: string
  status: 'active' | 'inactive'
  created_at: string
}

// DB table is "companies" but we use "Store" in the app layer
export interface Store {
  id: string
  name: string
  customer_number?: string
  contact_first_name?: string
  contact_last_name?: string
  email?: string
  phone?: string
  note?: string
  status: 'active' | 'inactive' | 'closed'
  fascia?: string
  store_group?: string
  classification?: string
  store_front?: string
  operator_type?: string
  tier?: string
  grade_score?: string
  territories: string[]
  tags: string[]
  created_at: string
  updated_at: string
}

export interface Address {
  id: string
  store_id: string // DB column: company_id
  type: 'billing' | 'shipping' | 'registered'
  line1?: string
  line2?: string
  city?: string
  county?: string
  postcode?: string
  country: string
  latitude?: number
  longitude?: number
}

export interface Product {
  id: string
  sku: string
  name: string
  brand?: string
  type?: string
  tags?: string
  image_url?: string
  pack_size?: number
  price?: number
  cost_price?: number
  rrp?: number
  status: string
  created_at: string
}

export interface Planogram {
  id: string
  name: string
  brand_org_id?: string
  products: any // JSONB
  created_at: string
  updated_at: string
}

export interface Survey {
  id: string
  name: string
  description?: string
  brand_org_id?: string
  style: 'instance-monthly' | 'once' | 'editable'
  status: 'active' | 'inactive' | 'archived'
  show_last_response?: boolean
  tags: string[]
  created_at: string
}

export interface Question {
  id: string
  question: string
  description?: string
  style: 'radio' | 'single' | 'multi' | 'text' | 'number' | 'date' | 'file' | 'planogram'
  options?: any // JSONB
  section?: string
  status: 'active' | 'inactive'
  created_at: string
}

export interface SurveyQuestion {
  id: string
  survey_id: string
  question_id: string
  sequence: number
}

export interface Visit {
  id: string
  agent_id: string
  store_id: string // DB column: company_id
  status: 'in_progress' | 'submitted' | 'reviewed'
  checked_in_at?: string
  check_in_latitude?: number
  check_in_longitude?: number
  geo_verified?: boolean
  submitted_at?: string
  notes?: string
  created_at: string
  updated_at: string
}

export interface Activity {
  id: string
  agent_id: string
  store_id: string // DB column: company_id
  visit_id?: string
  action: string
  outcome?: string
  note?: string
  latitude?: number
  longitude?: number
  starts: string
  ends?: string
  created_at: string
}

export interface SurveyResponse {
  id: string
  survey_id: string
  store_id: string // DB column: company_id
  agent_id: string
  visit_id?: string
  status: 'in_progress' | 'submitted'
  created_at: string
  updated_at: string
}

export interface SurveyResponseAnswer {
  id: string
  response_id: string
  question_id: string
  answer: any // JSONB
  created_at: string
}

export interface Order {
  id: string
  store_id: string // DB column: company_id
  order_number: string
  payment_status?: string
  fulfillment_status?: string
  discount_codes?: string
  tags?: string
  created_at: string
  updated_at: string
}

export interface OrderLine {
  id: string
  order_id: string
  sku: string
  quantity: number
  price: number
  cost_price?: number
  brand?: string
  created_at: string
}

export interface Asset {
  id: string
  store_id: string // DB column: company_id
  agent_id?: string
  name: string
  sku?: string
  brand?: string
  description?: string
  quantity: number
  status: 'active' | 'purchased' | 'installed' | 'removed' | 'lost'
  image_url?: string
  order_number?: string
  purchase_date?: string
  install_date?: string
  created_at: string
}

export interface RagScore {
  id: string
  store_id: string // DB column: company_id
  paid_spend_total: number
  first_paid_order_date?: string
  active_months: number
  spend_per_active_month: number
  rag_rating?: 'RED' | 'AMBER' | 'GREEN'
  potential_status?: string
  updated_at: string
}

export interface Media {
  id: string
  visit_id?: string
  survey_response_id?: string
  uploaded_by: string
  store_id?: string // DB column: company_id
  type: 'photo' | 'voice_note' | 'document'
  storage_path: string
  original_filename?: string
  mime_type?: string
  caption?: string
  transcript?: string
  created_at: string
}

// Chat types for AI assistant
export interface ChatConversation {
  id: string
  agent_id: string
  title?: string
  created_at: string
  updated_at: string
}

export interface ChatMessage {
  id: string
  conversation_id: string
  role: 'user' | 'assistant' | 'tool_use' | 'tool_result'
  content: string
  tool_name?: string
  tool_input?: any
  tool_result?: any
  created_at: string
}