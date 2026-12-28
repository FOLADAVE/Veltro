import { createServerSupabaseClient } from "@/lib/auth";
import { getEffectivePlan } from "@/lib/plan";
import { buildInvoicePdf } from "@/lib/pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return Response.json({ error: "You need to be signed in." }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile || getEffectivePlan(profile.plan, profile.plan_expires_at) !== "pro") {
    return Response.json(
      { error: "PDF invoices are a Pro feature. Upgrade to Pro to download PDFs." },
      { status: 403 }
    );
  }

  const { id } = await params;
  const { data: invoice } = await supabase
    .from("invoices")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (!invoice) {
    return Response.json({ error: "Invoice not found." }, { status: 404 });
  }

  const [clientRes, itemsRes, paymentsRes] = await Promise.all([
    invoice.client_id
      ? supabase.from("clients").select("*").eq("id", invoice.client_id).eq("user_id", user.id).single()
      : Promise.resolve({ data: null }),
    supabase
      .from("invoice_line_items")
      .select("*")
      .eq("invoice_id", invoice.id)
      .eq("user_id", user.id)
      .order("position", { ascending: true }),
    supabase
      .from("invoice_payments")
      .select("*")
      .eq("invoice_id", invoice.id)
      .eq("user_id", user.id)
      .order("paid_on", { ascending: true }),
  ]);

  const pdf = await buildInvoicePdf({
    invoice,
    client: clientRes.data,
    items: itemsRes.data ?? [],
    payments: paymentsRes.data ?? [],
    profile,
  });

  const safeNumber = (invoice.invoice_number ?? "invoice").replace(/[^A-Za-z0-9_-]/g, "");
  const filename = `${safeNumber || "invoice"}.pdf`;

  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
