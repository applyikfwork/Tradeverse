"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, CheckCircle2, AlertCircle } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { DEFAULT_LEGAL_DOCUMENTS } from "@/lib/legal/defaultDocuments";
import { formatDateTimeIN } from "@/lib/format";

interface ConsentRecord {
  id: string;
  user_id: string;
  terms_version: string;
  privacy_version: string;
  marketing_opt_in: boolean;
  consented_at: string;
}

export function AdminLegalSection({
  consents,
}: {
  consents: ConsentRecord[];
}) {
  const router = useRouter();
  const slugs = Object.keys(DEFAULT_LEGAL_DOCUMENTS);
  const [selectedSlug, setSelectedSlug] = useState(slugs[0]);
  const initialDoc = DEFAULT_LEGAL_DOCUMENTS[selectedSlug];

  const [title, setTitle] = useState(initialDoc.title);
  const [version, setVersion] = useState("1.0.1");
  const [effectiveDate, setEffectiveDate] = useState(initialDoc.effective_date);
  const [summary, setSummary] = useState(initialDoc.summary);
  const [sectionsJson, setSectionsJson] = useState(
    JSON.stringify(initialDoc.sections, null, 2)
  );
  const [requiresReconsent, setRequiresReconsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function handleSelectSlug(slug: string) {
    setSelectedSlug(slug);
    const doc = DEFAULT_LEGAL_DOCUMENTS[slug];
    if (doc) {
      setTitle(doc.title);
      setSummary(doc.summary);
      setEffectiveDate(doc.effective_date);
      setSectionsJson(JSON.stringify(doc.sections, null, 2));
    }
    setMsg(null);
    setErr(null);
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    setBusy(true);
    try {
      const parsedSections = JSON.parse(sectionsJson);
      const res = await fetch("/api/admin/legal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: selectedSlug,
          title,
          version,
          summary,
          effective_date: effectiveDate,
          requires_reconsent: requiresReconsent,
          sections: parsedSections,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error ?? "Failed to publish legal document");
        return;
      }
      setMsg(`Published ${selectedSlug} v${version}.`);
      router.refresh();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Invalid JSON in sections");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid lg:grid-cols-2 gap-5">
      <Card>
        <CardHeader
          title="Legal Document CMS"
          subtitle="Publish versioned policy updates without changing frontend code"
          action={<FileText className="h-4 w-4 text-[#2B59E6]" />}
        />
        <form onSubmit={handlePublish} className="p-5 space-y-3 text-xs">
          {err ? (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#D63B3B]/10 text-[#D63B3B]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{err}</span>
            </div>
          ) : null}
          {msg ? (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#128F5A]/10 text-[#128F5A]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{msg}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <select
              value={selectedSlug}
              onChange={(e) => handleSelectSlug(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E4E9F2] bg-white font-semibold"
            >
              {slugs.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <input
              required
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="New Version (e.g. 1.0.1)"
              className="px-3 py-2 rounded-xl border border-[#E4E9F2] font-mono"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Document Title"
              className="px-3 py-2 rounded-xl border border-[#E4E9F2]"
            />
            <input
              type="date"
              required
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E4E9F2]"
            />
          </div>

          <textarea
            rows={2}
            required
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Policy summary..."
            className="w-full px-3 py-2 rounded-xl border border-[#E4E9F2]"
          />

          <textarea
            rows={5}
            required
            value={sectionsJson}
            onChange={(e) => setSectionsJson(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#E4E9F2] font-mono text-[11px]"
          />

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={requiresReconsent}
              onChange={(e) => setRequiresReconsent(e.target.checked)}
              className="h-4 w-4 accent-[#2B59E6]"
            />
            <span>Require renewed user acceptance for this version</span>
          </label>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl bg-[#2B59E6] hover:bg-[#1E47C7] text-white font-semibold"
          >
            {busy ? "Publishing..." : "Publish New Policy Version"}
          </button>
        </form>
      </Card>

      <Card>
        <CardHeader
          title="Recent Consent Records"
          subtitle="Immutable user acceptance timestamps & policy versions"
        />
        <div className="tv-table-wrap max-h-96">
          <table>
            <thead>
              <tr className="text-left text-[11px] font-semibold uppercase text-[#5B667A]">
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Terms</th>
                <th className="px-4 py-2.5">Privacy</th>
                <th className="px-4 py-2.5">Updates Opt-In</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E9F2] text-xs">
              {consents.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-[#5B667A]">
                    No consent records yet.
                  </td>
                </tr>
              ) : (
                consents.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-2.5 text-[#5B667A] whitespace-nowrap">
                      {formatDateTimeIN(c.consented_at)}
                    </td>
                    <td className="px-4 py-2.5 font-mono">v{c.terms_version}</td>
                    <td className="px-4 py-2.5 font-mono">v{c.privacy_version}</td>
                    <td className="px-4 py-2.5">
                      {c.marketing_opt_in ? "Yes" : "No"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
