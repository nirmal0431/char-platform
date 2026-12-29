export type UserRole = "admin" | "staff";
export type SeatingZone = "Beach Cushions" | "Dining Tables" | "Truck Counter";
export type DietaryTag = "veg" | "non_veg" | "vegan" | "egg";
export type RewardType = "free_item" | "percent_off" | "flat_off";
export type VoucherStatus = "active" | "redeemed" | "expired";
export type FeedbackStatus = "open" | "in_progress" | "resolved";
export type ReviewReplyStatus = "pending" | "approved" | "posted" | "skipped";

export const SEATING_ZONES: SeatingZone[] = [
  "Beach Cushions",
  "Dining Tables",
  "Truck Counter",
];

export interface AuthSession {
  userId: string;
  name: string;
  email: string | null;
  role: UserRole;
}

export interface MenuCategoryDTO {
  id: string;
  name: string;
  sort_order: number;
  is_active: boolean;
}

export interface MenuItemDTO {
  id: string;
  category_id: string;
  category_name?: string;
  name: string;
  description: string | null;
  price_inr: number;
  image_url: string | null;
  dietary_tag: DietaryTag | null;
  is_special: boolean;
  is_available: boolean;
  sort_order: number;
  updated_at: string;
}

export interface QrCodeDTO {
  id: string;
  code: string;
  zone: SeatingZone;
  label: string;
  is_active: boolean;
  created_at: string;
}

export interface LoyaltySettingsDTO {
  id: number;
  program_enabled: boolean;
  visits_required: number;
  min_bill_amount: number;
  cooldown_hours: number;
  reward_type: RewardType;
  reward_label: string;
  reward_cap_amount: number | null;
  voucher_expiry_days: number;
  valid_days: string[];
  review_highlight_chips: string[];
  auto_reply_positive: boolean;
  updated_at: string;
}

export interface VoucherDTO {
  id: string;
  member_id: string;
  voucher_code: string;
  reward_label: string;
  status: VoucherStatus;
  issued_at: string;
  expires_at: string;
  redeemed_at: string | null;
  redeemed_by: string | null;
  bill_no: string | null;
}

export interface MemberCardDTO {
  id: string;
  member_code: string;
  masked_phone: string;
  name: string | null;
  birth_day: number | null;
  birth_month: number | null;
  current_visits: number;
  total_visits: number;
  total_vouchers_earned: number;
  total_vouchers_redeemed: number;
  whatsapp_opt_in: boolean;
  opt_in_at: string | null;
  last_visit_at: string | null;
  created_at: string;
  vouchers: VoucherDTO[];
  cooldown?: {
    eligible: boolean;
    next_eligible_at: string | null;
    remaining_minutes: number;
  };
  settings: {
    program_enabled: boolean;
    visits_required: number;
    min_bill_amount: number;
    cooldown_hours: number;
    reward_label: string;
    valid_days: string[];
  };
}
