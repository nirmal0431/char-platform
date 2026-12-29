import bcrypt from "bcryptjs";
import type { DbQueryable } from "./index";

/**
 * Idempotently seeds CHAR Chennai data for embedded PostgreSQL (PGlite) cold starts
 * when no external DATABASE_URL is mounted yet.
 */
export async function seedEmbeddedDatabase(client: DbQueryable): Promise<void> {
  const existing = await client.query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM users"
  );
  if (Number(existing.rows[0]?.count || 0) > 0) return;

  const adminEmail = process.env.ADMIN_EMAIL || "owner@charchennai.in";
  const adminPassword = process.env.ADMIN_INITIAL_PASSWORD || "CharOwner2026!";
  const staffPin = process.env.STAFF_INITIAL_PIN || "2468";

  const [adminPasswordHash, staffPinHash, eveningPinHash] = await Promise.all([
    bcrypt.hash(adminPassword, 10),
    bcrypt.hash(staffPin, 10),
    bcrypt.hash("7391", 10),
  ]);

  const adminRes = await client.query<{ id: string }>(
    `INSERT INTO users (email, name, role, password_hash, is_active)
     VALUES ($1, 'CHAR Owner', 'admin', $2, TRUE)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [adminEmail, adminPasswordHash]
  );
  const staffRes = await client.query<{ id: string }>(
    `INSERT INTO users (email, name, role, pin_hash, is_active)
     VALUES ('counter@charchennai.in', 'Truck Counter Cashier', 'staff', $1, TRUE)
     ON CONFLICT (email) DO UPDATE SET pin_hash = EXCLUDED.pin_hash
     RETURNING id`,
    [staffPinHash]
  );
  await client.query(
    `INSERT INTO users (email, name, role, pin_hash, is_active)
     VALUES ('sunset-shift@charchennai.in', 'Sunset Shift Staff', 'staff', $1, TRUE)
     ON CONFLICT (email) DO NOTHING`,
    [eveningPinHash]
  );
  const staffId = staffRes.rows[0]?.id || adminRes.rows[0].id;

  const qrDefinitions = [
    { code: "BC-01", zone: "Beach Cushions", label: "Beach Cushion 1" },
    { code: "BC-02", zone: "Beach Cushions", label: "Beach Cushion 2" },
    { code: "BC-03", zone: "Beach Cushions", label: "Beach Cushion 3" },
    { code: "BC-04", zone: "Beach Cushions", label: "Beach Cushion 4" },
    { code: "DT-01", zone: "Dining Tables", label: "Dining Table 1" },
    { code: "DT-02", zone: "Dining Tables", label: "Dining Table 2" },
    { code: "DT-03", zone: "Dining Tables", label: "Dining Table 3" },
    { code: "DT-04", zone: "Dining Tables", label: "Dining Table 4" },
    { code: "DT-05", zone: "Dining Tables", label: "Dining Table 5" },
    { code: "DT-06", zone: "Dining Tables", label: "Dining Table 6" },
    { code: "TC-01", zone: "Truck Counter", label: "Truck Counter Left" },
    { code: "TC-02", zone: "Truck Counter", label: "Truck Counter Pickup" },
  ];

  const qrIdByCode = new Map<string, string>();
  for (const qr of qrDefinitions) {
    const r = await client.query<{ id: string }>(
      `INSERT INTO qr_codes (code, zone, label, is_active)
       VALUES ($1, $2, $3, TRUE)
       ON CONFLICT (code) DO UPDATE SET zone = EXCLUDED.zone, label = EXCLUDED.label
       RETURNING id`,
      [qr.code, qr.zone, qr.label]
    );
    qrIdByCode.set(qr.code, r.rows[0].id);
  }

  await client.query(
    `INSERT INTO loyalty_settings (
      id, program_enabled, visits_required, min_bill_amount, cooldown_hours,
      reward_type, reward_label, reward_cap_amount, voucher_expiry_days,
      valid_days, review_highlight_chips, auto_reply_positive
    ) VALUES (
      1, TRUE, 5, 300.00, 6,
      'free_item', 'Free Sunset Mocktail', NULL, 30,
      ARRAY['mon','tue','wed','thu','fri','sat','sun'],
      ARRAY['Food','Sea View','Service','Ambience','Drinks'],
      TRUE
    ) ON CONFLICT (id) DO NOTHING`
  );

  const categories = [
    { name: "Charcoal Grills", sort: 1 },
    { name: "Coastal Seafood", sort: 2 },
    { name: "Truck Bites", sort: 3 },
    { name: "Sunset Coolers", sort: 4 },
    { name: "Desserts", sort: 5 },
  ];
  const catIdByName = new Map<string, string>();
  for (const c of categories) {
    const r = await client.query<{ id: string }>(
      `INSERT INTO menu_categories (name, sort_order, is_active) VALUES ($1, $2, TRUE) RETURNING id`,
      [c.name, c.sort]
    );
    catIdByName.set(c.name, r.rows[0].id);
  }

  const items = [
    {
      category: "Coastal Seafood",
      name: "Chennai Masala Tiger Prawns",
      description:
        "Jumbo tiger prawns char-grilled over coconut husk embers with crushed black pepper, curry leaf butter, and charred lime.",
      price: 540,
      image: "/images/menu/grilled-prawns.webp",
      dietary: "non_veg",
      special: true,
      available: true,
      sort: 1,
    },
    {
      category: "Coastal Seafood",
      name: "Whole Flame-Charred Red Snapper",
      description:
        "Line-caught ECR red snapper rubbed with roasted Guntur chili masala, served on banana leaf with pickled shallots.",
      price: 680,
      image: "/images/menu/grilled-fish.webp",
      dietary: "non_veg",
      special: true,
      available: true,
      sort: 2,
    },
    {
      category: "Charcoal Grills",
      name: "Smoky Peri-Peri Chicken Skewers",
      description:
        "Flame-seared chicken thighs basted in burnt-orange chili glaze with coastal mint-yogurt dip and charred onions.",
      price: 390,
      image: "/images/menu/peri-peri-chicken.webp",
      dietary: "non_veg",
      special: true,
      available: true,
      sort: 1,
    },
    {
      category: "Charcoal Grills",
      name: "Coastal Malai Paneer Tikka",
      description:
        "Soft artisanal paneer marinated in cardamom cashew cream and mustard seed, charred over open coals with green chutney.",
      price: 340,
      image: "/images/menu/paneer-tikka.webp",
      dietary: "veg",
      special: false,
      available: true,
      sort: 2,
    },
    {
      category: "Truck Bites",
      name: "Crispy Spiced Calamari & Masala Wedges",
      description:
        "Golden-fried squid rings tossed with curry leaves and chili flakes, paired with hand-cut spiced potato wedges and garlic aioli.",
      price: 410,
      image: "/images/menu/calamari-fries.webp",
      dietary: "non_veg",
      special: false,
      available: true,
      sort: 1,
    },
    {
      category: "Truck Bites",
      name: "Charred Corn & Curry-Leaf Loaded Wedges",
      description:
        "Crispy skin-on wedges topped with flame-blistered sweet corn, smoked paprika dust, and cooling coastal herb crema.",
      price: 260,
      image: "/images/menu/calamari-fries.webp",
      dietary: "veg",
      special: false,
      available: false,
      sort: 2,
    },
    {
      category: "Sunset Coolers",
      name: "Sunset Passionfruit & Hibiscus Mocktail",
      description:
        "CHAR signature burnt-orange sunset pour with tangy passionfruit pulp, hibiscus infusion, fresh mint, and sea-salt rim.",
      price: 220,
      image: "/images/menu/sunset-mocktail.webp",
      dietary: "vegan",
      special: true,
      available: true,
      sort: 1,
    },
    {
      category: "Sunset Coolers",
      name: "Tender Coconut & Kaffir Lime Cooler",
      description:
        "Chilled fresh ECR tender coconut water shaken with crushed basil, kaffir lime, and a hint of coastal sea salt.",
      price: 190,
      image: "/images/menu/coconut-cooler.webp",
      dietary: "vegan",
      special: false,
      available: true,
      sort: 2,
    },
    {
      category: "Desserts",
      name: "Toasted Coconut Tres Leches",
      description:
        "Light sponge soaked in tender coconut three-milk blend, crowned with caramelized coconut flakes and roasted mango coulis.",
      price: 290,
      image: "/images/menu/coconut-tres-leches.webp",
      dietary: "egg",
      special: true,
      available: true,
      sort: 1,
    },
  ];

  for (const item of items) {
    await client.query(
      `INSERT INTO menu_items (
        category_id, name, description, price_inr, image_url,
        dietary_tag, is_special, is_available, sort_order
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        catIdByName.get(item.category),
        item.name,
        item.description,
        item.price,
        item.image,
        item.dietary,
        item.special,
        item.available,
        item.sort,
      ]
    );
  }

  const currentMonth = new Date().getMonth() + 1;
  const m1 = await client.query<{ id: string }>(
    `INSERT INTO loyalty_members (
      member_code, phone_normalized, name, birth_day, birth_month,
      current_visits, total_visits, total_vouchers_earned, total_vouchers_redeemed,
      whatsapp_opt_in, opt_in_at, last_visit_at
    ) VALUES (
      'CHAR-9842', '+919840119842', 'Aarav Krishnan', 18, $1,
      4, 9, 1, 0,
      TRUE, NOW() - INTERVAL '18 days', NOW() - INTERVAL '2 days'
    ) RETURNING id`,
    [currentMonth]
  );
  const m2 = await client.query<{ id: string }>(
    `INSERT INTO loyalty_members (
      member_code, phone_normalized, name, birth_day, birth_month,
      current_visits, total_visits, total_vouchers_earned, total_vouchers_redeemed,
      whatsapp_opt_in, opt_in_at, last_visit_at
    ) VALUES (
      'CHAR-4410', '+919840224410', 'Meera Sundaram', 9, $1,
      2, 7, 1, 1,
      TRUE, NOW() - INTERVAL '45 days', NOW() - INTERVAL '34 days'
    ) RETURNING id`,
    [currentMonth]
  );
  const m3 = await client.query<{ id: string }>(
    `INSERT INTO loyalty_members (
      member_code, phone_normalized, name, birth_day, birth_month,
      current_visits, total_visits, total_vouchers_earned, total_vouchers_redeemed,
      whatsapp_opt_in, opt_in_at, last_visit_at
    ) VALUES (
      'CHAR-7721', '+919840337721', 'Karthik Rajan', 24, 7,
      1, 6, 1, 0,
      TRUE, NOW() - INTERVAL '12 days', NOW() - INTERVAL '1 day'
    ) RETURNING id`
  );

  await client.query(
    `INSERT INTO vouchers (member_id, voucher_code, reward_label, status, issued_at, expires_at)
     VALUES ($1, 'CHR-SUN-9842', 'Free Sunset Mocktail', 'active', NOW() - INTERVAL '27 days', NOW() + INTERVAL '3 days')`,
    [m1.rows[0].id]
  );
  await client.query(
    `INSERT INTO vouchers (member_id, voucher_code, reward_label, status, issued_at, expires_at)
     VALUES ($1, 'CHR-SUN-7721', 'Free Sunset Mocktail', 'active', NOW() - INTERVAL '5 days', NOW() + INTERVAL '25 days')`,
    [m3.rows[0].id]
  );
  await client.query(
    `INSERT INTO vouchers (member_id, voucher_code, reward_label, status, issued_at, expires_at, redeemed_at, redeemed_by, bill_no)
     VALUES ($1, 'CHR-SUN-4410', 'Free Sunset Mocktail', 'redeemed', NOW() - INTERVAL '40 days', NOW() - INTERVAL '10 days', NOW() - INTERVAL '34 days', $2, 'CHR-1042')`,
    [m2.rows[0].id, staffId]
  );

  await client.query(
    `INSERT INTO loyalty_events (member_id, event_type, qr_code_id, staff_user_id, bill_no, bill_amount, created_at)
     VALUES
       ($1, 'visit_added', $4, $3, 'CHR-1188', 1120.00, NOW() - INTERVAL '2 days'),
       ($2, 'voucher_redeemed', $5, $3, 'CHR-1042', 890.00, NOW() - INTERVAL '34 days')`,
    [m1.rows[0].id, m2.rows[0].id, staffId, qrIdByCode.get("BC-01"), qrIdByCode.get("DT-02")]
  );

  await client.query(
    `INSERT INTO google_reviews (
      gbp_review_id, reviewer_name, rating, comment, sentiment, topics,
      ai_reply_draft, reply_status, posted_reply, review_created_at, replied_at
    ) VALUES
    (
      'gbp-char-001', 'Ananya Venkatesh', 5,
      'Unbeatable golden-hour vibe on the beach cushions! The Chennai masala tiger prawns and sunset passionfruit mocktail were unreal.',
      'positive', ARRAY['Food','Sea View','Drinks','Ambience'],
      'Thank you so much, Ananya! Nothing beats sunset hour by the waves with fresh prawns off the grill. We cannot wait to welcome you back to the sand soon.',
      'posted',
      'Thank you so much, Ananya! Nothing beats sunset hour by the waves with fresh prawns off the grill. We cannot wait to welcome you back to the sand soon.',
      NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days' + INTERVAL '25 minutes'
    ),
    (
      'gbp-char-003', 'Prashanth Subramanian', 3,
      'Loved the sea breeze and toasted coconut tres leches, though our main grill platter took almost 35 minutes on Saturday evening.',
      'neutral', ARRAY['Wait Time','Food','Sea View'],
      'Hi Prashanth, thank you for sharing this honest note and for enjoying our coconut tres leches by the water. Saturday sunset rush stretched our grill ticket times longer than our standard—we have adjusted prep staffing for peak evenings and hope to serve you much faster next time.',
      'pending', NULL, NOW() - INTERVAL '1 day', NULL
    )`
  );

  await client.query(
    `INSERT INTO private_feedback (
      qr_code_id, guest_name, phone_normalized, category, comments,
      rating_label, status, alert_sent_at, created_at
    ) VALUES (
      $1, 'Rohan Deshmukh', '+919840551234', 'Wait Time',
      'Ordered calamari and prawns 25 mins ago at Beach Cushion 2, still waiting for the grill platter.',
      'Issue', 'open', NOW() - INTERVAL '3 hours', NOW() - INTERVAL '3 hours'
    )`,
    [qrIdByCode.get("BC-02")]
  );

  const codes = ["BC-01", "BC-02", "DT-01", "DT-04", "TC-01"];
  const hours = [17, 18, 18, 19, 19, 20, 21];
  for (let d = 0; d < 5; d++) {
    for (let i = 0; i < hours.length; i++) {
      const code = codes[(d + i) % codes.length];
      const qrId = qrIdByCode.get(code) ?? null;
      const sess = `boot-d${d}-s${i}`;
      await client.query(
        `INSERT INTO analytics_events (event_type, qr_code_id, session_id, metadata, created_at)
         VALUES ('qr_scan', $1, $2, $3::jsonb, ((CURRENT_DATE - $4::int)::timestamp + make_interval(hours => $5::int, mins => 10)) AT TIME ZONE 'Asia/Kolkata'),
                ('menu_view', $1, $2, $3::jsonb, ((CURRENT_DATE - $4::int)::timestamp + make_interval(hours => $5::int, mins => 11)) AT TIME ZONE 'Asia/Kolkata')`,
        [qrId, sess, JSON.stringify({ table: code }), d, hours[i]]
      );
    }
  }
}
