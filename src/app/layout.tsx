import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TRADEVERSE — Trade. Learn. Build. Connect. Dominate.",
  description:
    "India-first financial life simulation, trading education, virtual banking, business empire, and social gaming platform.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#F7F9FC] text-[#172033]">
        {children}
      </body>
    </html>
  );
}
