import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Archivo, Rubik_Dirt } from "next/font/google";
import "./globals.css";
import { OpenInBrowser } from "@/components/OpenInBrowser";
import { FeedbackFoot } from "@/components/feedback/FeedbackFoot";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";

const display = Rubik_Dirt({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-rubik-dirt",
  display: "swap",
});

const sans = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TeamIsland",
  description:
    "A reality-show elimination game for your club, your mates or your workmates. Real-world challenges win immunity. The scheming happens in the app.",
  applicationName: "TeamIsland",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "TeamIsland" },
  icons: {
    icon: [
      { url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#120f0b",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU" className={`${display.variable} ${sans.variable}`}>
      <body className="antialiased">
        <OpenInBrowser />
        {children}
        <Suspense fallback={null}>
          <FeedbackFoot />
        </Suspense>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
