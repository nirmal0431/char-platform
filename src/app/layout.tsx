import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CHAR — Good Food · Sea Views · Sunset Hues | Chennai Beachfront",
  description:
    "Live beachfront digital menu, coastal offers, and dining hub for CHAR — grill restaurant & food truck in Chennai.",
};

export const viewport: Viewport = {
  themeColor: "#b93815",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${fraunces.variable} ${jakarta.variable}`}>
      <body className="min-h-screen bg-[#ffffff] text-[#1f2937] font-sans antialiased selection:bg-[#fed7aa] selection:text-[#b93815]">
        {children}
      </body>
    </html>
  );
}
