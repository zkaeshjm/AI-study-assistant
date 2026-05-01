import type { Metadata } from "next";
import { DM_Sans, Noto_Naskh_Arabic, Space_Grotesk } from "next/font/google";

import { AppShell } from "@/components/AppShell";

import "./globals.css";

const displayFont = Space_Grotesk({ subsets: ["latin"], variable: "--font-display" });
const bodyFont = DM_Sans({ subsets: ["latin"], variable: "--font-body" });
const urduFont = Noto_Naskh_Arabic({ subsets: ["arabic"], variable: "--font-urdu" });

export const metadata: Metadata = {
  title: "AI Study Assistant",
  description: "Open-source hybrid LLM study assistant with Next.js, FastAPI, NVIDIA NIM, Ollama, PostgreSQL, and FAISS.",
  icons: {
    icon: "/icon.svg",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${displayFont.variable} ${bodyFont.variable} ${urduFont.variable} antialiased`}>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
