import type { Metadata, Viewport } from "next";
import { Archivo, Space_Mono } from "next/font/google";
import "./globals.css";
import "./radar-field.css";
import "./tv.css";
import { LiveSiteOverrides } from "@/components/LiveSiteOverrides";
import { ServiceWorkerRegistration } from "@/components/ServiceWorkerRegistration";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";
import { MetricoolTracker } from "@/components/MetricoolTracker";
import { TVNavigation } from "@/components/TVNavigation";
import { RadarMolecularBackground } from "@/components/marketing/RadarMolecularBackground";
import { StructuredData, organizationStructuredData, websiteStructuredDataGraph } from "@/components/StructuredData";
import { DEFAULT_SOCIAL_IMAGE, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/seo";

const archivo = Archivo({
  variable: "--font-grotesk",
  subsets: ["latin"],
  axes: ["wdth"],
});

const spaceMono = Space_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
  verification: {
    ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } : {}),
    other: {
      "msvalidate.01": "54BB84D704A1BDFF8EFF649929A55631",
      "facebook-domain-verification": "jjstvw3kqp2ozxgeq3p3o151ys9cyy",
    },
  },
  openGraph: { type: "website", locale: "en_NG", siteName: SITE_NAME, title: SITE_NAME, description: SITE_DESCRIPTION, url: SITE_URL, images: [{ url: `${SITE_URL}${DEFAULT_SOCIAL_IMAGE}`, width: 1200, height: 630, type: "image/png", alt: "RADARCharts global music and culture card" }] },
  twitter: { card: "summary_large_image", site: "@radarcharts", creator: "@radarcharts", images: [`${SITE_URL}${DEFAULT_SOCIAL_IMAGE}`] },
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#050505",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${spaceMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-transparent text-foreground">
        <RadarMolecularBackground />
        <div className="relative z-[1] flex min-h-full flex-1 flex-col">
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-flare focus:px-4 focus:py-3 focus:font-mono focus:text-xs focus:font-bold focus:text-flare-foreground">Skip to content</a>
        <StructuredData data={organizationStructuredData} />
        <StructuredData data={websiteStructuredDataGraph} />
        <LiveSiteOverrides />
        <ServiceWorkerRegistration />
        <TVNavigation />
        <GoogleAnalytics />
        <MetricoolTracker />
        {children}
        </div>
      </body>
    </html>
  );
}
