import type { Metadata } from "next";
import { Geist_Mono, Schibsted_Grotesk } from "next/font/google";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/public.css";
import "./styles/landing.css";
import "./styles/landing-art.css";
import "./styles/dashboard.css";
import "./styles/site-table.css";
import "./styles/status-page.css";

// next/font downloads the files at build time, so visitors' browsers never call Google.
const text = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-text", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "DefWorker: website monitoring for web agencies",
  description: "Watches every client site an agency looks after and alerts the team by email and Telegram when one goes down.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${text.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
