import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Navbar } from "@/components/ui/navbar";
import ReactQueryProvider from "@/lib/ReactQueryProvider";
import Footer from "@/components/Footer";
import { AuthProvider } from "@/context/AuthContext";
import { Toaster } from "@/components/ui/sonner";
import { SupportModal } from "@/components/SupportModal";
import RegisterServiceWorker from "@/components/common/RegisterServiceWorker";
import BottomNav from "@/components/common/BottomNav";

// import PageTransition from "@/components/PageTransition";

export const metadata: Metadata = {
  title: {
    default: "SlashVerse",
    template: "%s | SlashVerse",
  },
  description: "Movie app by Slash",
  manifest: "/manifest.webmanifest",
  applicationName: "SlashVerse",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "SlashVerse",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        {/* Preload font utama (LCP text) — next/font gagal emit preload di Next 15.1.9 */}
        <link
          rel="preload"
          href="/fonts/GeistVF.woff"
          as="font"
          type="font/woff"
          crossOrigin="anonymous"
        />
        {/* Preconnect ke origin paling sering dihit (image CDN TMDB & video providers) */}
        <link
          rel="preconnect"
          href="https://image.tmdb.org"
          crossOrigin="anonymous"
        />
        <link rel="dns-prefetch" href="https://vidlink.pro" />
        <link rel="dns-prefetch" href="https://vidsrc.cc" />
        <link rel="dns-prefetch" href="https://player.videasy.net" />
        <link rel="dns-prefetch" href="https://vidsrc.to" />
        {/* PWA */}
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
      </head>
      <body
        className={`antialiased bg-black text-green-100 tracking-tight`}
      >
        <ReactQueryProvider>
          <AuthProvider>
            <Navbar />
            {/*<PageTransition>*/}
            {children}
            <Toaster />
            <SupportModal />
            <RegisterServiceWorker />
            <BottomNav />

            {/*</PageTransition>*/}
            <Footer />
          </AuthProvider>
        </ReactQueryProvider>
      </body>
    </html>
  );
}
