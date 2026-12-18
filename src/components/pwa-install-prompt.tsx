"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, X } from "lucide-react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

const emptySubscribe = () => () => {};

export function PwaInstallPrompt() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [installedOverride, setInstalledOverride] = useState(false);
  const [dismissedOverride, setDismissedOverride] = useState(false);
  // قيم المتصفح تُقرأ عبر useSyncExternalStore لتفادي setState داخل effect
  // وعدم تطابق الترطيب (hydration) مع الخادم
  const isIos = useSyncExternalStore(
    emptySubscribe,
    () => /iphone|ipad|ipod/i.test(window.navigator.userAgent),
    () => false
  );
  const dismissedStored = useSyncExternalStore(
    emptySubscribe,
    () => {
      try {
        return window.sessionStorage.getItem("pwa-prompt-dismissed") === "1";
      } catch {
        return false;
      }
    },
    () => false
  );
  const installedStored = useSyncExternalStore(
    emptySubscribe,
    () =>
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone),
    () => false
  );
  const installed = installedStored || installedOverride;
  const dismissed = dismissedStored || dismissedOverride;
  const setInstalled = setInstalledOverride;
  const setDismissed = setDismissedOverride;

  useEffect(() => {

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
      setShowHelp(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);

    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch((error) => {
        console.error("تعذر تسجيل Service Worker:", error);
      });
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const install = async () => {
    if (!installEvent) {
      setShowHelp(true);
      return;
    }
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setInstallEvent(null);
  };

  const dismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem("pwa-prompt-dismissed", "1");
    } catch {
      // ignore storage errors
    }
  };

  if (installed || dismissed) return null;

  return (
    <>
      <div className="fixed bottom-4 left-4 z-40 inline-flex items-center rounded-full bg-primary text-primary-foreground shadow-lg ring-1 ring-border/20">
        <button
          type="button"
          onClick={install}
          className="inline-flex min-h-10 items-center gap-2 rounded-s-full ps-4 pe-2.5 py-2 text-xs font-semibold transition hover:opacity-90"
          aria-label="تثبيت تطبيق الشامل على الجهاز"
        >
          <Download className="h-3.5 w-3.5" />
          <span>تثبيت التطبيق</span>
        </button>
        <button
          type="button"
          onClick={dismiss}
          className="inline-flex h-10 w-8 items-center justify-center rounded-e-full border-s border-primary-foreground/20 transition hover:bg-black/15"
          aria-label="إخفاء زر التثبيت"
          title="إخفاء"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {showHelp && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/55 backdrop-blur-[2px] p-4 sm:items-center" dir="rtl">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-title"
            className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 id="pwa-install-title" className="text-base font-bold">تثبيت الشامل على جهازك</h2>
              <button type="button" onClick={() => setShowHelp(false)} className="rounded-lg p-2 hover:bg-muted" aria-label="إغلاق">
                <X className="h-4 w-4" />
              </button>
            </div>
            {isIos ? (
              <p className="text-sm leading-7 text-muted-foreground">
                من متصفح Safari اضغط على زر المشاركة، ثم اختر «إضافة إلى الشاشة الرئيسية»، وبعدها اضغط «إضافة».
              </p>
            ) : (
              <p className="text-sm leading-7 text-muted-foreground">
                افتح قائمة المتصفح (⋮ أو ⋯)، ثم اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». إذا لم يظهر الخيار، حدّث الصفحة وتأكد من استعمال متصفح يدعم تثبيت التطبيقات.
              </p>
            )}
            <button type="button" onClick={() => setShowHelp(false)} className="mt-4 w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
              فهمت
            </button>
          </section>
        </div>
      )}
    </>
  );
}
