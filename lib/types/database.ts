export type ListingStatus = "active" | "ended" | "removed" | "unavailable";

export type EnquiryStatus =
  | "new"
  | "reviewing"
  | "awaiting_customer"
  | "in_progress"
  | "completed"
  | "cancelled";

export type PreferredContactMethod = "phone" | "whatsapp" | "email";

export type EmailNotificationStatus = "pending" | "sent" | "failed" | "skipped";

export type EbayEnvironment = "sandbox" | "production";

export type SyncType = "initial" | "manual" | "scheduled";

export type SyncRunStatus = "running" | "success" | "partial" | "failed";

export interface ServiceImage {
  url: string;
  isPrimary?: boolean;
}

export interface ServiceCategoryRow {
  environment:EbayEnvironment;
  id: string;
  ebay_category_id: string;
  name: string;
  slug: string;
  parent_ebay_category_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ServiceRow {
  environment:EbayEnvironment;
  id: string;
  ebay_item_id: string;
  slug: string;
  title: string;
  short_description: string | null;
  description_html: string | null;
  description_text: string | null;
  price_amount: number | null;
  currency: string;
  listing_url: string;
  primary_image_url: string | null;
  images: ServiceImage[];
  category_id: string | null;
  ebay_category_id: string | null;
  ebay_category_name: string | null;
  listing_status: ListingStatus;
  is_active: boolean;
  is_published: boolean;
  publish_block_reasons: string[];
  sync_warnings: string[];
  featured_rank: number | null;
  item_specifics: Record<string, string | string[]>;
  source_payload: Record<string, unknown>;
  source_hash: string | null;
  source_created_at: string | null;
  source_updated_at: string | null;
  last_synced_at: string;
  detail_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Minimal storefront projection matching the public.public_services database view.
 * Excludes raw source_payload, source_hash, raw HTML, item_specifics, search_vector,
 * publish_block_reasons, sync_warnings, and internal sync/audit timestamps.
 */
export interface PublicServiceViewRow {
  last_synced_at:string;
  id: string;
  ebay_item_id: string;
  slug: string;
  title: string;
  short_description: string | null;
  description_text: string | null;
  price_amount: number | null;
  currency: string;
  listing_url: string;
  primary_image_url: string | null;
  images: ServiceImage[];
  category_id: string | null;
  ebay_category_id: string | null;
  ebay_category_name: string | null;
  featured_rank: number | null;
}

export interface ServiceVehicleCompatibilityRow {
  id: string;
  service_id: string;
  make: string;
  model: string | null;
  year_from: number | null;
  year_to: number | null;
  notes: string | null;
  source: string;
  created_at: string;
}

export interface ServicePartNumberRow {
  id: string;
  service_id: string;
  part_number: string;
  normalized_part_number: string;
  source: string;
  created_at: string;
}

export interface EnquiryRow {
  oem_part_number:string|null;
  attachments_ready:boolean;
  notification_attempts:number;
  retry_after:string|null;
  id: string;
  reference_number: string;
  service_id: string | null;
  service_title_snapshot: string | null;
  ebay_item_id: string | null;
  customer_name: string;
  email: string;
  phone: string;
  vehicle_make: string;
  vehicle_model: string;
  vehicle_year: string | null;
  vehicle_registration: string | null;
  fault_description: string;
  preferred_contact_method: PreferredContactMethod;
  preferred_date: string | null;
  preferred_time: string | null;
  enquiry_status: EnquiryStatus;
  internal_notes: string | null;
  email_notification_status: EmailNotificationStatus;
  email_error: string | null;
  source_page: string | null;
  created_at: string;
  updated_at: string;
}

export interface EnquiryAttachmentRow {
  id: string;
  enquiry_id: string;
  storage_bucket: string;
  storage_path: string;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  created_at: string;
}

export interface EbaySyncLogRow {
  id: string;
  sync_type: SyncType;
  environment: EbayEnvironment;
  triggered_by: string | null;
  started_at: string;
  completed_at: string | null;
  status: SyncRunStatus;
  records_received: number;
  records_created: number;
  records_updated: number;
  records_deactivated: number;
  error_summary: string | null;
  metadata: Record<string, unknown>;
}

export interface EbayOAuthCredentialRow {
  environment: EbayEnvironment;
  access_token_encrypted: string;
  access_token_expires_at: string;
  refresh_token_encrypted: string;
  refresh_token_expires_at: string | null;
  encryption_key_version: number;
  ebay_user_id: string | null;
  updated_at: string;
}

export interface EbayConnectionStatusRow {
  environment: EbayEnvironment;
  is_connected: boolean;
  ebay_seller_username: string | null;
  token_expires_at: string | null;
  refresh_token_expires_at: string | null;
  last_connected_at: string | null;
  last_successful_sync_at: string | null;
  last_sync_status: SyncRunStatus | null;
  last_error: string | null;
  updated_at: string;
}

export interface AdminProfileRow {
  user_id: string;
  email: string;
  display_name: string | null;
  role: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PublicServiceSummary {
  id: string;
  ebay_item_id: string;
  slug: string;
  title: string;
  short_description: string | null;
  price_amount: number | null;
  currency: string;
  listing_url: string;
  primary_image_url: string | null;
  ebay_category_name: string | null;
  featured_rank: number | null;
  vehicle_makes: string[];
  part_numbers: string[];
}

export interface PublicServiceDetail extends PublicServiceSummary {
  sanitized_description_html: string | null;
  description_text: string | null;
  images: ServiceImage[];
  item_specifics: Record<string, string | string[]>;
  compatibility: ServiceVehicleCompatibilityRow[];
  part_numbers_detail: ServicePartNumberRow[];
}
