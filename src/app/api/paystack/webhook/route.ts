import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import { PRO_DURATION_DAYS, PRO_PRICE_KOBO } from "../../../../lib/pricing";

export const dynamic = "force-dynamic";

// TODO: store the Paystack transaction reference in a payments table and skip
// references that have already been processed. Paystack retries webhooks, so
// without this a retry can extend the same payment more than once.

export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const paystackSecret = process.env.PAYSTACK_SECRET_KEY;

  if (!supabaseUrl || !serviceRoleKey || !paystackSecret) {
    console.error("Paystack webhook is missing required environment variables.");
    return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  const body = await request.text();
  const signature = request.headers.get("x-paystack-signature");

  if (!signature) {
    return NextResponse.json({ error: "No signature" }, { status: 400 });
  }

  const expectedHash = crypto
    .createHmac("sha512", paystackSecret)
    .update(body)
    .digest("hex");

  const signatureBuffer = Buffer.from(signature, "utf8");
  const expectedBuffer = Buffer.from(expectedHash, "utf8");

  if (
    signatureBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)
  ) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: {
    event?: string;
    data?: {
      status?: string;
      amount?: number;
      currency?: string;
      metadata?: { userId?: string; plan?: string };
    };
  };

  try {
    event = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  if (event.event === "charge.success") {
    const { status, amount, currency, metadata } = event.data ?? {};
    const userId = metadata?.userId;

    if (
      status === "success" &&
      currency === "NGN" &&
      typeof amount === "number" &&
      amount >= PRO_PRICE_KOBO &&
      metadata?.plan === "pro" &&
      userId
    ) {
      const { data: profile, error: fetchError } = await supabase
        .from("profiles")
        .select("plan_expires_at")
        .eq("id", userId)
        .single();

      if (fetchError) {
        console.error("Profile fetch error:", fetchError);
        return NextResponse.json(
          { error: "Profile lookup failed" },
          { status: 500 }
        );
      }

      // Renewing early adds another 30 days on top of the remaining time.
      const now = new Date();
      const current = profile?.plan_expires_at
        ? new Date(profile.plan_expires_at)
        : null;
      const base = current && current > now ? current : now;
      const newExpiry = new Date(
        base.getTime() + PRO_DURATION_DAYS * 24 * 60 * 60 * 1000
      );

      const { error } = await supabase
        .from("profiles")
        .update({ plan: "pro", plan_expires_at: newExpiry.toISOString() })
        .eq("id", userId);

      if (error) {
        console.error("Supabase update error:", error);
        return NextResponse.json(
          { error: "Database update failed" },
          { status: 500 }
        );
      }
    }
  }

  return NextResponse.json({ received: true });
}
