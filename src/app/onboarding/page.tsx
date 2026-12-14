"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { EXPERIENCE_LEVELS, MARKET_INTERESTS } from "@/lib/constants";
import { SimulationBanner } from "@/components/ui/StateViews";

export default function OnboardingPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [experienceLevel, setExperienceLevel] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [interests, setInterests] = useState<string[]>(["Gold (XAUINR)"]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function toggleInterest(item: string) {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          display_name: displayName,
          bio,
          experience_level: experienceLevel,
          market_interests: interests,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to complete onboarding");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while saving profile.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center p-4">
      <div className="w-full max-w-xl space-y-4">
        <div className="text-center">
          <h1 className="text-2xl font-extrabold text-[#172033]">
            Welcome to TRADEVERSE
          </h1>
          <p className="text-sm text-[#687386] mt-1">
            Set up your India-first player profile. Your wallet initializes at{" "}
            <strong className="text-[#172033]">₹0.00</strong>.
          </p>
        </div>

        <SimulationBanner />

        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#E6EAF0] rounded-2xl p-6 space-y-5 shadow-[0_1px_3px_rgba(23,32,51,0.04)]"
        >
          {error ? (
            <div className="p-3 rounded-xl bg-[#DC4848]/10 border border-[#DC4848]/30 text-xs text-[#DC4848] font-medium">
              {error}
            </div>
          ) : null}

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#172033]" htmlFor="username">
                Unique Username
              </label>
              <input
                id="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                placeholder="arjun_trades"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6EAF0] text-sm focus:outline-none focus:border-[#315FE8]"
              />
              <p className="text-[11px] text-[#687386]">3–20 lowercase letters, numbers, or _</p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#172033]" htmlFor="displayName">
                Display Name
              </label>
              <input
                id="displayName"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Arjun Mehta"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6EAF0] text-sm focus:outline-none focus:border-[#315FE8]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#172033]" htmlFor="bio">
              Short Biography (optional)
            </label>
            <textarea
              id="bio"
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Learning price action and building a disciplined virtual portfolio..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6EAF0] text-sm focus:outline-none focus:border-[#315FE8]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#172033]" htmlFor="experience">
              Trading Experience Level
            </label>
            <select
              id="experience"
              value={experienceLevel}
              onChange={(e) =>
                setExperienceLevel(e.target.value as "beginner" | "intermediate" | "advanced")
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6EAF0] text-sm bg-white focus:outline-none focus:border-[#315FE8]"
            >
              {EXPERIENCE_LEVELS.map((lvl) => (
                <option key={lvl.value} value={lvl.value}>
                  {lvl.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[#172033]">
              Preferred Market Interests
            </span>
            <div className="flex flex-wrap gap-2">
              {MARKET_INTERESTS.map((item) => {
                const selected = interests.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleInterest(item)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                      selected
                        ? "bg-[#315FE8] text-white border-[#315FE8]"
                        : "bg-[#F7F9FC] text-[#687386] border-[#E6EAF0] hover:text-[#172033]"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl bg-[#F7F9FC] border border-[#E6EAF0] p-3 text-xs text-[#687386] flex items-center justify-between">
            <span>Environment: <strong className="text-[#172033]">India • INR (₹)</strong></span>
            <span>Starting Balance: <strong className="text-[#172033]">₹0.00</strong></span>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#315FE8] hover:bg-[#254ED0] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
          >
            {loading ? "Initializing your world..." : "Enter TRADEVERSE"}
          </button>
        </form>
      </div>
    </div>
  );
}
