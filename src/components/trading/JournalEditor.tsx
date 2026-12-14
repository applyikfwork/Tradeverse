"use client";

import { useState } from "react";

export function JournalEditor({
  positionId,
  initialStrategy,
  initialEmotion,
  initialEntryReason,
  initialLessons,
}: {
  positionId: string;
  initialStrategy: string;
  initialEmotion: string;
  initialEntryReason: string;
  initialLessons: string;
}) {
  const [strategy, setStrategy] = useState(initialStrategy);
  const [emotion, setEmotion] = useState(initialEmotion || "calm");
  const [entryReason, setEntryReason] = useState(initialEntryReason);
  const [lessons, setLessons] = useState(initialLessons);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch("/api/trade/journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          position_id: positionId,
          strategy,
          emotional_state: emotion,
          entry_reasoning: entryReason,
          lessons_learned: lessons,
        }),
      });
      if (res.ok) setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 bg-[#F7F9FC] p-3 rounded-xl border border-[#E6EAF0]"
    >
      <input
        type="text"
        value={strategy}
        onChange={(e) => setStrategy(e.target.value)}
        placeholder="Strategy (e.g. Support Bounce)"
        className="px-3 py-1.5 rounded-lg border border-[#E6EAF0] bg-white text-xs"
      />
      <select
        value={emotion}
        onChange={(e) => setEmotion(e.target.value)}
        className="px-3 py-1.5 rounded-lg border border-[#E6EAF0] bg-white text-xs"
      >
        <option value="calm">Calm & Objective</option>
        <option value="confident">Confident</option>
        <option value="hesitant">Hesitant</option>
        <option value="fomo">FOMO / Rushed</option>
        <option value="frustrated">Frustrated</option>
      </select>
      <input
        type="text"
        value={entryReason}
        onChange={(e) => setEntryReason(e.target.value)}
        placeholder="Entry reasoning..."
        className="px-3 py-1.5 rounded-lg border border-[#E6EAF0] bg-white text-xs"
      />
      <div className="flex gap-2">
        <input
          type="text"
          value={lessons}
          onChange={(e) => setLessons(e.target.value)}
          placeholder="Lesson learned..."
          className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-[#E6EAF0] bg-white text-xs"
        />
        <button
          type="submit"
          disabled={saving}
          className="px-3 py-1.5 rounded-lg bg-[#315FE8] text-white text-xs font-semibold shrink-0"
        >
          {saving ? "..." : saved ? "Saved" : "Save"}
        </button>
      </div>
    </form>
  );
}
