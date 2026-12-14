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
        "bg-white border border-[#E6EAF0] rounded-2xl shadow-[0_1px_2px_rgba(23,32,51,0.03)] hover:shadow-[0_4px_12px_rgba(23,32,51,0.05)] transition-shadow duration-200",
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
        "flex items-start justify-between gap-4 px-5 py-4 border-b border-[#E6EAF0]",
        className
      )}
    >
      <div>
        <h2 className="text-[15px] font-bold tracking-tight text-[#172033]">
          {title}
        </h2>
        {subtitle ? (
          <p className="text-xs text-[#687386] mt-0.5">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
