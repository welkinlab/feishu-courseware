import type { Metadata } from "next";
import { TooltipProvider } from "@/components/ui/tooltip";
import { loadSiteSettings } from "@/lib/content/site-settings";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { siteName } = await loadSiteSettings();
  return {
    title: {
      default: siteName,
      template: `%s · ${siteName}`,
    },
    description: "课程文章与学习资料",
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" data-scroll-behavior="smooth">
      <body><TooltipProvider>{children}</TooltipProvider></body>
    </html>
  );
}
