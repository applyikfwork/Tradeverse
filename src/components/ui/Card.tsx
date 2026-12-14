import { cn } from "@/lib/format";
import type { ReactNode } from "react";

export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "bg-white border border-[#E4E9F2] rounded-2xl shadow-[0_1px_3px_rgba(17,24,39,0.03),0_6px_18px_rgba(17,24,39,0.02)] hover:shadow-[0_4px_16px_rgba(17,24,39,0.06)] transition-shadow duration-200",
        className
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-4 px-5 py-4 border-b border-[#E4E9F2]",
        className
      )}
    >
      <div>
        <h2 className="text-[15px] font-bold tracking-tight text-[#111827]">
          {title}
        </h2>
        {subtitle ? (
          <p className="text-xs text-[#5B667A] mt-0.5">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
