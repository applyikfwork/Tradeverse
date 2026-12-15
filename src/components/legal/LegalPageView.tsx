import Link from "next/link";
import { ArrowLeft, Calendar, FileText, ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_LEGAL_DOCUMENTS,
  type LegalSection,
} from "@/lib/legal/defaultDocuments";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { formatDateIN } from "@/lib/format";

export async function LegalPageView({ slug }: { slug: string }) {
  const fallback = DEFAULT_LEGAL_DOCUMENTS[slug];

  let doc = fallback;
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("legal_documents")
      .select("*")
      .eq("slug", slug)
      .eq("is_current", true)
      .order("published_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data) {
      doc = {
        slug: data.slug,
        title: data.title,
        version: data.version,
        effective_date: data.effective_date,
        published_at: data.published_at,
        summary: data.summary || fallback?.summary || "",
        sections: Array.isArray(data.sections)
          ? (data.sections as LegalSection[])
          : fallback?.sections || [],
        relatedSlugs: fallback?.relatedSlugs || [],
      };
    }
  } catch {
    // Fall back cleanly to default document if DB table is not yet seeded
  }

  if (!doc) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-[#111827] flex flex-col">
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-[#E4E9F2]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <BrandLogo size={34} />
            <span className="font-extrabold text-sm tracking-tight text-[#111827]">
              TRADEVERSE
            </span>
          </Link>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E4E9F2] bg-white hover:border-[#2B59E6] text-[#111827]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to App
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        {/* Draft Notice Banner */}
        <div className="flex items-start gap-2.5 rounded-xl border border-[#C4912C]/40 bg-[#C4912C]/10 p-3.5 text-xs text-[#6E4E0D]">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#C4912C]" />
          <span>
            <strong>Implementation Draft:</strong> Prepared for review by a qualified Indian legal professional prior to public launch. All TRADEVERSE balances and activities are strictly simulated.
          </span>
        </div>

        {/* Document Header */}
        <div className="bg-white border border-[#E4E9F2] rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-0.5 rounded-full bg-[#EEF3FE] text-[#2B59E6] font-bold">
              Version {doc.version}
            </span>
            <span className="inline-flex items-center gap-1 text-[#5B667A]">
              <Calendar className="h-3.5 w-3.5" /> Effective:{" "}
              {formatDateIN(doc.effective_date)}
            </span>
            <span className="text-[#5B667A]">
              • Last Updated: {formatDateIN(doc.published_at)}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827]">
            {doc.title}
          </h1>
          <p className="text-sm text-[#5B667A] leading-relaxed">{doc.summary}</p>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Table of Contents */}
          {doc.sections.length > 2 ? (
            <aside className="lg:col-span-4 bg-white border border-[#E4E9F2] rounded-2xl p-5 lg:sticky lg:top-20 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#111827]">
                <FileText className="h-3.5 w-3.5 text-[#2B59E6]" />
                <span>Contents</span>
              </div>
              <nav aria-label="Document sections" className="space-y-1.5">
                {doc.sections.map((s) => (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    className="block text-xs text-[#5B667A] hover:text-[#2B59E6] py-0.5"
                  >
                    {s.heading}
                  </a>
                ))}
              </nav>
            </aside>
          ) : null}

          {/* Document Body */}
          <article
            className={`${
              doc.sections.length > 2 ? "lg:col-span-8" : "lg:col-span-12"
            } bg-white border border-[#E4E9F2] rounded-2xl p-6 sm:p-8 space-y-6`}
          >
            {doc.sections.map((s) => (
              <section key={s.id} id={s.id} className="scroll-mt-24 space-y-2">
                <h2 className="text-base font-bold text-[#111827]">
                  {s.heading}
                </h2>
                <p className="text-sm text-[#374151] leading-relaxed whitespace-pre-line">
                  {s.body}
                </p>
              </section>
            ))}

            {doc.relatedSlugs.length > 0 ? (
              <div className="pt-6 border-t border-[#E4E9F2] space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#5B667A]">
                  Related Policies
                </div>
                <div className="flex flex-wrap gap-2">
                  {doc.relatedSlugs.map((rs) => {
                    const rel = DEFAULT_LEGAL_DOCUMENTS[rs];
                    if (!rel) return null;
                    return (
                      <Link
                        key={rs}
                        href={`/${rs}`}
                        className="px-3 py-1.5 rounded-xl bg-[#F5F7FB] border border-[#E4E9F2] hover:border-[#2B59E6] text-xs font-semibold text-[#111827]"
                      >
                        {rel.title}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </article>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
