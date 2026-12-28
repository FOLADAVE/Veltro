export type Plan = "free" | "pro";

/**
 * Free plan limits. These are also enforced by database triggers so they
 * cannot be bypassed by calling the Supabase API directly.
 * Active clients only: marking a client inactive frees up a slot.
 */
export const FREE_LIMITS = {
  activeClients: 5,
  projects: 5,
  invoices: 25,
} as const;

/**
 * Returns the plan the user should actually be treated as.
 *
 * Accounts upgraded before plan_expires_at existed have a null expiry and are
 * treated as Pro. Every payment from now on should set an expiry date.
 */
export function getEffectivePlan(
  plan: "free" | "pro",
  expiresAt: string | null
): Plan {
  if (plan !== "pro") return "free";
  if (!expiresAt) return "pro";

  const expiry = new Date(expiresAt);
  if (Number.isNaN(expiry.getTime())) return "free";

  return expiry > new Date() ? "pro" : "free";
}

/** Turns a Postgres limit error into a friendly message shown in the UI. */
export function friendlyPlanError(message: string | undefined): string | null {
  if (!message) return null;
  if (message.includes("Free plan allows")) return message;
  if (message.includes("Payment exceeds"))
    return "That payment is more than the invoice balance.";
  if (message.includes("Invoice amount cannot be less than payments"))
    return "The invoice amount cannot be less than payments already recorded.";
  if (message.includes("Invoice total must be greater"))
    return "The invoice total must be greater than ₦0.";
  return null;
}
