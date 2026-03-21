import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "School of Phish",
  description: "See what scammers already know about you. Train your family to recognize phishing attacks.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
