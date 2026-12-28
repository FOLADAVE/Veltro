import { createClient } from './supabase'
import type { Client, Project, Invoice, InvoiceLineItem, InvoicePayment, Profile } from './supabase'

export function toDateString(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

// ==================== PROFILE ====================

export async function getProfile(userId: string): Promise<Profile | null> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single()
  if (error) return null
  return data
}

export async function updateProfile(userId: string, updates: Partial<Profile>) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select()
    .single()
  return { data, error }
}

// ==================== CLIENTS ====================

export async function getClients(userId: string): Promise<Client[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) return []
  return data
}

export async function createClient_(userId: string, client: Omit<Client, 'id' | 'user_id' | 'created_at'>) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('clients')
    .insert({ ...client, user_id: userId })
    .select()
    .single()
  return { data, error }
}

export async function updateClient(clientId: string, updates: Partial<Client>) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('clients')
    .update(updates)
    .eq('id', clientId)
    .select()
    .single()
  return { data, error }
}

export async function deleteClient(clientId: string) {
  const supabase = createClient()
  const { error } = await supabase
    .from('clients')
    .delete()
    .eq('id', clientId)
  return { error }
}

// ==================== PROJECTS ====================

export async function getProjects(userId: string): Promise<Project[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) return []
  return data
}

export async function createProject(userId: string, project: Omit<Project, 'id' | 'user_id' | 'created_at'>) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('projects')
    .insert({ ...project, user_id: userId })
    .select()
    .single()
  return { data, error }
}

export async function updateProject(projectId: string, updates: Partial<Project>) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('projects')
    .update(updates)
    .eq('id', projectId)
    .select()
    .single()
  return { data, error }
}

export async function deleteProject(projectId: string) {
  const supabase = createClient()
  const { error } = await supabase
    .from('projects')
    .delete()
    .eq('id', projectId)
  return { error }
}

// ==================== INVOICES ====================

export async function getInvoices(userId: string): Promise<Invoice[]> {
  const supabase = createClient()
  const today = new Date().toISOString().slice(0, 10)

  // A "sent" invoice becomes overdue as soon as its due date has passed.
  // RLS keeps this scoped to the signed-in user.
  await supabase
    .from('invoices')
    .update({ status: 'overdue' })
    .eq('user_id', userId)
    .eq('status', 'sent')
    .lt('due_date', today)

  const { data, error } = await supabase
    .from('invoices')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) return []
  return data
}

export async function createInvoice(
  userId: string,
  invoice: Omit<Invoice, 'id' | 'user_id' | 'created_at' | 'invoice_number' | 'paid_at'>
) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('invoices')
    .insert({ ...invoice, user_id: userId })
    .select()
    .single()
  return { data, error }
}

export async function updateInvoice(invoiceId: string, updates: Partial<Invoice>) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('invoices')
    .update(updates)
    .eq('id', invoiceId)
    .select()
    .single()
  return { data, error }
}

export async function deleteInvoice(invoiceId: string) {
  const supabase = createClient()
  const { error } = await supabase
    .from('invoices')
    .delete()
    .eq('id', invoiceId)
  return { error }
}

// ==================== INVOICE LINE ITEMS ====================

export type LineItemInput = {
  description: string;
  quantity: number;
  unit_price: number;
};

export async function getInvoiceLineItems(userId: string): Promise<InvoiceLineItem[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('invoice_line_items')
    .select('*')
    .eq('user_id', userId)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true })
  if (error) return []
  return data
}

export async function saveInvoiceLineItems(invoiceId: string, items: LineItemInput[]) {
  const supabase = createClient()
  const { error } = await supabase.rpc('save_invoice_line_items', {
    p_invoice_id: invoiceId,
    p_items: items.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      unit_price: item.unit_price,
    })),
  })
  return { error }
}

// ==================== INVOICE PAYMENTS ====================

export async function getInvoicePayments(userId: string): Promise<InvoicePayment[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('invoice_payments')
    .select('*')
    .eq('user_id', userId)
    .order('paid_on', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) return []
  return data
}

export async function createInvoicePayment(
  userId: string,
  payment: Omit<InvoicePayment, 'id' | 'user_id' | 'created_at'>
) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('invoice_payments')
    .insert({ ...payment, user_id: userId })
    .select()
    .single()
  return { data, error }
}

export async function deleteInvoicePayment(paymentId: string) {
  const supabase = createClient()
  const { error } = await supabase
    .from('invoice_payments')
    .delete()
    .eq('id', paymentId)
  return { error }
}

// ==================== DASHBOARD STATS ====================

export async function getDashboardStats(userId: string) {
  const supabase = createClient()

  const now = new Date()
  const firstOfMonth = toDateString(new Date(now.getFullYear(), now.getMonth(), 1))
  const today = toDateString(now)

  const [clientsRes, projectsRes, invoicesRes, paymentsRes] = await Promise.all([
    supabase.from('clients').select('id', { count: 'exact' }).eq('user_id', userId).eq('status', 'active'),
    supabase.from('projects').select('id', { count: 'exact' }).eq('user_id', userId).eq('status', 'in_progress'),
    supabase.from('invoices').select('id, amount, status').eq('user_id', userId).in('status', ['sent', 'overdue', 'paid']),
    supabase.from('invoice_payments').select('invoice_id, amount, paid_on').eq('user_id', userId),
  ])

  const paidByInvoice: Record<string, number> = {}
  let monthlyRevenue = 0

  for (const payment of paymentsRes.data ?? []) {
    paidByInvoice[payment.invoice_id] = (paidByInvoice[payment.invoice_id] ?? 0) + payment.amount
    if (payment.paid_on >= firstOfMonth && payment.paid_on <= today) {
      monthlyRevenue += payment.amount
    }
  }

  // Pending invoices are those with a balance still owed (including partial payments).
  const pendingInvoices = (invoicesRes.data ?? []).filter(
    (inv) => inv.status !== 'paid' && inv.amount - (paidByInvoice[inv.id] ?? 0) > 0
  ).length

  return {
    activeClients: clientsRes.count ?? 0,
    projectsInProgress: projectsRes.count ?? 0,
    pendingInvoices,
    monthlyRevenue,
  }
}