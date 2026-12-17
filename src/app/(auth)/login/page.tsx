import Link from "next/link";
import { signIn } from "@/app/actions/auth";
import AuthShell from "../../../components/AuthShell";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to your Veltro account"
      footer={
        <p className="text-slate-500 text-sm text-center">
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="text-indigo-400 hover:underline">
            Sign up
          </Link>
        </p>
      }
    >
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm rounded-lg px-4 py-3 mb-4">
          {error}
        </div>
      )}

      <form action={signIn} className="flex flex-col gap-4">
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
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-sm text-slate-400">Password</label>
            <Link
              href="/forgot-password"
              className="text-xs text-indigo-400 hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <input
            type="password"
            name="password"
            placeholder="••••••••"
            required
            className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
          />
        </div>
        <button
          type="submit"
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2.5 rounded-lg text-sm transition-colors"
        >
          Log in
        </button>
      </form>
    </AuthShell>
  );
}