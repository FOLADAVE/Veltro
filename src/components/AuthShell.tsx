import Image from "next/image";
import Link from "next/link";

type AuthShellProps = {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
};

export default function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: AuthShellProps) {
  return (
    <main className="min-h-screen bg-slate-950 text-white px-4 py-8 flex items-center justify-center">
      <div className="w-full max-w-md">
        <Link href="/" className="flex items-center justify-center gap-3 mb-8">
          <Image
            src="/icons/icon-192.png"
            alt="Veltro logo"
            width={44}
            height={44}
            className="rounded-xl ring-1 ring-slate-800"
            priority
          />
          <span className="text-2xl font-bold tracking-tight text-white">
            Veltro
          </span>
        </Link>

        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-8 shadow-2xl shadow-black/20">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-white mb-1">{title}</h1>
            <p className="text-slate-400 text-sm">{subtitle}</p>
          </div>
          {children}
          {footer ? <div className="mt-6">{footer}</div> : null}
        </div>

        <p className="text-slate-600 text-xs text-center mt-6">
          Manage clients, projects, invoices, and revenue.
        </p>
      </div>
    </main>
  );
}
