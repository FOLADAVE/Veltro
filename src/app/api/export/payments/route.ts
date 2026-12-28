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

  const [paymentsRes, invoicesRes, clientsRes] = await Promise.all([
    supabase
      .from("invoice_payments")
      .select("paid_on, amount, method, note, invoice_id")
      .eq("user_id", user.id)
      .order("paid_on", { ascending: false }),
    supabase.from("invoices").select("id, invoice_number, client_id").eq("user_id", user.id),
    supabase.from("clients").select("id, name").eq("user_id", user.id),
  ]);

  const invoiceById = new Map((invoicesRes.data ?? []).map((i) => [i.id, i]));
  const clientNames = new Map((clientsRes.data ?? []).map((c) => [c.id, c.name]));

  const rows: Array<Array<string | number>> = [
    ["Date Received", "Invoice Number", "Client", "Amount (NGN)", "Method", "Note"],
  ];

  for (const p of paymentsRes.data ?? []) {
    const invoice = invoiceById.get(p.invoice_id);
    rows.push([
      p.paid_on,
      invoice?.invoice_number ?? "",
      (invoice?.client_id && clientNames.get(invoice.client_id)) || "",
      p.amount,
      p.method,
      p.note ?? "",
    ]);
  }

  return csvResponse(toCsv(rows), "veltro-payments.csv");
}
