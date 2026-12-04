import type { SupabaseClient } from "@supabase/supabase-js";
import { PRO_DURATION_DAYS, PRO_PRICE_KOBO } from "./pricing";

export type PaystackMetadata = {
  userId?: string;
  plan?: string;
  [key: string]: unknown;
};

export type PaystackTransaction = {
  status?: string;
  reference?: string;
  amount?: number;
  currency?: string;
  metadata?: PaystackMetadata | string | null;
};

export function parseMetadata(
  metadata: PaystackTransaction["metadata"]
): PaystackMetadata {
  if (!metadata) return {};

  if (typeof metadata === "string") {
    try {
      return JSON.parse(metadata) as PaystackMetadata;
    } catch {
      return {};
    }
  }

  return metadata;
}

export async function verifyPaystackTransaction(
  reference: string
): Promise<PaystackTransaction> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;

  if (!secretKey) {
    throw new Error("PAYSTACK_SECRET_KEY is not set");
  }

  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: { Authorization: `Bearer ${secretKey}` },
      cache: "no-store",
    }
  );

  const payload = await response.json();

  if (!response.ok || !payload.status) {
    throw new Error(payload.message || "Paystack verification failed");
  }

  return payload.data as PaystackTransaction;
}

/**
 * Grants (or extends) Pro for a successful Paystack charge.
 *
 * When the payments migration has been applied this is idempotent: the
 * reference is stored once, so webhook retries and the checkout return page
 * can both run without adding time twice.
 */
export async function applySuccessfulCharge(
  supabase: SupabaseClient,
  transaction: PaystackTransaction
): Promise<{ applied: boolean; idempotent: boolean }> {
  const metadata = parseMetadata(transaction.metadata);
  const userId = metadata.userId;
  const reference = transaction.reference;

  if (
    !reference ||
    !userId ||
    metadata.plan !== "pro" ||
    transaction.status !== "success" ||
    transaction.currency !== "NGN" ||
    typeof transaction.amount !== "number" ||
    transaction.amount < PRO_PRICE_KOBO
  ) {
    return { applied: false, idempotent: true };
  }

  const { data, error } = await supabase.rpc("apply_pro_payment", {
    p_reference: reference,
    p_user_id: userId,
    p_amount: transaction.amount,
    p_currency: transaction.currency,
    p_days: PRO_DURATION_DAYS,
  });

  if (!error) {
    return { applied: data === true, idempotent: true };
  }

  // Before the migration is run the RPC does not exist. Fall back to a direct
  // update so payments still upgrade the account; this path is not idempotent.
  if (error.code !== "PGRST202" && !/apply_pro_payment/i.test(error.message)) {
    throw error;
  }

  const { data: profile, error: fetchError } = await supabase
    .from("profiles")
    .select("plan_expires_at")
    .eq("id", userId)
    .single();

  if (fetchError) throw fetchError;

  const now = new Date();
  const current = profile?.plan_expires_at
    ? new Date(profile.plan_expires_at)
    : null;
  const base = current && current > now ? current : now;
  const expiresAt = new Date(
    base.getTime() + PRO_DURATION_DAYS * 24 * 60 * 60 * 1000
  );

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ plan: "pro", plan_expires_at: expiresAt.toISOString() })
    .eq("id", userId);

  if (updateError) throw updateError;

  return { applied: true, idempotent: false };
}
