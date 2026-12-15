"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { SimulationBanner } from "@/components/ui/StateViews";
import { BrandLogo } from "@/components/ui/BrandLogo";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!acceptedPolicies) {
      setError(
        "Please read and agree to the Terms & Conditions and acknowledge the Privacy Policy to continue."
      );
      return;
    }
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
      const consentedAt = new Date().toISOString();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${origin}/auth/callback?next=/onboarding`,
          data: {
            terms_version: "1.0.0",
            privacy_version: "1.0.0",
            marketing_opt_in: marketingOptIn,
            consented_at: consentedAt,
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session) {
        await fetch("/api/consent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            terms_version: "1.0.0",
            privacy_version: "1.0.0",
            marketing_opt_in: marketingOptIn,
          }),
        }).catch(() => null);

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
          <Link href="/" className="inline-flex items-center gap-2.5 font-extrabold text-xl text-[#172033]">
            <BrandLogo size={36} />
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

          <div className="space-y-2.5 pt-1">
            <label className="flex items-start gap-2.5 text-xs text-[#172033] cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedPolicies}
                onChange={(e) => setAcceptedPolicies(e.target.checked)}
                required
                className="mt-0.5 h-4 w-4 accent-[#315FE8] shrink-0"
              />
              <span className="leading-relaxed">
                I have read and agree to the{" "}
                <Link
                  href="/terms-and-conditions"
                  target="_blank"
                  className="text-[#315FE8] font-semibold underline"
                >
                  Terms &amp; Conditions
                </Link>{" "}
                and acknowledge the{" "}
                <Link
                  href="/privacy-policy"
                  target="_blank"
                  className="text-[#315FE8] font-semibold underline"
                >
                  Privacy Policy
                </Link>
                .
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-[#687386] cursor-pointer">
              <input
                type="checkbox"
                checked={marketingOptIn}
                onChange={(e) => setMarketingOptIn(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#315FE8] shrink-0"
              />
              <span className="leading-relaxed">
                Optional: I would like to receive platform updates and educational announcements.
              </span>
            </label>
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
