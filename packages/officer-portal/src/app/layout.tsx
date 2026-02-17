import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Shikayat — Officer Portal",
  description: "Government officer dashboard for civic complaint management",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
