import type { Metadata, Viewport } from "next";
import { Caveat, Figtree, JetBrains_Mono, Sora } from "next/font/google";
import "./globals.css";

const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

// Handwritten accent font ("traced, then inked in").
const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fbf6ef",
};

export const metadata: Metadata = {
  title: "SENTINEL-X · Multi-Stage Attack Detection & Threat Correlation",
  description:
    "Intelligent multi-stage cyberattack detection, cross-system threat correlation, explainable alerts and automated SOAR response.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: browser extensions (e.g. ColorZilla's `cz-shortcut-listen`,
    // Grammarly, dark-mode tools) inject attributes into <html>/<body> before React
    // hydrates. This only silences attribute diffs on these two elements, not their children.
    <html
      lang="en"
      className={`${sora.variable} ${figtree.variable} ${jetbrains.variable} ${caveat.variable} antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-screen text-ink-50" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
