import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ca } from "@/i18n/ca";
import "./globals.css";

// Fonts are self-hosted (@fontsource) instead of next/font/google: the Google
// loader fetches CSS at build time and crashed the Vercel build.
// Display heading font (uppercase, condensed) — matches the prototype's Anton.
const anton = localFont({
  src: "../../node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2",
  weight: "400",
  variable: "--font-anton",
  display: "swap",
});

// Body font.
const figtree = localFont({
  src: [
    { path: "../../node_modules/@fontsource/figtree/files/figtree-latin-400-normal.woff2", weight: "400" },
    { path: "../../node_modules/@fontsource/figtree/files/figtree-latin-600-normal.woff2", weight: "600" },
    { path: "../../node_modules/@fontsource/figtree/files/figtree-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-figtree",
  display: "swap",
});

export const metadata: Metadata = {
  title: ca.app.name,
  description: ca.app.tagline,
  appleWebApp: {
    capable: true,
    title: "Diables",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
  icons: {
    icon: "/icon.png",
    apple: "/icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#3a0b0a",
  viewportFit: "cover",
  // Android Chrome: shrink the layout viewport (and so dvh) when the keyboard
  // opens, so modal inputs stay visible. iOS ignores this.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ca" className={`${anton.variable} ${figtree.variable}`}>
      <body>{children}</body>
    </html>
  );
}
