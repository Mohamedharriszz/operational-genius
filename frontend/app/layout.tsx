import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Operational Genius | AI Operations",
  description: "AI-powered enterprise logistics operations platform."
};

export default function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
