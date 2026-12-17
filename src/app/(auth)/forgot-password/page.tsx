import Link from "next/link";
import { ArrowLeft, MailCheck } from "lucide-react";
import { requestPasswordReset } from "@/app/actions/auth";
import AuthShell from "../../../components/AuthShell";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string }>;
}) {
  const { sent } = await searchParams;

  if (sent) {
    return (
      <AuthShell
        title="Check your email"
        subtitle="If an account exists for that address, we sent a password reset link."
        footer={
          <Link
            href="/forgot-password"
            className="inline-flex items-center gap-2 text-indigo-400 hover:underline text-sm"
          >
            <ArrowLeft size={15} />
            Use a different email
          </Link>
        }
      >
        <div className="w-12 h-12 rounded-xl bg-green-500/10 border border-green-500/20 flex items-center justify-center mb-5">
          <MailCheck className="text-green-400" size={22} />
        </div>
        <p className="text-slate-500 text-xs">
          Didn&apos;t get it? Check spam, or wait a minute and try again.
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter the email you signed up with and we’ll send you a reset link."
      footer={
        <p className="text-slate-500 text-sm text-center">
          Remembered it?{" "}
          <Link href="/login" className="text-indigo-400 hover:underline">
            Back to log in
          </Link>
        </p>
      }
    >
      <form action={requestPasswordReset} className="flex flex-col gap-4">
        <div>
          <label className="text-sm text-slate-400 mb-1 block">Email</label>
          <input
            type="email"
            name="email"
            placeholder="you@example.com"
            required
            className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
          />
        </div>
        <button
          type="submit"
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2.5 rounded-lg text-sm transition-colors"
        >
          Send reset link
        </button>
      </form>
    </AuthShell>
  );
}
