export type Plan = "free" | "pro";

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
