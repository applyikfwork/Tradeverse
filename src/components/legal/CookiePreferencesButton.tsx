"use client";

import { useEffect, useRef, useState } from "react";
import { Cookie, X } from "lucide-react";

const STORAGE_KEY = "tv_cookie_consent_v1";

export function CookiePreferencesButton({
  className,
}: {
  className?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setAnalyticsEnabled(Boolean(parsed?.analytics));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function openModal() {
    setSavedNotice(false);
    dialogRef.current?.showModal();
  }

  function closeModal() {
    dialogRef.current?.close();
  }

  function savePreferences(analytics: boolean) {
    setAnalyticsEnabled(analytics);
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          essential: true,
          analytics,
          updatedAt: new Date().toISOString(),
        })
      );
    } catch {
      // ignore
    }
    setSavedNotice(true);
    setTimeout(() => {
      closeModal();
    }, 500);
  }

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        className={
          className ??
          "text-xs text-[#5B667A] hover:text-[#111827] underline-offset-2 hover:underline"
        }
      >
        Cookie Preferences
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="cookie-dialog-title"
        className="tv-dialog m-auto w-[92vw] max-w-md rounded-2xl border border-[#E4E9F2] bg-white p-0 shadow-xl text-[#111827]"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4E9F2]">
          <div className="flex items-center gap-2">
            <Cookie className="h-4 w-4 text-[#2B59E6]" />
            <h2 id="cookie-dialog-title" className="text-base font-bold">
              Cookie Preferences
            </h2>
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close cookie preferences"
            className="p-1.5 rounded-lg text-[#5B667A] hover:bg-[#EFF3F9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <p className="text-[#5B667A] leading-relaxed">
            TRADEVERSE uses essential cookies for Supabase Auth session security. Optional analytics cookies remain disabled unless you explicitly enable them below.
          </p>

          <div className="p-3.5 rounded-xl bg-[#F5F7FB] border border-[#E4E9F2] flex items-center justify-between gap-3">
            <div>
              <div className="font-bold text-[#111827]">
                Essential Authentication &amp; Security
              </div>
              <div className="text-[11px] text-[#5B667A]">
                Required for login, session protection, and wallet integrity.
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-[#128F5A]/10 text-[#128F5A] text-[10px] font-bold shrink-0">
              Always Active
            </span>
          </div>

          <label className="p-3.5 rounded-xl bg-white border border-[#E4E9F2] flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <div className="font-bold text-[#111827]">
                Optional Analytics Cookies
              </div>
              <div className="text-[11px] text-[#5B667A]">
                Helps measure page performance and feature usage (off by default).
              </div>
            </div>
            <input
              type="checkbox"
              checked={analyticsEnabled}
              onChange={(e) => setAnalyticsEnabled(e.target.checked)}
              className="h-4 w-4 accent-[#2B59E6]"
            />
          </label>

          {savedNotice ? (
            <div className="text-[#128F5A] font-semibold">
              Preferences saved.
            </div>
          ) : null}
        </div>

        <div className="px-5 py-3.5 border-t border-[#E4E9F2] flex items-center justify-end gap-2 bg-[#FAFBFE] rounded-b-2xl">
          <button
            type="button"
            onClick={() => savePreferences(false)}
            className="px-3.5 py-2 rounded-xl border border-[#E4E9F2] bg-white text-xs font-semibold text-[#111827] hover:bg-[#EFF3F9]"
          >
            Essential Only
          </button>
          <button
            type="button"
            onClick={() => savePreferences(analyticsEnabled)}
            className="px-4 py-2 rounded-xl bg-[#2B59E6] hover:bg-[#1E47C7] text-white text-xs font-semibold"
          >
            Save Preferences
          </button>
        </div>
      </dialog>
    </>
  );
}
