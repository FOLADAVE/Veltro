"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, Rocket, CalendarDays } from "lucide-react";

// All launch milestones are in Africa/Lagos time (WAT, UTC+1, no daylight saving).
const WAT_OFFSET_MS = 60 * 60 * 1000;
const LAUNCH_UTC_MS = Date.UTC(2027, 0, 1, 0, 0, 0) - WAT_OFFSET_MS; // Jan 1, 2027 00:00 WAT
const COUNTDOWN_START_DATE = "2026-12-29"; // First day the numbered countdown shows

type Phase = {
  kind: "get-ready" | "countdown" | "live";
  days?: number;
  remainingMs?: number;
};

function getPhase(nowMs: number): Phase {
  const watDate = new Date(nowMs + WAT_OFFSET_MS).toISOString().slice(0, 10);

  if (watDate >= "2027-01-01") return { kind: "live" };
  if (watDate < COUNTDOWN_START_DATE) return { kind: "get-ready" };

  // Dec 29 = 3 days, Dec 30 = 2 days, Dec 31 = 1 day (calendar phases in WAT).
  const days = 3 - Math.floor(
    (Date.parse(watDate + "T00:00:00Z") - Date.parse(COUNTDOWN_START_DATE + "T00:00:00Z")) / 86_400_000
  );

  // Clock ticks down to the next midnight WAT (or to launch on Dec 31).
  const nextBoundaryUtcMs = Date.parse(watDate + "T00:00:00Z") + 86_400_000 - WAT_OFFSET_MS;
  const remainingMs = Math.max(0, Math.min(nextBoundaryUtcMs, LAUNCH_UTC_MS) - nowMs);

  return { kind: "countdown", days, remainingMs };
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export default function LaunchCountdown() {
  const [phase, setPhase] = useState<Phase>({ kind: "get-ready" });

  useEffect(() => {
    const tick = () => setPhase(getPhase(Date.now()));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (phase.kind === "live") {
    return (
      <div className="bg-slate-900/90 border border-indigo-500/30 rounded-2xl p-8 md:p-10 mb-10 shadow-2xl shadow-indigo-950/30">
        <div className="inline-flex items-center gap-2 bg-green-500/10 border border-green-500/20 text-green-400 text-xs px-3 py-1.5 rounded-full mb-5">
          <Rocket size={14} />
          We&apos;re live
        </div>
        <h2 className="text-3xl md:text-4xl font-bold text-white mb-2">
          Veltro is here
        </h2>
        <p className="text-slate-400 text-sm md:text-base max-w-xl mx-auto mb-6">
          Manage clients, track projects, record deposits and see your real revenue — all in one clean dashboard.
        </p>
        <div className="flex items-center justify-center gap-4 flex-wrap">
          <Link href="/signup" className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-7 py-2.5 rounded-lg transition-colors text-sm">
            Start for free
          </Link>
          <Link href="/login" className="border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white font-medium px-7 py-2.5 rounded-lg transition-colors text-sm">
            Log in
          </Link>
        </div>
      </div>
    );
  }

  if (phase.kind === "get-ready") {
    return (
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-8 md:p-10 mb-10 shadow-2xl shadow-black/20">
        <div className="inline-flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs px-3 py-1.5 rounded-full mb-5">
          <Sparkles size={14} />
          Get ready
        </div>
        <h2 className="text-3xl md:text-4xl font-bold text-white mb-3">
          Something good is coming
        </h2>
        <p className="text-slate-400 text-sm md:text-base max-w-xl mx-auto mb-5">
          A simpler way for Nigerian freelancers and agencies to run their business — clients, projects, invoices and payments in one place.
        </p>
        <div className="inline-flex items-center gap-2 text-indigo-400 text-sm font-medium bg-indigo-500/10 border border-indigo-500/20 px-4 py-2 rounded-lg">
          <CalendarDays size={15} />
          Launching January 1, 2027
        </div>
      </div>
    );
  }

  const totalSeconds = Math.floor((phase.remainingMs ?? 0) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const days = phase.days ?? 1;

  const units = [
    { label: "Days", value: pad(days) },
    { label: "Hours", value: pad(hours) },
    { label: "Minutes", value: pad(minutes) },
    { label: "Seconds", value: pad(seconds) },
  ];

  return (
    <div className="bg-slate-900/90 border border-indigo-500/30 rounded-2xl p-8 md:p-10 mb-10 shadow-2xl shadow-indigo-950/30">
      <div className="inline-flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs px-3 py-1.5 rounded-full mb-5">
        <CalendarDays size={14} />
        {days} {days === 1 ? "day" : "days"} to go · January 1, 2027
      </div>
      <h2 className="text-3xl md:text-4xl font-bold text-white mb-2">
        Veltro launches January 1
      </h2>
      <p className="text-slate-400 text-sm md:text-base max-w-xl mx-auto mb-7">
        Get ready to stop managing your business in WhatsApp.
      </p>
      <div className="grid grid-cols-4 gap-2 sm:gap-4 max-w-md mx-auto mb-7">
        {units.map((unit) => (
          <div key={unit.label} className="bg-slate-950 border border-slate-800 rounded-xl py-4 px-2">
            <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums">{unit.value}</p>
            <p className="text-slate-500 text-[10px] sm:text-xs uppercase tracking-wide mt-1">{unit.label}</p>
          </div>
        ))}
      </div>
      <Link href="/signup" className="inline-block bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-7 py-2.5 rounded-lg transition-colors text-sm">
        Start for free
      </Link>
    </div>
  );
}
