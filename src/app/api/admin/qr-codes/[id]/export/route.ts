import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { query } from "@/db";
import { requireRole } from "@/lib/auth";

let cachedLogoDataUri: string | null = null;
function getLogoDataUri(): string {
  if (cachedLogoDataUri) return cachedLogoDataUri;
  try {
    const iconPath = path.join(process.cwd(), "public", "icons", "icon-192.png");
    const b64 = fs.readFileSync(iconPath).toString("base64");
    cachedLogoDataUri = `data:image/png;base64,${b64}`;
    return cachedLogoDataUri;
  } catch {
    return "";
  }
}

/**
 * Exports print-ready high-DPI PNG (1200x1200) or clean vector SVG QR stickers
 * for table/zone stickers pointing to <origin>/menu?table=<CODE>.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const format = (req.nextUrl.searchParams.get("format") || "png").toLowerCase();

  const res = await query<{ code: string; zone: string; label: string }>(
    `SELECT code, zone, label FROM qr_codes WHERE id = $1`,
    [id]
  );
  const qr = res.rows[0];
  if (!qr) {
    return NextResponse.json({ error: "QR code not found." }, { status: 404 });
  }

  const origin = (
    process.env.NEXT_PUBLIC_APP_URL ||
    req.nextUrl.origin ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const targetUrl = `${origin}/menu?table=${encodeURIComponent(qr.code)}`;

  if (format === "svg") {
    const qrSvg = await QRCode.toString(targetUrl, {
      type: "svg",
      width: 640,
      margin: 2,
      errorCorrectionLevel: "H",
      color: { dark: "#1f2937", light: "#fff7ed" },
    });

    const innerMatch = qrSvg.match(/<svg[^>]*viewBox="([^"]+)"[^>]*>([\s\S]*?)<\/svg>/i);
    const viewBox = innerMatch?.[1] || "0 0 41 41";
    const innerContent = innerMatch?.[2] || "";
    const logoUri = getLogoDataUri();

    const stickerSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1120" viewBox="0 0 900 1120">
  <defs>
    <clipPath id="char-logo-clip"><rect x="74" y="64" width="88" height="88" rx="18"/></clipPath>
  </defs>
  <rect width="900" height="1120" rx="48" fill="#fff7ed" stroke="#fed7aa" stroke-width="8"/>
  <rect x="44" y="44" width="812" height="128" rx="24" fill="#b93815"/>
  ${logoUri ? `<image href="${logoUri}" x="74" y="64" width="88" height="88" clip-path="url(#char-logo-clip)" preserveAspectRatio="xMidYMid slice"/>` : ""}
  <text x="470" y="106" text-anchor="middle" font-family="Georgia, serif" font-size="54" font-weight="700" fill="#ffffff" letter-spacing="8">CHAR</text>
  <text x="470" y="146" text-anchor="middle" font-family="system-ui, sans-serif" font-size="20" fill="#fed7aa" letter-spacing="2">GOOD FOOD · SEA VIEWS · SUNSET HUES</text>
  <rect x="130" y="216" width="640" height="640" rx="28" fill="#ffffff" stroke="#fed7aa" stroke-width="4"/>
  <svg x="160" y="246" width="580" height="580" viewBox="${viewBox}">${innerContent}</svg>
  <text x="450" y="924" text-anchor="middle" font-family="system-ui, sans-serif" font-size="34" font-weight="700" fill="#1f2937">SCAN FOR LIVE MENU &amp; OFFERS</text>
  <rect x="230" y="958" width="440" height="64" rx="32" fill="#f0fdfa" stroke="#99f6e4" stroke-width="3"/>
  <text x="450" y="999" text-anchor="middle" font-family="system-ui, sans-serif" font-size="26" font-weight="700" fill="#0f766e">${qr.label} · ${qr.code}</text>
  <text x="450" y="1070" text-anchor="middle" font-family="system-ui, sans-serif" font-size="20" fill="#4b5563">${qr.zone} · Chennai Beachfront</text>
</svg>`;

    return new NextResponse(stickerSvg, {
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Content-Disposition": `attachment; filename="CHAR-QR-${qr.code}.svg"`,
      },
    });
  }

  // High-DPI 1200px PNG export for crisp physical sticker printing
  const pngBuffer = await QRCode.toBuffer(targetUrl, {
    type: "png",
    width: 1200,
    margin: 3,
    errorCorrectionLevel: "H",
    color: { dark: "#1f2937", light: "#fff7ed" },
  });

  return new NextResponse(new Uint8Array(pngBuffer), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="CHAR-QR-${qr.code}.png"`,
    },
  });
}
