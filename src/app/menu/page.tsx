import type { Metadata } from "next";
import { query } from "@/db";
import { GuestHub, type GuestMenuPayload } from "@/components/guest/GuestHub";
import { getLoyaltySettings } from "@/lib/loyalty-service";
import type { MenuCategoryDTO, MenuItemDTO, QrCodeDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "CHAR Live Menu & Offers — Chennai Beachfront",
  description:
    "Browse CHAR's live charcoal grill & coastal seafood menu, open your Visits & Offers pass, and share feedback right from your table.",
};

async function loadGuestMenuData(
  tableCode: string | null
): Promise<GuestMenuPayload> {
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
           WHERE UPPER(code) = UPPER($1) AND is_active = TRUE
           LIMIT 1`,
          [tableCode]
        )
      : Promise.resolve({ rows: [] as QrCodeDTO[] }),
  ]);

  const googlePlaceId =
    process.env.GOOGLE_PLACE_ID || "ChIJ_CHAR_CHENNAI_BEACHFRONT_PLACE_ID";

  return {
    brand: {
      name: "CHAR",
      tagline: "Good Food · Sea Views · Sunset Hues",
      location: "Chennai Beachfront",
    },
    table: tableRes.rows[0] || null,
    categories: categoriesRes.rows,
    items: itemsRes.rows,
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
  };
}

export default async function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{ table?: string }>;
}) {
  const params = await searchParams;
  const tableCode = params.table?.trim().toUpperCase() || null;
  const data = await loadGuestMenuData(tableCode);

  return <GuestHub initialData={data} tableCodeParam={tableCode} />;
}
