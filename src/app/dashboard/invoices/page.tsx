"use client";

import { useEffect, useState } from "react";
import { createClient } from "../../../lib/supabase";
import {
  getInvoices,
  createInvoice,
  updateInvoice,
  deleteInvoice,
  getClients,
  getProjects,
  getInvoicePayments,
  createInvoicePayment,
  deleteInvoicePayment,
  toDateString,
} from "../../../lib/db";
import type { Invoice, InvoicePayment, Client, Project } from "../../../lib/supabase";
import { TableSkeleton, StatCardsSkeleton } from "../../../components/Skeletons";
import { Plus, Pencil, Trash2, X, Search, FileText, Banknote, History } from "lucide-react";

const statusColors: Record<string, string> = {
  draft: "bg-slate-700 text-slate-400",
  sent: "bg-blue-500/20 text-blue-400",
  paid: "bg-green-500/20 text-green-400",
  partial: "bg-amber-500/20 text-amber-400",
  overdue: "bg-red-500/20 text-red-400",
};

const paymentMethods: InvoicePayment["method"][] = ["transfer", "cash", "paystack", "other"];

function sumPayments(payments: InvoicePayment[], invoiceId: string) {
  return payments
    .filter((p) => p.invoice_id === invoiceId)
    .reduce((sum, p) => sum + p.amount, 0);
}

function displayStatus(invoice: Invoice, paid: number) {
  if (paid >= invoice.amount) return "paid";
  if (paid > 0) return invoice.status === "overdue" ? "overdue" : "partial";
  return invoice.status;
}

type PaymentForm = {
  amount: string;
  paid_on: string;
  method: InvoicePayment["method"];
  note: string;
};

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<InvoicePayment[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState("");
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({
    client_id: "",
    project_id: "",
    amount: "",
    status: "draft" as Invoice["status"],
    due_date: "",
  });

  const [paymentInvoice, setPaymentInvoice] = useState<Invoice | null>(null);
  const [paymentForm, setPaymentForm] = useState<PaymentForm>({
    amount: "",
    paid_on: toDateString(new Date()),
    method: "transfer",
    note: "",
  });
  const [paymentError, setPaymentError] = useState("");
  const [savingPayment, setSavingPayment] = useState(false);

  const [historyInvoice, setHistoryInvoice] = useState<Invoice | null>(null);

  async function refreshInvoicesAndPayments(uid: string) {
    const [invData, payData] = await Promise.all([getInvoices(uid), getInvoicePayments(uid)]);
    setInvoices(invData);
    setPayments(payData);
  }

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);
      const [invoicesData, paymentsData, clientsData, projectsData] = await Promise.all([
        getInvoices(user.id),
        getInvoicePayments(user.id),
        getClients(user.id),
        getProjects(user.id),
      ]);
      setInvoices(invoicesData);
      setPayments(paymentsData);
      setClients(clientsData);
      setProjects(projectsData);
      setLoading(false);
    }
    load();
  }, []);

  function openAddModal() {
    setEditingInvoice(null);
    setForm({ client_id: "", project_id: "", amount: "", status: "draft", due_date: "" });
    setFormError("");
    setShowModal(true);
  }

  function openEditModal(invoice: Invoice) {
    setEditingInvoice(invoice);
    setForm({
      client_id: invoice.client_id || "",
      project_id: invoice.project_id || "",
      amount: invoice.amount.toString(),
      status: invoice.status,
      due_date: invoice.due_date || "",
    });
    setFormError("");
    setShowModal(true);
  }

  async function handleSave() {
    if (!form.amount || parseFloat(form.amount) <= 0) return;
    const amount = parseFloat(form.amount);
    const existingPaid = editingInvoice ? sumPayments(payments, editingInvoice.id) : 0;

    if (amount < existingPaid - 0.01) {
      setFormError(`Amount cannot be less than ₦${existingPaid.toLocaleString()} already recorded in payments.`);
      return;
    }

    setSaving(true);
    setFormError("");
    const payload = {
      client_id: form.client_id || null,
      project_id: form.project_id || null,
      amount,
      status: form.status,
      due_date: form.due_date || null,
    };
    const { data, error } = editingInvoice
      ? await updateInvoice(editingInvoice.id, payload)
      : await createInvoice(userId, payload);

    if (error || !data) {
      setFormError("Could not save this invoice. Please try again.");
      setSaving(false);
      return;
    }

    // If the user chose "Paid" directly, record the remaining balance as a
    // payment so revenue and the chart stay accurate.
    if (form.status === "paid") {
      const remaining = amount - existingPaid;
      if (remaining > 0) {
        const { error: paymentError_ } = await createInvoicePayment(userId, {
          invoice_id: data.id,
          amount: remaining,
          paid_on: toDateString(new Date()),
          method: "transfer",
          note: null,
        });
        if (paymentError_) {
          setFormError("Invoice saved, but the payment could not be recorded. Use 'Record payment' to add it.");
          setSaving(false);
          await refreshInvoicesAndPayments(userId);
          return;
        }
      }
    }

    setSaving(false);
    setShowModal(false);
    await refreshInvoicesAndPayments(userId);
  }

  async function handleDelete(invoiceId: string) {
    if (!confirm("Delete this invoice and all its recorded payments? This cannot be undone.")) return;
    await deleteInvoice(invoiceId);
    setInvoices((prev) => prev.filter((i) => i.id !== invoiceId));
    setPayments((prev) => prev.filter((p) => p.invoice_id !== invoiceId));
  }

  function openPaymentModal(invoice: Invoice) {
    const balance = Math.max(0, invoice.amount - sumPayments(payments, invoice.id));
    setPaymentInvoice(invoice);
    setPaymentForm({
      amount: String(balance),
      paid_on: toDateString(new Date()),
      method: "transfer",
      note: "",
    });
    setPaymentError("");
  }

  async function handleRecordPayment() {
    if (!paymentInvoice) return;
    const balance = Math.max(0, paymentInvoice.amount - sumPayments(payments, paymentInvoice.id));
    const amount = parseFloat(paymentForm.amount);

    if (!paymentForm.amount || isNaN(amount) || amount <= 0) {
      setPaymentError("Enter an amount greater than ₦0.");
      return;
    }
    if (amount > balance + 0.01) {
      setPaymentError(`You can record at most ₦${balance.toLocaleString()} (the remaining balance).`);
      return;
    }
    if (!paymentForm.paid_on) {
      setPaymentError("Choose the date the payment was received.");
      return;
    }

    setSavingPayment(true);
    setPaymentError("");
    const { error } = await createInvoicePayment(userId, {
      invoice_id: paymentInvoice.id,
      amount,
      paid_on: paymentForm.paid_on,
      method: paymentForm.method,
      note: paymentForm.note.trim() || null,
    });

    setSavingPayment(false);
    if (error) {
      setPaymentError("Could not record this payment. Please try again.");
      return;
    }

    setPaymentInvoice(null);
    await refreshInvoicesAndPayments(userId);
  }

  async function handleDeletePayment(paymentId: string) {
    if (!confirm("Delete this payment record? The invoice balance will increase again.")) return;
    await deleteInvoicePayment(paymentId);
    await refreshInvoicesAndPayments(userId);
  }

  function getClientName(clientId: string | null) {
    if (!clientId) return "—";
    return clients.find((c) => c.id === clientId)?.name || "—";
  }

  function getProjectTitle(projectId: string | null) {
    if (!projectId) return "—";
    return projects.find((p) => p.id === projectId)?.title || "—";
  }

  const filtered = invoices.filter((i) => {
    const paid = sumPayments(payments, i.id);
    const status = displayStatus(i, paid);
    const label = status === "partial" ? "partially paid" : status;
    return (
      getClientName(i.client_id).toLowerCase().includes(search.toLowerCase()) ||
      label.includes(search.toLowerCase()) ||
      (i.invoice_number ?? "").toLowerCase().includes(search.toLowerCase())
    );
  });

  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
  const totalPending = invoices
    .filter((i) => i.status === "sent")
    .reduce((sum, i) => sum + Math.max(0, i.amount - sumPayments(payments, i.id)), 0);
  const totalOverdue = invoices
    .filter((i) => i.status === "overdue")
    .reduce((sum, i) => sum + Math.max(0, i.amount - sumPayments(payments, i.id)), 0);

  function renderPaymentHistoryButton(invoice: Invoice) {
    const count = payments.filter((p) => p.invoice_id === invoice.id).length;
    if (count === 0) return null;
    return (
      <button
        onClick={() => setHistoryInvoice(invoice)}
        className="inline-flex items-center gap-1 text-slate-500 hover:text-indigo-400 text-xs transition-colors"
      >
        <History size={12} />
        {count} payment{count > 1 ? "s" : ""}
      </button>
    );
  }

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold text-white">Invoices</h2>
          <p className="text-slate-400 text-sm mt-1">Create invoices and record full or part payments.</p>
        </div>
        <button onClick={openAddModal}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition-colors">
          <Plus size={16} /> New Invoice
        </button>
      </div>

      {/* Stats */}
      {loading ? (
        <StatCardsSkeleton count={4} columns="md:grid-cols-4" />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Total Invoices", value: invoices.length.toString() },
            { label: "Total Paid", value: `₦${totalPaid.toLocaleString()}`, color: "text-green-400" },
            { label: "Pending", value: `₦${totalPending.toLocaleString()}`, color: "text-blue-400" },
            { label: "Overdue", value: `₦${totalOverdue.toLocaleString()}`, color: "text-red-400" },
          ].map((s) => (
            <div key={s.label} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <p className="text-slate-400 text-sm mb-1">{s.label}</p>
              <p className={`text-2xl font-bold ${s.color || "text-white"}`}>{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Search */}
      <div className="relative mb-4">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input type="text" placeholder="Search invoices..."
          value={search} onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-slate-900 border border-slate-800 text-white rounded-xl pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
        />
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-800">
              <th className="text-left text-xs text-slate-400 font-medium px-6 py-3">Invoice</th>
              <th className="text-left text-xs text-slate-400 font-medium px-6 py-3 hidden md:table-cell">Client</th>
              <th className="text-left text-xs text-slate-400 font-medium px-6 py-3 hidden md:table-cell">Project</th>
              <th className="text-left text-xs text-slate-400 font-medium px-6 py-3">Amount</th>
              <th className="text-left text-xs text-slate-400 font-medium px-6 py-3">Status</th>
              <th className="text-left text-xs text-slate-400 font-medium px-6 py-3 hidden md:table-cell">Due Date</th>
              <th className="text-left text-xs text-slate-400 font-medium px-6 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <TableSkeleton rows={5} columns={7} hiddenColumns={[1, 2, 5]} />
            ) : filtered.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-12">
                <div className="flex flex-col items-center">
                  <div className="w-12 h-12 rounded-xl bg-slate-800 flex items-center justify-center mb-3">
                    <FileText size={22} className="text-slate-500" />
                  </div>
                  <p className="text-slate-400 text-sm font-medium">
                    {search ? "No invoices match your search" : "No invoices yet"}
                  </p>
                  <p className="text-slate-600 text-xs mt-1">
                    {search
                      ? "Try a different number, client or status."
                      : "Create your first invoice and start getting paid."}
                  </p>
                  {!search && (
                    <button
                      onClick={openAddModal}
                      className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium px-4 py-2 rounded-lg transition-colors mt-4"
                    >
                      <Plus size={14} />
                      Create your first invoice
                    </button>
                  )}
                </div>
              </td></tr>
            ) : (
              filtered.map((invoice) => {
                const paid = sumPayments(payments, invoice.id);
                const balance = Math.max(0, invoice.amount - paid);
                const isPartial = paid > 0 && balance > 0;
                const percent = Math.min(100, Math.round((paid / invoice.amount) * 100));
                const status = displayStatus(invoice, paid);

                return (
                  <tr key={invoice.id} className="border-b border-slate-800 last:border-0 hover:bg-slate-800/50 transition-colors">
                    <td className="px-6 py-4">
                      <p className="text-white text-sm font-medium">
                        {invoice.invoice_number ?? "—"}
                      </p>
                      <p className="text-slate-500 text-xs">
                        {new Date(invoice.created_at).toLocaleDateString()}
                      </p>
                    </td>
                    <td className="px-6 py-4 text-slate-400 text-sm hidden md:table-cell">
                      {getClientName(invoice.client_id)}
                    </td>
                    <td className="px-6 py-4 text-slate-400 text-sm hidden md:table-cell">
                      {getProjectTitle(invoice.project_id)}
                    </td>
                    <td className="px-6 py-4 min-w-[190px]">
                      {isPartial ? (
                        <div>
                          <p className="text-white text-sm font-medium">
                            ₦{paid.toLocaleString()} <span className="text-slate-500 font-normal">of ₦{invoice.amount.toLocaleString()}</span>
                          </p>
                          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1.5">
                            <div className="h-full bg-amber-400 rounded-full" style={{ width: `${percent}%` }} />
                          </div>
                          <div className="flex items-center justify-between gap-3 mt-1">
                            <p className="text-amber-400 text-xs">{percent}% · ₦{balance.toLocaleString()} left</p>
                            {renderPaymentHistoryButton(invoice)}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <p className="text-white text-sm font-medium">₦{invoice.amount.toLocaleString()}</p>
                          {renderPaymentHistoryButton(invoice)}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`text-xs px-2.5 py-1 rounded-full font-medium capitalize ${statusColors[status]}`}>
                        {status === "partial" ? "Partially paid" : status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-400 text-sm hidden md:table-cell">
                      {invoice.due_date ? new Date(invoice.due_date).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1">
                        {balance > 0 && (
                          <button onClick={() => openPaymentModal(invoice)}
                            title="Record payment"
                            aria-label={`Record payment for ${invoice.invoice_number ?? "invoice"}`}
                            className="p-1.5 text-green-400 hover:text-green-300 hover:bg-green-500/10 rounded-lg transition-colors">
                            <Banknote size={15} />
                          </button>
                        )}
                        <button onClick={() => openEditModal(invoice)}
                          title="Edit invoice"
                          aria-label="Edit invoice"
                          className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors">
                          <Pencil size={14} />
                        </button>
                        <button onClick={() => handleDelete(invoice.id)}
                          title="Delete invoice"
                          aria-label="Delete invoice"
                          className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        </div>
      </div>

      {/* New / Edit Invoice Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-white font-semibold text-lg">
                {editingInvoice ? "Edit Invoice" : "New Invoice"}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">
                <X size={20} />
              </button>
            </div>
            <div className="flex flex-col gap-4">
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Client</label>
                <select value={form.client_id}
                  onChange={(e) => setForm((prev) => ({ ...prev, client_id: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500">
                  <option value="">Select client</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Project</label>
                <select value={form.project_id}
                  onChange={(e) => setForm((prev) => ({ ...prev, project_id: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500">
                  <option value="">Select project</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select>
              </div>
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Amount (₦) *</label>
                <input type="number" step="0.01" placeholder="150000"
                  value={form.amount}
                  onChange={(e) => setForm((prev) => ({ ...prev, amount: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Status</label>
                <select value={form.status}
                  onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value as Invoice["status"] }))}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500">
                  <option value="draft">Draft</option>
                  <option value="sent">Sent</option>
                  <option value="paid">Paid</option>
                  <option value="overdue">Overdue</option>
                </select>
                <p className="text-slate-500 text-xs mt-1">
                  Choosing Paid records the full balance as a payment. For part payments, use the green payment button on the invoice.
                </p>
              </div>
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Due Date</label>
                <input type="date" value={form.due_date}
                  onChange={(e) => setForm((prev) => ({ ...prev, due_date: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              {formError && (
                <p className="text-red-400 text-xs bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                  {formError}
                </p>
              )}
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowModal(false)}
                className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 py-2.5 rounded-xl text-sm transition-colors">
                Cancel
              </button>
              <button onClick={handleSave}
                disabled={saving || !form.amount || parseFloat(form.amount) <= 0}
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white py-2.5 rounded-xl text-sm font-medium transition-colors">
                {saving ? "Saving..." : editingInvoice ? "Save Changes" : "Create Invoice"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {paymentInvoice && (() => {
        const paid = sumPayments(payments, paymentInvoice.id);
        const balance = Math.max(0, paymentInvoice.amount - paid);
        return (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-white font-semibold text-lg">Record payment</h3>
                  <p className="text-slate-400 text-xs mt-1">
                    {paymentInvoice.invoice_number ?? "Invoice"} · ₦{balance.toLocaleString()} left
                  </p>
                </div>
                <button onClick={() => setPaymentInvoice(null)} className="text-slate-400 hover:text-white">
                  <X size={20} />
                </button>
              </div>

              <div className="flex flex-col gap-4">
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Amount received (₦) *</label>
                  <input type="number" step="0.01" min="0.01" max={balance}
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm((prev) => ({ ...prev, amount: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
                  />
                  <div className="flex gap-2 mt-2">
                    {[50, 60].map((pct) => (
                      <button key={pct} type="button"
                        onClick={() => setPaymentForm((prev) => ({
                          ...prev,
                          amount: String(Math.round(paymentInvoice.amount * (pct / 100) * 100) / 100),
                        }))}
                        className="text-xs px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors">
                        {pct}% deposit
                      </button>
                    ))}
                    <button type="button"
                      onClick={() => setPaymentForm((prev) => ({ ...prev, amount: String(balance) }))}
                      className="text-xs px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors">
                      Full balance
                    </button>
                  </div>
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Date received</label>
                  <input type="date" value={paymentForm.paid_on}
                    onChange={(e) => setPaymentForm((prev) => ({ ...prev, paid_on: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Method</label>
                  <select value={paymentForm.method}
                    onChange={(e) => setPaymentForm((prev) => ({ ...prev, method: e.target.value as InvoicePayment["method"] }))}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm capitalize focus:outline-none focus:border-indigo-500">
                    {paymentMethods.map((method) => (
                      <option key={method} value={method}>{method}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Note (optional)</label>
                  <input type="text" placeholder="e.g. 60% deposit via bank transfer"
                    value={paymentForm.note}
                    onChange={(e) => setPaymentForm((prev) => ({ ...prev, note: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                {paymentError && (
                  <p className="text-red-400 text-xs bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                    {paymentError}
                  </p>
                )}
              </div>

              <div className="flex gap-3 mt-6">
                <button onClick={() => setPaymentInvoice(null)}
                  className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 py-2.5 rounded-xl text-sm transition-colors">
                  Cancel
                </button>
                <button onClick={handleRecordPayment} disabled={savingPayment}
                  className="flex-1 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white py-2.5 rounded-xl text-sm font-medium transition-colors">
                  {savingPayment ? "Recording..." : "Record payment"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Payment History Modal */}
      {historyInvoice && (() => {
        const invoicePayments = payments
          .filter((p) => p.invoice_id === historyInvoice.id)
          .sort((a, b) => b.paid_on.localeCompare(a.paid_on));
        const paid = sumPayments(payments, historyInvoice.id);
        const balance = Math.max(0, historyInvoice.amount - paid);
        return (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-white font-semibold text-lg">Payment history</h3>
                  <p className="text-slate-400 text-xs mt-1">
                    {historyInvoice.invoice_number ?? "Invoice"} · ₦{paid.toLocaleString()} of ₦{historyInvoice.amount.toLocaleString()} paid
                  </p>
                </div>
                <button onClick={() => setHistoryInvoice(null)} className="text-slate-400 hover:text-white">
                  <X size={20} />
                </button>
              </div>

              {invoicePayments.length === 0 ? (
                <p className="text-slate-500 text-sm py-4">No payments recorded yet.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {invoicePayments.map((p) => (
                    <div key={p.id} className="flex items-start justify-between gap-3 bg-slate-800/60 border border-slate-800 rounded-xl p-3">
                      <div>
                        <p className="text-white text-sm font-medium">₦{p.amount.toLocaleString()}</p>
                        <p className="text-slate-400 text-xs capitalize">
                          {new Date(p.paid_on).toLocaleDateString()} · {p.method}
                        </p>
                        {p.note && <p className="text-slate-500 text-xs mt-1">{p.note}</p>}
                      </div>
                      <button onClick={() => handleDeletePayment(p.id)}
                        title="Delete payment"
                        className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between mt-5 pt-4 border-t border-slate-800 text-sm">
                <span className="text-slate-400">Balance left</span>
                <span className={balance > 0 ? "text-amber-400 font-semibold" : "text-green-400 font-semibold"}>
                  ₦{balance.toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}
