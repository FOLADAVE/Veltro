import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import ServiceWorkerRegistration from "../components/ServiceWorkerRegistration";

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
  metadataBase: new URL("https://www.getveltro.com.ng"),
  applicationName: "Veltro",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Veltro",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "Veltro — Business management for freelancers",
    description: "Manage clients, projects, invoices, and revenue in one clean dashboard.",
    url: "https://www.getveltro.com.ng",
    siteName: "Veltro",
    type: "website",
    locale: "en_US",
    images: [
      {
        url: "/opengraph-image.png",
        width: 1200,
        height: 630,
        alt: "Veltro — Business management for freelancers",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Veltro — Business management for freelancers",
    description: "Manage clients, projects, invoices, and revenue in one clean dashboard.",
    creator: "@FOLADAVE",
    images: ["/opengraph-image.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#4f46e5",
  colorScheme: "dark",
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
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "Veltro",
              url: "https://www.getveltro.com.ng/",
            }),
          }}
        />
        {children}
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}