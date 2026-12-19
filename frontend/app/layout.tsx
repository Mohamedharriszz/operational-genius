import type { Metadata } from "next";
import "./globals.css";
import ReviewerAuthGuard from "./reviewer-auth-guard";

export const metadata: Metadata = {
  title: "Operational Genius | AI Operations",
  description: "AI-powered enterprise logistics operations platform."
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
