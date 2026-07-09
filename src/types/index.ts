export interface User {
  id: string;
  email: string;
  created_at: string;
}

export interface Couple {
  id: string;
  // legacy user slots (not present on registries)
  user1_id?: string;
  user2_id?: string;
  partner1_name: string;
  partner2_name: string;
  wedding_date?: string | null;
  is_wedding_undecided?: boolean;
  // registries.title replaces registry_name
  registry_name?: string;
  title?: string;
  slug?: string;
  description?: string;
  photo_url?: string;
  is_public?: boolean;
  greeting?: string;
  cover_image_url?: string;
  cover_image_focal_x?: number | null;
  cover_image_focal_y?: number | null;
  cover_image_focal_x_mobile?: number | null;
  cover_image_focal_y_mobile?: number | null;
  cover_image_focal_x_tablet?: number | null;
  cover_image_focal_y_tablet?: number | null;
  // Selected cover layout variant id (e.g. 'hero-left', 'hero-center', ...)
  cover_layout?: string | null;
  // New: base layout id (classic | panel | glass)
  cover_layout_base?: string | null;
  // New: horizontal position (left | center | right)
  cover_layout_hpos?: string | null;
  // New: text alignment (left | center | right)
  cover_layout_talign?: string | null;
  // Vertical position of the overlay content: 'high' | 'middle' | 'low'
  cover_layout_vpos?: string | null;
  // registries.password_hash replaces registry_password
  registry_password?: string | null;
  password_hash?: string | null;
  requiresPassword?: boolean;
  font_id?: string | null;
  overlay_opacity?: number | null;
  overlay_text_color?: string | null;
  // Stripe Connect + payments
  stripe_account_id?: string | null;
  stripe_charges_enabled?: boolean | null;
  stripe_payouts_enabled?: boolean | null;
  stripe_details_submitted?: boolean | null;
  stripe_onboarded_at?: string | null;
  service_fee_mode?: 'guest_pays' | 'owner_pays' | null;
  service_fee_percent?: number | null; // fixed to 3.5 moving forward
  // Thank-you template
  thankyou_title?: string | null;
  thankyou_message?: string | null;
  thankyou_apply_to_all?: boolean | null;
  thankyou_updated_at?: string | null;
  thankyou_image_url?: string | null;
  thankyou_image_focal_x?: number | null;
  thankyou_image_focal_y?: number | null;
  activation_paid_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Gift {
  id: string;
  registry_id: string;
  // New: short, URL-friendly ID for nicer routes
  short_id?: string;
  title: string;
  description?: string;
  price?: number;
  location?: string | null;
  priority: 'low' | 'medium' | 'high';
  image_url?: string;
  store_url?: string;
  is_claimed: boolean;
  is_hidden?: boolean | null; // soft-delete for guests
  claimed_by_name?: string;
  claimed_by_email?: string;
  claimed_at?: string;
  // Payment options
  payment_type?: 'fixed_full' | 'flexible' | 'split' | 'all_or_nothing';
  max_contribution?: number | null; // per-guest cap for flexible
  portion_count?: number | null; // number of slices for split
  portion_amount?: number | null; // amount per slice for split
  hide_progress?: boolean | null; // hide progress for guests
  sort_index?: number | null;
  created_at: string;
  updated_at: string;
}

export interface GiftCategory {
  id: string;
  name: string;
  icon: string;
}

export interface PaymentRecord {
  id: string;
  registry_id: string;
  gift_id?: string | null;
  currency: string; // e.g., 'eur'
  amount: number; // total charged to guest
  base_amount?: number | null; // original gift amount (guest intended)
  fee_amount: number; // platform service fee
  net_amount: number; // amount after platform fee
  service_fee_mode?: 'guest_pays' | 'owner_pays' | null;
  platform_fee_percent?: number | null;
  payment_intent_id?: string | null;
  charge_id?: string | null;
  application_fee_id?: string | null;
  transfer_id?: string | null;
  balance_transaction_id?: string | null;
  transfer_group?: string | null;
  destination_account_id?: string | null;
  payment_method?: string | null; // e.g., 'ideal' | 'card' | 'bancontact'
  status: 'requires_payment_method' | 'requires_confirmation' | 'requires_action' | 'processing' | 'succeeded' | 'canceled' | 'payment_failed' | 'refunded';
  guest_name?: string | null;
  guest_email?: string | null;
  message?: string | null;
  metadata?: Record<string, Json> | null;
  created_at: string;
  updated_at: string;
}

export interface StripeWebhookEvent {
  id: string; // evt_*
  type: string;
  account?: string | null; // acct_*
  payload: Record<string, Json>;
  received_at: string;
  processed_at?: string | null;
  registry_id?: string | null;
}

// Generic JSON type to avoid unsafe `any` in payload-like structures
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json }
  | Json[];
