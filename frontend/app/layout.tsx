import type { Metadata } from "next";
import "./globals.css";
import ReviewerAuthGuard from "./reviewer-auth-guard";

const siteUrl = "https://operational-genius.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Operational Genius | AI-assisted Logistics Operations",
  description: "A portfolio demo for AI-assisted logistics operations: shipment visibility, a five-role agent workflow, reviewer approvals, audit history, and simulation-only execution.",
  applicationName: "Operational Genius",
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "Operational Genius",
    title: "Operational Genius | AI-assisted Logistics Operations",
    description: "Explore an AI-assisted logistics operations workspace with human approval gates, auditability, and simulation-only execution."
  },
  twitter: {
    card: "summary",
    title: "Operational Genius | AI-assisted Logistics Operations",
    description: "AI-assisted logistics operations with human approvals, audit history, and simulation-only execution."
  },
  robots: { index: true, follow: true }
};

export default function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body><ReviewerAuthGuard>{children}</ReviewerAuthGuard></body>
    </html>
  );
}