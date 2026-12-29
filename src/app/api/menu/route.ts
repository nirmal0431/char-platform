import { NextRequest, NextResponse } from "next/server";
import { query } from "@/db";
import { getLoyaltySettings } from "@/lib/loyalty-service";
import type { MenuCategoryDTO, MenuItemDTO, QrCodeDTO } from "@/lib/types";

export async function GET(req: NextRequest) {
  try {
    const tableCode = req.nextUrl.searchParams.get("table")?.trim().toUpperCase();

    const [categoriesRes, itemsRes, settings, tableRes] = await Promise.all([
      query<MenuCategoryDTO>(
        `SELECT id, name, sort_order, is_active
         FROM menu_categories
         WHERE is_active = TRUE
         ORDER BY sort_order ASC, name ASC`
      ),
      query<MenuItemDTO>(
        `SELECT mi.id, mi.category_id, mc.name AS category_name,
                mi.name, mi.description, mi.price_inr::float AS price_inr,
                mi.image_url, mi.dietary_tag, mi.is_special, mi.is_available,
                mi.sort_order, mi.updated_at
         FROM menu_items mi
         JOIN menu_categories mc ON mc.id = mi.category_id
         WHERE mc.is_active = TRUE
         ORDER BY mi.is_special DESC, mc.sort_order ASC, mi.sort_order ASC, mi.name ASC`
      ),
      getLoyaltySettings(),
      tableCode
        ? query<QrCodeDTO>(
            `SELECT id, code, zone, label, is_active, created_at
             FROM qr_codes
             WHERE UPPER(code) = $1 AND is_active = TRUE
             LIMIT 1`,
            [tableCode]
          )
        : Promise.resolve({ rows: [] as QrCodeDTO[] }),
    ]);

    const googlePlaceId =
      process.env.GOOGLE_PLACE_ID || "ChIJ_CHAR_CHENNAI_BEACHFRONT_PLACE_ID";

    const response = NextResponse.json({
      brand: {
        name: "CHAR",
        tagline: "Good Food · Sea Views · Sunset Hues",
        location: "Chennai Beachfront",
      },
      table: tableRes.rows[0] || null,
      categories: categoriesRes.rows,
      items: itemsRes.rows,
      specials: itemsRes.rows.filter((i) => i.is_special && i.is_available),
      loyalty: {
        program_enabled: settings.program_enabled,
        visits_required: settings.visits_required,
        min_bill_amount: settings.min_bill_amount,
        reward_label: settings.reward_label,
        valid_days: settings.valid_days,
      },
      reviews: {
        google_place_id: googlePlaceId,
        write_review_url: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(googlePlaceId)}`,
        highlight_chips: settings.review_highlight_chips || [
          "Food",
          "Sea View",
          "Service",
          "Ambience",
          "Drinks",
        ],
      },
    });

    // Aggressive edge caching for Cloudflare CDN; instantly invalidated via Cloudflare Cache Purge API on /admin menu saves
    response.headers.set(
      "Cache-Control",
      "public, max-age=15, s-maxage=300, stale-while-revalidate=60"
    );
    response.headers.set("CDN-Cache-Control", "public, max-age=300");
    return response;
  } catch (err) {
    console.error("[GET /api/menu]", err);
    return NextResponse.json(
      { error: "Unable to load menu right now." },
      { status: 500 }
    );
  }
}
