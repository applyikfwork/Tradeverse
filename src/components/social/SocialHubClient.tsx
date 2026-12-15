"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, MessageSquare, Newspaper, Crown, Users, Send } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState, ContextDisclaimer } from "@/components/ui/StateViews";
import { formatDateTimeIN, formatINRCompact } from "@/lib/format";

interface PostRow {
  id: string;
  user_id: string;
  category: string;
  content: string;
  likes_count: number;
  comments_count: number;
  created_at: string;
  profiles?: { username: string; display_name: string } | { username: string; display_name: string }[] | null;
}

interface NewsRow {
  id: string;
  news_type: string;
  title: string;
  summary: string;
  body: string;
  is_fictional: boolean;
  source_label: string;
  published_at: string;
}

interface BillionaireRow {
  user_id: string;
  username: string;
  display_name: string;
  level: number;
  net_worth: number;
}

interface ClubRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  joined: boolean;
}

export function SocialHubClient({
  initialTab,
  posts,
  news,
  billionaires,
  clubs,
}: {
  initialTab: string;
  posts: PostRow[];
  news: NewsRow[];
  billionaires: BillionaireRow[];
  clubs: ClubRow[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState(initialTab || "feed");
  const [category, setCategory] = useState("market_discussion");
  const [content, setContent] = useState("");
  const [posting, setPosting] = useState(false);
  const [commentTarget, setCommentTarget] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    setError(null);
    setPosting(true);
    try {
      const res = await fetch("/api/social", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create_post", category, content }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to post");
        return;
      }
      setContent("");
      router.refresh();
    } finally {
      setPosting(false);
    }
  }

  async function handleReact(postId: string) {
    await fetch("/api/social", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "react",
        post_id: postId,
        reaction_type: "like",
      }),
    });
    router.refresh();
  }

  async function handleComment(postId: string) {
    if (!commentText.trim()) return;
    await fetch("/api/social", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "comment",
        post_id: postId,
        content: commentText,
      }),
    });
    setCommentText("");
    setCommentTarget(null);
    router.refresh();
  }

  async function handleJoinClub(clubId: string) {
    await fetch("/api/social", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join_club", club_id: clubId }),
    });
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {[
          { id: "feed", label: "Community Feed", icon: MessageSquare },
          { id: "news", label: "News Board", icon: Newspaper },
          { id: "billionaires", label: "Billionaires Board", icon: Crown },
          { id: "clubs", label: "Clubs", icon: Users },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                tab === t.id
                  ? "bg-[#315FE8] text-white border-[#315FE8]"
                  : "bg-white text-[#687386] border-[#E6EAF0] hover:text-[#172033]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === "feed" ? (
        <div className="space-y-5">
          <ContextDisclaimer text="User-generated opinions are not official TRADEVERSE recommendations." />
          <Card className="p-5">
            <form onSubmit={handleCreatePost} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#172033]">
                  Share with the Community (Text-only)
                </span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-[#E6EAF0] bg-[#F7F9FC] text-xs font-medium"
                >
                  <option value="market_discussion">Market Discussion</option>
                  <option value="trading_journal">Trading Journal</option>
                  <option value="question">Question</option>
                  <option value="achievement">Achievement</option>
                  <option value="general">General</option>
                </select>
              </div>
              {error ? (
                <div className="text-xs text-[#DC4848]">{error}</div>
              ) : null}
              <textarea
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Share your XAUINR analysis, risk lesson, or question..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6EAF0] text-sm focus:outline-none focus:border-[#315FE8]"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={posting || !content.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#315FE8] hover:bg-[#254ED0] disabled:opacity-50 text-white text-xs font-semibold"
                >
                  <Send className="h-3.5 w-3.5" />
                  {posting ? "Publishing..." : "Publish Post"}
                </button>
              </div>
            </form>
          </Card>

          {posts.length === 0 ? (
            <Card>
              <EmptyState
                title="No community posts yet"
                description="Publish the first discussion or trading journal reflection above."
              />
            </Card>
          ) : (
            <div className="space-y-3">
              {posts.map((post) => {
                const prof = Array.isArray(post.profiles)
                  ? post.profiles[0]
                  : post.profiles;
                return (
                  <Card key={post.id} className="p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/profile/${prof?.username ?? "trader"}`}
                          className="font-bold text-sm text-[#172033] hover:text-[#315FE8]"
                        >
                          {prof?.display_name ?? "Trader"}
                        </Link>
                        <span className="text-xs text-[#687386]">
                          @{prof?.username ?? "trader"}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#F1F4F9] text-[11px] font-medium text-[#687386]">
                          {post.category.replaceAll("_", " ")}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#687386]">
                        {formatDateTimeIN(post.created_at)}
                      </span>
                    </div>

                    <p className="text-sm text-[#172033] whitespace-pre-wrap leading-relaxed">
                      {post.content}
                    </p>

                    <div className="flex items-center gap-4 pt-2 border-t border-[#E6EAF0] text-xs text-[#687386]">
                      <button
                        type="button"
                        onClick={() => handleReact(post.id)}
                        className="inline-flex items-center gap-1.5 hover:text-[#DC4848]"
                      >
                        <Heart className="h-3.5 w-3.5" />
                        <span>{post.likes_count}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCommentTarget(
                            commentTarget === post.id ? null : post.id
                          )
                        }
                        className="inline-flex items-center gap-1.5 hover:text-[#315FE8]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>{post.comments_count} Comments</span>
                      </button>
                    </div>

                    {commentTarget === post.id ? (
                      <div className="flex gap-2 pt-2">
                        <input
                          type="text"
                          value={commentText}
                          onChange={(e) => setCommentText(e.target.value)}
                          placeholder="Write a helpful reply..."
                          className="flex-1 px-3 py-1.5 rounded-xl border border-[#E6EAF0] text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleComment(post.id)}
                          className="px-3.5 py-1.5 rounded-xl bg-[#315FE8] text-white text-xs font-semibold"
                        >
                          Reply
                        </button>
                      </div>
                    ) : null}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {tab === "news" ? (
        <div className="space-y-3">
          {news.map((item) => (
            <Card key={item.id} className="p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[#315FE8]/10 text-[#315FE8] text-[11px] font-semibold uppercase">
                  {item.news_type.replaceAll("_", " ")}
                </span>
                <span className="text-[11px] text-[#687386]">
                  {item.is_fictional
                    ? "Fictional Game News"
                    : "Sourced Real-World News"}{" "}
                  • {item.source_label} • {formatDateTimeIN(item.published_at)}
                </span>
              </div>
              <h2 className="font-bold text-base text-[#172033]">{item.title}</h2>
              <p className="text-xs font-medium text-[#687386]">{item.summary}</p>
              <p className="text-xs text-[#172033] leading-relaxed">{item.body}</p>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === "billionaires" ? (
        <div className="space-y-4">
          <ContextDisclaimer text="Rankings reflect in-game statistics only and do not represent real-world wealth." />
          <Card>
          <CardHeader
            title="Billionaires Board (Verified Net Worth)"
            subtitle="Ranked by Total Eligible Assets minus Outstanding Virtual Liabilities"
          />
          <div className="tv-table-wrap">
            <table>
              <thead>
                <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-[#687386]">
                  <th className="px-5 py-3">Rank</th>
                  <th className="px-5 py-3">Player</th>
                  <th className="px-5 py-3">Level</th>
                  <th className="px-5 py-3 text-right">Verified Net Worth</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EAF0] text-sm">
                {billionaires.map((b, idx) => (
                  <tr key={b.user_id} className="hover:bg-[#F7F9FC]">
                    <td className="px-5 py-3 font-mono font-bold text-[#C99B36]">
                      #{idx + 1}
                    </td>
                    <td className="px-5 py-3">
                      <Link
                        href={`/profile/${b.username}`}
                        className="font-semibold text-[#172033] hover:text-[#315FE8]"
                      >
                        {b.display_name}
                      </Link>
                      <div className="text-xs text-[#687386]">@{b.username}</div>
                    </td>
                    <td className="px-5 py-3 text-xs">Lv {b.level}</td>
                    <td className="px-5 py-3 text-right font-mono font-bold text-[#159B62]">
                      {formatINRCompact(b.net_worth)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        </div>
      ) : null}

      {tab === "clubs" ? (
        <div className="grid sm:grid-cols-2 gap-4">
          {clubs.map((c) => (
            <Card key={c.id} className="p-5 flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-bold text-base text-[#172033]">{c.name}</h3>
                <p className="text-xs text-[#687386] mt-1">{c.description}</p>
              </div>
              {c.joined ? (
                <span className="text-xs font-semibold text-[#159B62]">
                  Member
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleJoinClub(c.id)}
                  className="self-start px-4 py-2 rounded-xl bg-[#315FE8] text-white text-xs font-semibold"
                >
                  Join Club
                </button>
              )}
            </Card>
          ))}
        </div>
      ) : null}
    </div>
  );
}
