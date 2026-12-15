import { AlertCircle, Inbox, Loader2, ShieldAlert } from "lucide-react";
import { SIMULATION_BADGE_TEXT } from "@/lib/constants";
import type { ReactNode } from "react";

export function SimulationBanner({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`flex items-center gap-2 rounded-xl border border-[#E6EAF0] bg-[#F1F4F9] text-[#687386] ${
        compact ? "px-3 py-1.5 text-[11px]" : "px-4 py-2 text-xs"
      }`}
    >
      <ShieldAlert className="h-3.5 w-3.5 text-[#315FE8] shrink-0" />
      <span>
        <strong className="font-semibold text-[#172033]">India • Virtual INR (₹)</strong>{" "}
        — {SIMULATION_BADGE_TEXT}
      </span>
    </div>
  );
}

export function ContextDisclaimer({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-[#C4912C]/35 bg-[#C4912C]/10 px-3.5 py-2 text-xs font-medium text-[#6E4E0D]">
      <ShieldAlert className="h-3.5 w-3.5 text-[#C4912C] shrink-0" />
      <span>{text}</span>
    </div>
  );
}

export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <Loader2 className="h-6 w-6 animate-spin text-[#315FE8] mb-2" />
      <p className="text-sm text-[#687386]">{label}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
      <div className="h-10 w-10 rounded-full bg-[#F1F4F9] flex items-center justify-center mb-3">
        <Inbox className="h-5 w-5 text-[#687386]" />
      </div>
      <p className="text-sm font-semibold text-[#172033]">{title}</p>
      <p className="text-xs text-[#687386] mt-1 max-w-sm">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-[#DC4848]/30 bg-[#DC4848]/5 p-4 text-sm text-[#DC4848]">
      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
      <div className="flex-1">
        <p className="font-medium">{message}</p>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 text-xs font-semibold underline hover:no-underline"
          >
            Try again
          </button>
        ) : null}
      </div>
    </div>
  );
}
