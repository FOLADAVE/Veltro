import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Veltro — Business management for freelancers",
    template: "%s | Veltro",
  },
  description: "Veltro helps Nigerian freelancers and creative agencies manage clients, projects, invoices, and revenue in one clean dashboard.",
  keywords: ["freelance business management", "client management", "invoicing", "project tracking", "freelancers", "creative agencies", "Nigeria", "Veltro"],
  authors: [{ name: "Folarin Obajenihi", url: "https://github.com/FOLADAVE" }],
  creator: "Folarin Dave",
  metadataBase: new URL("https://veltro-plum.vercel.app"),
  openGraph: {
    title: "Veltro — Business management for freelancers",
    description: "Manage clients, projects, invoices, and revenue in one clean dashboard.",
    url: "https://veltro-plum.vercel.app",
    siteName: "Veltro",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Veltro — Business management for freelancers",
    description: "Manage clients, projects, invoices, and revenue in one clean dashboard.",
    creator: "@FOLADAVE",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}