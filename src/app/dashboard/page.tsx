"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "../../lib/supabase";
import { getDashboardStats } from "../../lib/db";
import RevenueChart from "../../components/RevenueChart";
import { DashboardSkeleton } from "../../components/Skeletons";
import { DollarSign, Users, FolderOpen, FileText, UserRound, Hand, Building2, UserPlus } from "lucide-react";

type Stats = {
  activeClients: number;
  projectsInProgress: number;
  pendingInvoices: number;
  monthlyRevenue: number;
};

type RecentActivity = {
  id: string;
  type: "client" | "project" | "invoice";
  title: string;
  subtitle: string;
  created_at: string;
};

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats>({
    activeClients: 0,
    projectsInProgress: 0,
    pendingInvoices: 0,
    monthlyRevenue: 0,
  });
  const [userName, setUserName] = useState("");
  const [needsBusinessName, setNeedsBusinessName] = useState(false);
  const [loading, setLoading] = useState(true);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);

  useEffect(() => {
    async function loadDashboard() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Get profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, business_name")
        .eq("id", user.id)
        .single();

      if (profile) {
        setUserName(profile.business_name || profile.full_name || "there");
        setNeedsBusinessName(!profile.business_name);
      }

      // Get stats
      const dashStats = await getDashboardStats(user.id);
      setStats(dashStats);

      // Get recent activity
      const [clientsRes, projectsRes, invoicesRes] = await Promise.all([
        supabase.from("clients").select("id, name, company, created_at")
          .eq("user_id", user.id).order("created_at", { ascending: false }).limit(3),
        supabase.from("projects").select("id, title, status, created_at")
          .eq("user_id", user.id).order("created_at", { ascending: false }).limit(3),
        supabase.from("invoices").select("id, amount, status, created_at")
          .eq("user_id", user.id).order("created_at", { ascending: false }).limit(3),
      ]);

      const activity: RecentActivity[] = [
        ...(clientsRes.data ?? []).map((c) => ({
          id: c.id, type: "client" as const,
          title: c.name, subtitle: c.company || "New client",
          created_at: c.created_at,
        })),
        ...(projectsRes.data ?? []).map((p) => ({
          id: p.id, type: "project" as const,
          title: p.title, subtitle: p.status.replace("_", " "),
          created_at: p.created_at,
        })),
        ...(invoicesRes.data ?? []).map((i) => ({
          id: i.id, type: "invoice" as const,
          title: `Invoice — ₦${i.amount.toLocaleString()}`,
          subtitle: i.status, created_at: i.created_at,
        })),
      ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 5);

      setRecentActivity(activity);
      setLoading(false);
    }

    loadDashboard();
  }, []);

  const statCards = [
    {
      label: "Monthly Revenue",
      value: `₦${stats.monthlyRevenue.toLocaleString()}`,
      icon: DollarSign,
      color: "text-green-400",
      bg: "bg-green-500/10",
    },
    {
      label: "Active Clients",
      value: stats.activeClients.toString(),
      icon: Users,
      color: "text-indigo-400",
      bg: "bg-indigo-500/10",
    },
    {
      label: "Projects In Progress",
      value: stats.projectsInProgress.toString(),
      icon: FolderOpen,
      color: "text-yellow-400",
      bg: "bg-yellow-500/10",
    },
    {
      label: "Pending Invoices",
      value: stats.pendingInvoices.toString(),
      icon: FileText,
      color: "text-red-400",
      bg: "bg-red-500/10",
    },
  ];

  const activityIcons = {
    client: UserRound,
    project: FolderOpen,
    invoice: FileText,
  } as const;

  function getGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  }

  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <>
      {/* Header */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-white flex items-center gap-2">
          <span>
            {getGreeting()}, {userName}
          </span>
          <Hand size={22} className="text-yellow-400" />
        </h2>
        <p className="text-slate-400 text-sm mt-1">
          Here&apos;s what&apos;s happening with your business today.
        </p>
      </div>

      {/* Onboarding nudge */}
      {needsBusinessName && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-5 mb-6">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-500/20 flex items-center justify-center shrink-0">
              <Building2 size={17} className="text-indigo-400" />
            </div>
            <div>
              <p className="text-white text-sm font-medium">
                Add your business name
              </p>
              <p className="text-slate-400 text-xs mt-0.5">
                It shows on your dashboard and makes the workspace feel like yours.
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/settings"
            className="shrink-0 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium px-4 py-2 rounded-lg transition-colors"
          >
            Add it
          </Link>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {statCards.map((stat) => (
          <div
            key={stat.label}
            className="bg-slate-900 border border-slate-800 rounded-xl p-5"
          >
            <div className="flex items-center justify-between mb-3">
              <p className="text-slate-400 text-sm">{stat.label}</p>
              <div className={`w-8 h-8 ${stat.bg} rounded-lg flex items-center justify-center`}>
                <stat.icon size={16} className={stat.color} />
              </div>
            </div>
            <p className="text-2xl font-bold text-white">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Chart */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-6">
        <h3 className="text-white font-semibold mb-4">Revenue Overview</h3>
        <RevenueChart />
      </div>

      {/* Recent Activity */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
        <h3 className="text-white font-semibold mb-4">Recent Activity</h3>
        {recentActivity.length === 0 ? (
          <div className="flex flex-col items-center text-center py-8">
            <div className="w-11 h-11 rounded-xl bg-slate-800 flex items-center justify-center mb-3">
              <UserPlus size={20} className="text-slate-500" />
            </div>
            <p className="text-slate-400 text-sm font-medium">No activity yet</p>
            <p className="text-slate-600 text-xs mt-1 mb-4">
              Add your first client to get started.
            </p>
            <Link
              href="/dashboard/clients"
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium px-4 py-2 rounded-lg transition-colors"
            >
              <UserPlus size={14} />
              Add a client
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {recentActivity.map((item) => {
              const ActivityIcon = activityIcons[item.type];

              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between py-2 border-b border-slate-800 last:border-0"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center">
                      <ActivityIcon size={14} className="text-slate-400" />
                    </div>
                    <div>
                      <p className="text-white text-sm font-medium">{item.title}</p>
                      <p className="text-slate-400 text-xs capitalize">{item.subtitle}</p>
                    </div>
                  </div>
                  <span className="text-slate-500 text-xs">
                    {new Date(item.created_at).toLocaleDateString()}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}