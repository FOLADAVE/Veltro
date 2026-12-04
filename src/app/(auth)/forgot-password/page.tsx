import Link from "next/link";
import { ArrowLeft, MailCheck } from "lucide-react";
import { requestPasswordReset } from "@/app/actions/auth";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string }>;
}) {
  const { sent } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-8">
        {sent ? (
          <>
            <div className="w-12 h-12 rounded-xl bg-green-500/10 border border-green-500/20 flex items-center justify-center mb-5">
              <MailCheck className="text-green-400" size={22} />
            </div>
            <h1 className="text-2xl font-bold text-white mb-1">Check your email</h1>
            <p className="text-slate-400 text-sm mb-6">
              If an account exists for that address, we sent a link to reset your
              password. The link expires after a while, so use it soon.
            </p>
            <p className="text-slate-500 text-xs mb-6">
              Didn&apos;t get it? Check spam, or wait a minute and try again.
            </p>
            <Link
              href="/forgot-password"
              className="inline-flex items-center gap-2 text-indigo-400 hover:underline text-sm"
            >
              <ArrowLeft size={15} />
              Use a different email
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold text-white mb-1">Reset your password</h1>
            <p className="text-slate-400 text-sm mb-6">
              Enter the email you signed up with and we&apos;ll send you a reset link.
            </p>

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
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2.5 rounded-lg text-sm"
              >
                Send reset link
              </button>
            </form>

            <p className="text-slate-500 text-sm text-center mt-6">
              Remembered it?{" "}
              <Link href="/login" className="text-indigo-400 hover:underline">
                Back to log in
              </Link>
            </p>
          </>
        )}
      </div>
    </main>
  );
}
