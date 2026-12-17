"use client";

import { useEffect, useState } from "react";
import { Download, Share } from "lucide-react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

type Props = {
  className?: string;
  compact?: boolean;
};

function isIos() {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(ua);
}

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // @ts-expect-error iOS Safari standalone flag
    window.navigator.standalone === true
  );
}

export default function InstallAppButton({ className = "", compact = false }: Props) {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);

  useEffect(() => {
    setInstalled(isStandalone());
    setIos(isIos());

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
      setShowIosHelp(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return null;

  const canPrompt = Boolean(promptEvent);

  // Show on Android/desktop when install prompt is available, or on iOS show help.
  if (!canPrompt && !ios) return null;

  async function handleClick() {
    if (promptEvent) {
      await promptEvent.prompt();
      try {
        await promptEvent.userChoice;
      } finally {
        setPromptEvent(null);
      }
      return;
    }
    setShowIosHelp((v) => !v);
  }

  return (
    <div className={className}>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center gap-2 border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white font-medium rounded-lg transition-colors ${
          compact ? "px-3 py-2 text-xs" : "px-4 py-2 text-sm"
        }`}
        aria-label="Install Veltro app"
      >
        {ios ? <Share size={compact ? 14 : 16} /> : <Download size={compact ? 14 : 16} />}
        {compact ? "Install app" : "Download app"}
      </button>
      {ios && showIosHelp && (
        <p className="mt-2 text-xs text-slate-400 max-w-56">
          On iPhone: tap Share, then <span className="text-slate-200">Add to Home Screen</span>.
        </p>
      )}
    </div>
  );
}
