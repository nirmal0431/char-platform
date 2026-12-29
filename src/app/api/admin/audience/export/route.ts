import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { queryAudienceSegment } from "../route";

function csvEscape(val: unknown): string {
  const str = val === null || val === undefined ? "" : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  const segment = req.nextUrl.searchParams.get("segment") || "all";
  const rows = await queryAudienceSegment(segment);

  const header = [
    "member_code",
    "name",
    "phone_e164",
    "whatsapp_opt_in",
    "opt_in_at",
    "current_visits",
    "total_visits",
    "active_vouchers",
    "next_voucher_expiry",
    "birth_day",
    "birth_month",
    "last_visit_at",
  ];

  const lines = [
    header.join(","),
    ...rows.map((r) =>
      [
        r.member_code,
        r.name || "",
        r.phone_normalized,
        r.whatsapp_opt_in ? "true" : "false",
        r.opt_in_at || "",
        r.current_visits,
        r.total_visits,
        r.active_vouchers_count,
        r.next_voucher_expiry || "",
        r.birth_day ?? "",
        r.birth_month ?? "",
        r.last_visit_at || "",
      ]
        .map(csvEscape)
        .join(",")
    ),
  ];

  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="char-whatsapp-audience-${segment}.csv"`,
    },
  });
}
