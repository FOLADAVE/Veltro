import Image from "next/image";
import {
  LayoutDashboard,
  Users,
  FolderOpen,
  FileText,
  CreditCard,
  Settings,
  DollarSign,
  Hand,
  Plus,
  Banknote,
  History,
  Download,
  Pencil,
  Trash2,
} from "lucide-react";

const sidebarItems = [
  { label: "Dashboard", icon: LayoutDashboard, active: true },
  { label: "Clients", icon: Users },
  { label: "Projects", icon: FolderOpen },
  { label: "Invoices", icon: FileText },
  { label: "Billing", icon: CreditCard },
  { label: "Settings", icon: Settings },
];

const dashboardStats = [
  { label: "Monthly Revenue", value: "₦485,000", icon: DollarSign, color: "text-green-400", bg: "bg-green-500/10" },
  { label: "Active Clients", value: "4", icon: Users, color: "text-indigo-400", bg: "bg-indigo-500/10" },
  { label: "Projects In Progress", value: "3", icon: FolderOpen, color: "text-yellow-400", bg: "bg-yellow-500/10" },
  { label: "Pending Invoices", value: "2", icon: FileText, color: "text-red-400", bg: "bg-red-500/10" },
];

const activity = [
  { title: "Invoice — ₦100,000", subtitle: "partially paid", icon: FileText },
  { title: "Adaeze Okafor", subtitle: "Kora Studio", icon: Users },
  { title: "Brand Website Redesign", subtitle: "in progress", icon: FolderOpen },
  { title: "Invoice — ₦180,000", subtitle: "paid", icon: FileText },
];

const invoiceRows = [
  {
    number: "INV-2026-014",
    client: "Adaeze Okafor",
    project: "Brand Website",
    amount: "₦100,000",
    paid: "₦60,000",
    paidText: "60% · ₦40,000 left",
    percent: 60,
    status: "Partially paid",
    statusClass: "bg-amber-500/20 text-amber-400",
    partial: true,
  },
  {
    number: "INV-2026-013",
    client: "Tunde Bakare",
    project: "Landing Page",
    amount: "₦180,000",
    status: "Paid",
    statusClass: "bg-green-500/20 text-green-400",
    partial: false,
  },
  {
    number: "INV-2026-012",
    client: "Chiamaka Nwosu",
    project: "Monthly Retainer",
    amount: "₦150,000",
    paid: "₦95,000",
    paidText: "63% · ₦55,000 left",
    percent: 63,
    status: "Partially paid",
    statusClass: "bg-amber-500/20 text-amber-400",
    partial: true,
  },
  {
    number: "INV-2026-011",
    client: "Ibrahim Musa",
    project: "UI Design",
    amount: "₦250,000",
    status: "Paid",
    statusClass: "bg-green-500/20 text-green-400",
    partial: false,
  },
];

function BrowserFrame({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden shadow-2xl shadow-black/40">
      <div className="flex items-center gap-2 border-b border-slate-800 bg-slate-900 px-4 py-2.5">
        <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
        <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
        <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
        <span className="ml-3 text-xs text-slate-500 truncate">{label}</span>
      </div>
      {children}
    </div>
  );
}

function MockSidebar() {
  return (
    <aside className="hidden md:flex w-52 shrink-0 flex-col bg-slate-900 border-r border-slate-800 p-4">
      <div className="flex items-center gap-2 mb-6">
        <Image src="/icons/icon-192.png" alt="" width={28} height={28} className="rounded-md" />
        <span className="text-white text-sm font-semibold">Veltro</span>
      </div>
      <nav className="flex flex-col gap-1">
        {sidebarItems.map(({ label, icon: Icon, active }) => (
          <div
            key={label}
            className={`flex items-center gap-2.5 text-xs px-2.5 py-2 rounded-lg ${
              active ? "bg-indigo-500/10 text-white font-medium" : "text-slate-400"
            }`}
          >
            <Icon size={14} className={active ? "text-indigo-400" : undefined} />
            {label}
          </div>
        ))}
      </nav>
    </aside>
  );
}

export default function LandingPreview() {
  return (
    <section className="max-w-6xl mx-auto px-6 py-20">
      <div className="text-center mb-12">
        <h2 className="text-3xl font-bold text-white mb-3">See Veltro in action</h2>
        <p className="text-slate-400">Illustrative preview with sample data — your business data stays private to you.</p>
      </div>

      <div className="flex flex-col gap-10">
        {/* Dashboard preview */}
        <div>
          <p className="text-indigo-400 text-xs font-medium uppercase tracking-wide mb-3">Dashboard</p>
          <BrowserFrame label="www.getveltro.com.ng/dashboard">
            <div className="flex min-h-[430px]">
              <MockSidebar />
              <div className="flex-1 p-5 min-w-0">
                <div className="mb-5">
                  <p className="text-white text-lg font-bold flex items-center gap-2">
                    Good afternoon, Kora Studio <Hand size={17} className="text-yellow-400" />
                  </p>
                  <p className="text-slate-400 text-xs mt-0.5">Here&apos;s what&apos;s happening with your business today.</p>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
                  {dashboardStats.map(({ label, value, icon: Icon, color, bg }) => (
                    <div key={label} className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
                      <div className="flex items-center justify-between mb-2 gap-2">
                        <p className="text-slate-400 text-[11px]">{label}</p>
                        <div className={`w-7 h-7 ${bg} rounded-lg flex items-center justify-center shrink-0`}>
                          <Icon size={14} className={color} />
                        </div>
                      </div>
                      <p className="text-lg font-bold text-white">{value}</p>
                    </div>
                  ))}
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 mb-4">
                  <p className="text-white text-sm font-semibold mb-2">Revenue Overview</p>
                  <svg viewBox="0 0 600 130" className="w-full h-32" aria-hidden="true">
                    <defs>
                      <linearGradient id="previewRevenue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    {[30, 60, 90, 120].map((y) => (
                      <line key={y} x1="36" y1={y} x2="595" y2={y} stroke="#1e293b" strokeDasharray="3 3" />
                    ))}
                    <path
                      d="M36,115 C100,110 130,95 180,88 C230,80 260,50 310,58 C360,66 390,35 440,40 C490,45 530,18 595,22 L595,130 L36,130 Z"
                      fill="url(#previewRevenue)"
                    />
                    <path
                      d="M36,115 C100,110 130,95 180,88 C230,80 260,50 310,58 C360,66 390,35 440,40 C490,45 530,18 595,22"
                      fill="none"
                      stroke="#6366f1"
                      strokeWidth="2.5"
                    />
                    <text x="36" y="126" fill="#475569" fontSize="9">Jan</text>
                    <text x="176" y="126" fill="#475569" fontSize="9">Apr</text>
                    <text x="316" y="126" fill="#475569" fontSize="9">Jul</text>
                    <text x="456" y="126" fill="#475569" fontSize="9">Oct</text>
                    <text x="560" y="126" fill="#475569" fontSize="9">Dec</text>
                  </svg>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <p className="text-white text-sm font-semibold mb-3">Recent Activity</p>
                  <div className="flex flex-col">
                    {activity.map(({ title, subtitle, icon: Icon }) => (
                      <div key={title} className="flex items-center gap-3 py-1.5 border-b border-slate-800 last:border-0">
                        <div className="w-6 h-6 rounded-lg bg-slate-800 flex items-center justify-center shrink-0">
                          <Icon size={12} className="text-slate-400" />
                        </div>
                        <p className="text-white text-xs font-medium">{title}</p>
                        <p className="text-slate-400 text-[11px] capitalize ml-auto">{subtitle}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </BrowserFrame>
        </div>

        {/* Invoices + part payments preview */}
        <div>
          <p className="text-indigo-400 text-xs font-medium uppercase tracking-wide mb-3">Invoices &amp; Part Payments</p>
          <BrowserFrame label="www.getveltro.com.ng/dashboard/invoices">
            <div className="flex min-h-[430px]">
              <MockSidebar />
              <div className="flex-1 p-5 min-w-0">
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div>
                    <p className="text-white text-lg font-bold">Invoices</p>
                    <p className="text-slate-400 text-xs mt-0.5">Create invoices and record full or part payments.</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 bg-indigo-600 text-white text-xs font-medium px-3 py-2 rounded-lg shrink-0">
                    <Plus size={14} /> New Invoice
                  </span>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
                  {[
                    { label: "Total Invoices", value: "6" },
                    { label: "Total Paid", value: "₦1,240,000", color: "text-green-400" },
                    { label: "Pending", value: "₦185,000", color: "text-blue-400" },
                    { label: "Overdue", value: "₦40,000", color: "text-red-400" },
                  ].map(({ label, value, color }) => (
                    <div key={label} className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
                      <p className="text-slate-400 text-[11px] mb-1">{label}</p>
                      <p className={`text-base font-bold ${color || "text-white"}`}>{value}</p>
                    </div>
                  ))}
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px]">
                      <thead>
                        <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                          <th className="text-left font-medium px-4 py-2.5">Invoice</th>
                          <th className="text-left font-medium px-4 py-2.5">Client</th>
                          <th className="text-left font-medium px-4 py-2.5">Amount / Paid</th>
                          <th className="text-left font-medium px-4 py-2.5">Status</th>
                          <th className="text-left font-medium px-4 py-2.5">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invoiceRows.map((row) => (
                          <tr key={row.number} className="border-b border-slate-800 last:border-0">
                            <td className="px-4 py-3">
                              <p className="text-white text-xs font-medium">{row.number}</p>
                              <p className="text-slate-500 text-[10px]">Dec 2026</p>
                            </td>
                            <td className="px-4 py-3">
                              <p className="text-slate-300 text-xs">{row.client}</p>
                              <p className="text-slate-500 text-[10px]">{row.project}</p>
                            </td>
                            <td className="px-4 py-3 min-w-[170px]">
                              {row.partial ? (
                                <>
                                  <p className="text-white text-xs font-medium">
                                    {row.paid} <span className="text-slate-500 font-normal">of {row.amount}</span>
                                  </p>
                                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1.5">
                                    <div className="h-full bg-amber-400 rounded-full" style={{ width: `${row.percent}%` }} />
                                  </div>
                                  <p className="text-amber-400 text-[10px] mt-1">{row.paidText}</p>
                                </>
                              ) : (
                                <p className="text-white text-xs font-medium">{row.amount}</p>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`text-[10px] px-2 py-1 rounded-full font-medium ${row.statusClass}`}>
                                {row.status}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2 text-slate-500">
                                <Banknote size={13} className="text-green-400" />
                                <History size={13} className="text-slate-400" />
                                <Download size={13} className="text-indigo-400" />
                                <Pencil size={13} />
                                <Trash2 size={13} />
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 bg-indigo-500/10 border border-indigo-500/20 rounded-xl px-3.5 py-2.5">
                  <p className="text-xs text-indigo-200">
                    <span className="font-medium text-white">INV-2026-014</span> · Paid ₦40,000 (transfer) + ₦20,000 (transfer)
                  </p>
                  <p className="text-xs text-amber-400 font-medium">₦40,000 balance left</p>
                </div>
              </div>
            </div>
          </BrowserFrame>
        </div>
      </div>
    </section>
  );
}
