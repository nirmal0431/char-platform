import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "CHAR Staff | Counter Scanner & Visits",
  description:
    "Installable cashier counter PWA for CHAR Chennai to scan Member QR codes, credit visits, and redeem vouchers.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "CHAR Staff",
  },
};

export default function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
