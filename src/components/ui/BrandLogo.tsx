import Image from "next/image";
import { cn } from "@/lib/format";

export function BrandLogo({
  size = 36,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <Image
      src="/logo.jpg"
      alt="TRADEVERSE Logo"
      width={size}
      height={size}
      priority
      className={cn(
        "rounded-xl object-cover shrink-0 shadow-xs border border-[#E4E9F2]",
        className
      )}
    />
  );
}
