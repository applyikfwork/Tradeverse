"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${window.location.origin}/auth/callback?next=/settings`,
        }
      );
      if (resetError) {
        setError(resetError.message);
        return;
      }
      setSent(true);
    } catch {
      setError("Unable to send reset email.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-[#E6EAF0] rounded-2xl p-6 space-y-4">
        <h1 className="text-lg font-bold text-[#172033]">Reset password</h1>
        {error ? (
          <div className="p-3 rounded-xl bg-[#DC4848]/10 text-xs text-[#DC4848]">
            {error}
          </div>
        ) : null}
        {sent ? (
          <div className="p-3 rounded-xl bg-[#159B62]/10 text-xs text-[#159B62]">
            Password reset link sent to {email}. Check your inbox.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#172033]" htmlFor="email">
                Account email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6EAF0] text-sm focus:outline-none focus:border-[#315FE8]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#315FE8] text-white text-sm font-semibold"
            >
              {loading ? "Sending..." : "Send reset link"}
            </button>
          </form>
        )}
        <Link href="/login" className="block text-center text-xs text-[#315FE8] hover:underline">
          Back to sign in
        </Link>
      </div>
    </div>
  );
}
