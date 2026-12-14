"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { SimulationBanner } from "@/components/ui/StateViews";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const origin = window.location.origin;
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${origin}/auth/callback?next=/onboarding`,
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session) {
        router.push("/onboarding");
        router.refresh();
      } else {
        setSuccessMsg(
          "Registration successful! Please check your email to verify your account, then sign in."
        );
      }
    } catch {
      setError("Unable to register right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="text-center space-y-1">
          <Link href="/" className="inline-flex items-center gap-2 font-extrabold text-xl text-[#172033]">
            <span className="h-8 w-8 rounded-xl bg-[#315FE8] text-white flex items-center justify-center text-xs">
              TV
            </span>
            TRADEVERSE
          </Link>
          <p className="text-xs text-[#687386]">
            India-first Financial Simulation • Starting Balance ₹0.00
          </p>
        </div>

        <SimulationBanner />

        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#E6EAF0] rounded-2xl p-6 space-y-4 shadow-[0_1px_3px_rgba(23,32,51,0.04)]"
        >
          <h1 className="text-lg font-bold text-[#172033]">Create your account</h1>

          {error ? (
            <div className="p-3 rounded-xl bg-[#DC4848]/10 border border-[#DC4848]/30 text-xs text-[#DC4848] font-medium">
              {error}
            </div>
          ) : null}

          {successMsg ? (
            <div className="p-3 rounded-xl bg-[#159B62]/10 border border-[#159B62]/30 text-xs text-[#159B62] font-medium">
              {successMsg}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#172033]" htmlFor="email">
              Email address
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6EAF0] text-sm focus:outline-none focus:border-[#315FE8]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#172033]" htmlFor="password">
              Password (min 8 characters)
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6EAF0] text-sm focus:outline-none focus:border-[#315FE8]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#172033]" htmlFor="confirmPassword">
              Confirm password
            </label>
            <input
              id="confirmPassword"
              type="password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6EAF0] text-sm focus:outline-none focus:border-[#315FE8]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-[#315FE8] hover:bg-[#254ED0] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
          >
            {loading ? "Creating account..." : "Create Account"}
          </button>

          <p className="text-center text-xs text-[#687386]">
            Already have an account?{" "}
            <Link href="/login" className="text-[#315FE8] font-semibold hover:underline">
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
