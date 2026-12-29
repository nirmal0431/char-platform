import type { Metadata } from "next";
import { AdminApp } from "@/components/admin/AdminApp";

export const metadata: Metadata = {
  title: "CHAR Owner Dashboard — Menu, Offers, AI Reviews & Analytics",
  description:
    "Owner operations console for CHAR Chennai Beachfront — live menu CMS, QR stickers, loyalty rules, AI Google review replies, private feedback, and IST analytics.",
};

export default function AdminPage() {
  return <AdminApp />;
}
