import { createServerSupabaseClient } from "@/lib/auth";
import { getEffectivePlan } from "@/lib/plan";
import { toCsv, csvResponse } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return Response.json({ error: "You need to be signed in." }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("plan, plan_expires_at")
    .eq("id", user.id)
    .single();

  if (!profile || getEffectivePlan(profile.plan, profile.plan_expires_at) !== "pro") {
    return Response.json(
      { error: "CSV exports are a Pro feature. Upgrade to Pro to export." },
      { status: 403 }
    );
  }

  const [invoicesRes, paymentsRes, clientsRes, projectsRes] = await Promise.all([
    supabase.from("invoices").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
    supabase.from("invoice_payments").select("invoice_id, amount").eq("user_id", user.id),
    supabase.from("clients").select("id, name").eq("user_id", user.id),
    supabase.from("projects").select("id, title").eq("user_id", user.id),
  ]);

  const paidByInvoice = new Map<string, number>();
  for (const p of paymentsRes.data ?? []) {
    paidByInvoice.set(p.invoice_id, (paidByInvoice.get(p.invoice_id) ?? 0) + p.amount);
  }
  const clientNames = new Map((clientsRes.data ?? []).map((c) => [c.id, c.name]));
  const projectTitles = new Map((projectsRes.data ?? []).map((p) => [p.id, p.title]));

  const rows: Array<Array<string | number>> = [
    ["Invoice Number", "Issue Date", "Due Date", "Client", "Project", "Status", "Amount (NGN)", "Paid (NGN)", "Balance (NGN)"],
  ];

  for (const inv of invoicesRes.data ?? []) {
    const paid = paidByInvoice.get(inv.id) ?? 0;
    const status = paid >= inv.amount ? "paid" : paid > 0 ? "partially paid" : inv.status;
    rows.push([
      inv.invoice_number ?? "",
      inv.created_at.slice(0, 10),
      inv.due_date ?? "",
      (inv.client_id && clientNames.get(inv.client_id)) || "",
      (inv.project_id && projectTitles.get(inv.project_id)) || "",
      status,
      inv.amount,
      paid,
      Math.max(0, inv.amount - paid),
    ]);
  }

  return csvResponse(toCsv(rows), "veltro-invoices.csv");
}
