import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "DefWorker: website monitoring for web agencies",
  description: "Uptime, SSL and speed checks for every client site, with alerts and a weekly report in your agency's colours.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
