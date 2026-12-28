import { createBrowserClient } from '@supabase/ssr'

export type Profile = {
  id: string
  email: string
  full_name: string
  business_name: string | null
  avatar_url: string | null
  logo_data_url: string | null
  bank_name: string | null
  bank_account_number: string | null
  bank_account_name: string | null
  plan: 'free' | 'pro'
  plan_expires_at: string | null
  created_at: string
}

export type Client = {
  id: string
  user_id: string
  name: string
  email: string | null
  phone: string | null
  company: string | null
  status: 'active' | 'inactive'
  created_at: string
}

export type Project = {
  id: string
  user_id: string
  client_id: string | null
  title: string
  description: string | null
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled'
  budget: number
  deadline: string | null
  created_at: string
}

export type Invoice = {
  id: string
  user_id: string
  client_id: string | null
  project_id: string | null
  amount: number
  status: 'draft' | 'sent' | 'paid' | 'overdue'
  due_date: string | null
  invoice_number: string | null
  paid_at: string | null
  created_at: string
}

export type InvoiceLineItem = {
  id: string
  user_id: string
  invoice_id: string
  description: string
  quantity: number
  unit_price: number
  position: number
  created_at: string
}

export type InvoicePayment = {
  id: string
  user_id: string
  invoice_id: string
  amount: number
  paid_on: string
  method: 'transfer' | 'cash' | 'paystack' | 'other'
  note: string | null
  created_at: string
}

export type Database = {
  profiles: Profile
  clients: Client
  projects: Project
  invoices: Invoice
  invoice_line_items: InvoiceLineItem
  invoice_payments: InvoicePayment
}

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}