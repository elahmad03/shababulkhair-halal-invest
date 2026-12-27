import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";

import localFont from "next/font/local";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { StoreProvider } from "@/store/storeProvider";
import { PwaProvider } from "@/components/pwa/PwaProvider";
import { InstallAppBanner } from "@/components/pwa/InstallAppBanner";

const IBMPlexSerif = localFont({
  src: "../../public/fonts/IBMPlexSerif-Regular.ttf",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#4cc157" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0d0d" },
  ],
};

export const metadata: Metadata = {
  applicationName: "Shababul Khair",
  title: {
    default: "Shababulkhair Halal Investment Ltd",
    template: "%s | Shababul Khair",
  },
  description:
    "Shariah-compliant halal investment cooperative — manage investment cycles, wallet deposits, shareholdings, and profit distributions.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Shababul Khair",
  },
  formatDetection: {
    telephone: false,
  },
  openGraph: {
    type: "website",
    siteName: "Shababul Khair",
    title: "Shababulkhair Halal Investment Ltd",
    description:
      "Shariah-compliant halal investment cooperative — earn halal, live halal.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={IBMPlexSerif.className}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <PwaProvider>
            <StoreProvider>{children}</StoreProvider>
            <InstallAppBanner />
          </PwaProvider>
        </ThemeProvider>
        <Toaster />
      </body>
    </html>
  );
}
