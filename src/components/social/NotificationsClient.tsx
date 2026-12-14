"use client";

import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/StateViews";
import { formatDateTimeIN } from "@/lib/format";

interface NotificationRow {
  id: string;
  notification_type: string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
}

export function NotificationsClient({
  notifications,
}: {
  notifications: NotificationRow[];
}) {
  const router = useRouter();

  async function markAllRead() {
    await fetch("/api/notifications/read", { method: "POST" });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {notifications.some((n) => !n.is_read) ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E6EAF0] hover:border-[#315FE8] text-xs font-semibold text-[#172033]"
          >
            <CheckCheck className="h-4 w-4 text-[#315FE8]" /> Mark all as read
          </button>
        </div>
      ) : null}

      <Card>
        {notifications.length === 0 ? (
          <EmptyState
            title="All caught up"
            description="Notifications for loans, trades, missions, followers, and announcements will appear here."
          />
        ) : (
          <div className="divide-y divide-[#E6EAF0]">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex items-start justify-between gap-4 ${
                  n.is_read ? "bg-white" : "bg-[#315FE8]/[0.03]"
                }`}
              >
                <div className="flex items-start gap-3">
                  <Bell
                    className={`h-4 w-4 mt-0.5 shrink-0 ${
                      n.is_read ? "text-[#687386]" : "text-[#315FE8]"
                    }`}
                  />
                  <div>
                    <div className="text-sm font-semibold text-[#172033]">
                      {n.title}
                    </div>
                    <p className="text-xs text-[#687386] mt-0.5">{n.body}</p>
                  </div>
                </div>
                <span className="text-[11px] text-[#687386] whitespace-nowrap">
                  {formatDateTimeIN(n.created_at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
