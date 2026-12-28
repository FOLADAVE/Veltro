"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { createClient } from "../../../lib/supabase";
import { getEffectivePlan } from "../../../lib/plan";
import { PRO_DURATION_DAYS, PRO_PRICE_NAIRA } from "../../../lib/pricing";

type PlanState = {
  plan: "free" | "pro";
  expiresAt: string | null;
};

export default function BillingPage() {
  const [plan, setPlan] = useState<"free" | "pro">("free");
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadPlan(): Promise<PlanState> {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return { plan: "free", expiresAt: null };

      const { data } = await supabase
        .from("profiles")
        .select("plan, plan_expires_at")
        .eq("id", user.id)
        .single();

      if (!data) return { plan: "free", expiresAt: null };

      const effective = getEffectivePlan(data.plan, data.plan_expires_at);

      if (!cancelled) {
        setPlan(effective);
        setExpiresAt(data.plan_expires_at);
      }

      return { plan: effective, expiresAt: data.plan_expires_at };
    }

    async function init() {
      const initial = await loadPlan();
      const params = new URLSearchParams(window.location.search);
      const reference = params.get("reference") ?? params.get("trxref");
      const justPaid =
        Boolean(reference) || params.get("success") === "true";

      if (justPaid) {
        window.history.replaceState({}, "", "/dashboard/billing");
        setConfirming(true);

        // Verify directly with Paystack instead of waiting for the webhook.
        // This works even when webhook delivery is delayed or misconfigured.
        if (reference) {
          try {
            await fetch("/api/paystack/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ reference }),
            });
          } catch {
            // Fall through to polling; the webhook may still apply it.
          }
        }

        // Keep polling while extending Pro, where the expiry date (not the
        // plan) is what changes.
        for (let i = 0; i < 8 && !cancelled; i++) {
          const current = await loadPlan();
          const changed =
            current.plan !== initial.plan ||
            current.expiresAt !== initial.expiresAt;

          if (current.plan === "pro" && changed) break;
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }

        if (!cancelled) setConfirming(false);
      }

      if (!cancelled) setLoading(false);
    }

    init();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handlePay() {
    setPaying(true);
    setPayError("");

    try {
      const res = await fetch("/api/paystack/checkout", { method: "POST" });
      const data = await res.json();

      if (data.url) {
        window.location.href = data.url;
        return;
      }

      setPayError(data.error || "Could not start checkout. Please try again.");
    } catch {
      setPayError("Could not start checkout. Please try again.");
    }

    setPaying(false);
  }

  const expiryText = expiresAt
    ? new Date(expiresAt).toLocaleDateString("en-NG", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;

  return (
    <>
      {/* Header */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-white">Billing</h2>
        <p className="text-slate-400 text-sm mt-1">
          Manage your subscription and billing details.
        </p>
      </div>

      {/* Current Plan */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-slate-400 text-sm mb-1">Current Plan</p>
            <h3 className="text-white text-xl font-bold">
              {loading ? "Loading..." : plan === "pro" ? "Pro Plan" : "Free Plan"}
            </h3>
            <p className="text-slate-400 text-sm mt-1">
              {confirming
                ? "Confirming your payment..."
                : plan === "pro"
                ? expiryText
                  ? `Pro until ${expiryText}.`
                  : "You have access to all Pro features."
                : expiryText
                ? `Your Pro plan expired on ${expiryText}.`
                : "You are currently on the free plan."}
            </p>
          </div>
          <span
            className={`text-xs px-3 py-1 rounded-full font-medium ${
              plan === "pro"
                ? "bg-indigo-500/20 text-indigo-400"
                : "bg-slate-700 text-slate-300"
            }`}
          >
            {plan === "pro" ? "Pro" : "Free"}
          </span>
        </div>
      </div>

      {/* Pricing Plans */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {/* Free Plan */}
        <div
          className={`bg-slate-900 rounded-xl p-6 border ${
            plan === "free" ? "border-indigo-500" : "border-slate-800"
          }`}
        >
          <h3 className="text-white font-bold text-lg mb-1">Free</h3>
          <p className="text-3xl font-bold text-white mb-1">
            ₦0<span className="text-slate-400 text-sm font-normal">/month</span>
          </p>
          <p className="text-slate-400 text-sm mb-6">Perfect for getting started</p>
          <ul className="flex flex-col gap-3 mb-6">
            {[
              "Up to 5 active clients, 5 projects & 25 invoices",
              "Invoices with line items & part payments",
              "Client & project tracking",
              "Revenue dashboard",
            ].map((feature) => (
              <li
                key={feature}
                className="flex items-center gap-2 text-sm text-slate-300"
              >
                <Check size={14} className="text-green-400 shrink-0" />
                {feature}
              </li>
            ))}
          </ul>
          <button
            disabled
            className="w-full bg-slate-700 text-slate-400 font-medium py-2.5 rounded-lg text-sm cursor-not-allowed"
          >
            {plan === "free" ? "Current Plan" : "Free Plan"}
          </button>
        </div>

        {/* Pro Plan */}
        <div
          className={`bg-slate-900 rounded-xl p-6 relative border ${
            plan === "pro" ? "border-indigo-500" : "border-slate-800"
          }`}
        >
          <span className="absolute top-4 right-4 bg-indigo-500 text-white text-xs px-2.5 py-1 rounded-full font-medium">
            Popular
          </span>
          <h3 className="text-white font-bold text-lg mb-1">Pro</h3>
          <p className="text-3xl font-bold text-white mb-1">
            ₦{PRO_PRICE_NAIRA.toLocaleString()}
            <span className="text-slate-400 text-sm font-normal">/month</span>
          </p>
          <p className="text-slate-400 text-sm mb-6">
            For serious freelancers & agencies
          </p>
          <ul className="flex flex-col gap-3 mb-6">
            {[
              "Unlimited clients, projects & invoices",
              "PDF invoices with your logo & bank details",
              "CSV exports for invoices & payments",
              "Everything in Free",
            ].map((feature) => (
              <li
                key={feature}
                className="flex items-center gap-2 text-sm text-slate-300"
              >
                <Check size={14} className="text-green-400 shrink-0" />
                {feature}
              </li>
            ))}
          </ul>
          <p className="text-slate-500 text-xs mb-6">
            Coming soon: automatic payment reminders, shareable invoice links &amp; recurring invoices.
          </p>
          <button
            onClick={handlePay}
            disabled={paying || loading}
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-medium py-2.5 rounded-lg text-sm transition-colors"
          >
            {paying
              ? "Redirecting..."
              : plan === "pro"
              ? `Extend by ${PRO_DURATION_DAYS} days`
              : "Upgrade to Pro"}
          </button>
          {payError && (
            <p className="text-red-400 text-xs mt-3 text-center">{payError}</p>
          )}
        </div>
      </div>

      {/* Billing History */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-slate-800">
          <h3 className="text-white font-semibold">Billing History</h3>
        </div>
        <div className="flex items-center justify-center py-12 text-slate-500 text-sm">
          No billing history yet.
        </div>
      </div>
    </>
  );
}
