-- Phase 1: Initial KG Auto Electronics Marketplace, Enquiry, eBay Sync & Admin Schema
-- Non-destructive, idempotent migration for existing project rslsskcftspkmtncbual (Postgres 17)

-- ---------------------------------------------------------------------------
-- 1. Shared updated_at trigger helper (SECURITY INVOKER, locked search_path)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- 2. Service Categories (derived strictly from eBay PrimaryCategory metadata)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.service_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ebay_category_id text NOT NULL UNIQUE,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  parent_ebay_category_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE TRIGGER set_service_categories_updated_at
  BEFORE UPDATE ON public.service_categories
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Services (synchronized eBay Seller Hub catalogue; no manual service CMS)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ebay_item_id text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  short_description text,
  description_html text,
  description_text text,
  price_amount numeric(12, 2),
  currency text NOT NULL DEFAULT 'GBP' CHECK (char_length(currency) = 3),
  listing_url text NOT NULL,
  primary_image_url text,
  images jsonb NOT NULL DEFAULT '[]'::jsonb,
  category_id uuid REFERENCES public.service_categories(id) ON DELETE SET NULL,
  ebay_category_id text,
  ebay_category_name text,
  listing_status text NOT NULL DEFAULT 'active'
    CHECK (listing_status IN ('active', 'ended', 'removed', 'unavailable')),
  is_active boolean NOT NULL DEFAULT true,
  is_published boolean NOT NULL DEFAULT false,
  publish_block_reasons jsonb NOT NULL DEFAULT '[]'::jsonb,
  sync_warnings jsonb NOT NULL DEFAULT '[]'::jsonb,
  featured_rank integer,
  item_specifics jsonb NOT NULL DEFAULT '{}'::jsonb,
  source_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  source_hash text,
  source_created_at timestamptz,
  source_updated_at timestamptz,
  last_synced_at timestamptz NOT NULL DEFAULT now(),
  detail_synced_at timestamptz,
  search_vector tsvector GENERATED ALWAYS AS (
    to_tsvector(
      'english',
      coalesce(title, '') || ' ' ||
      coalesce(short_description, '') || ' ' ||
      coalesce(ebay_category_name, '')
    )
  ) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS services_category_id_idx
  ON public.services (category_id);

CREATE INDEX IF NOT EXISTS services_active_published_idx
  ON public.services (is_active, is_published, featured_rank NULLS LAST, updated_at DESC);

CREATE INDEX IF NOT EXISTS services_search_vector_idx
  ON public.services USING gin (search_vector);

CREATE OR REPLACE TRIGGER set_services_updated_at
  BEFORE UPDATE ON public.services
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Minimal safe storefront view (excludes source_payload, source_hash, raw HTML,
-- item_specifics, search_vector, diagnostics, and internal sync/audit timestamps)
CREATE OR REPLACE VIEW public.public_services
WITH (security_invoker = true)
AS
SELECT
  id,
  ebay_item_id,
  slug,
  title,
  short_description,
  description_text,
  price_amount,
  currency,
  listing_url,
  primary_image_url,
  images,
  category_id,
  ebay_category_id,
  ebay_category_name,
  featured_rank
FROM public.services
WHERE is_active = true
  AND is_published = true;

-- ---------------------------------------------------------------------------
-- 4. Service Vehicle Compatibility (verified eBay fitment / ItemSpecifics only)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.service_vehicle_compatibility (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  make text NOT NULL,
  model text,
  year_from integer,
  year_to integer,
  notes text,
  source text NOT NULL DEFAULT 'ebay_compatibility_list',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS service_vehicle_compatibility_service_id_idx
  ON public.service_vehicle_compatibility (service_id);

CREATE INDEX IF NOT EXISTS service_vehicle_compatibility_make_model_idx
  ON public.service_vehicle_compatibility (lower(make), lower(coalesce(model, '')));

-- ---------------------------------------------------------------------------
-- 5. Service Part Numbers (verified OEM / MPN numbers from eBay source data)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.service_part_numbers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  part_number text NOT NULL,
  normalized_part_number text NOT NULL,
  source text NOT NULL DEFAULT 'ebay_item_specifics',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS service_part_numbers_unique_idx
  ON public.service_part_numbers (service_id, normalized_part_number);

CREATE INDEX IF NOT EXISTS service_part_numbers_normalized_idx
  ON public.service_part_numbers (normalized_part_number);

-- ---------------------------------------------------------------------------
-- 6. Admin Profiles (authorized internal operations dashboard users)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  display_name text,
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'owner')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE TRIGGER set_admin_profiles_updated_at
  BEFORE UPDATE ON public.admin_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 7. Enquiries (persisted repair enquiries; preserved even if eBay item ends)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_number text NOT NULL UNIQUE,
  service_id uuid REFERENCES public.services(id) ON DELETE SET NULL,
  service_title_snapshot text,
  ebay_item_id text,
  customer_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  vehicle_make text NOT NULL,
  vehicle_model text NOT NULL,
  vehicle_year text,
  vehicle_registration text,
  fault_description text NOT NULL,
  preferred_contact_method text NOT NULL DEFAULT 'phone'
    CHECK (preferred_contact_method IN ('phone', 'whatsapp', 'email')),
  preferred_date text,
  preferred_time text,
  enquiry_status text NOT NULL DEFAULT 'new'
    CHECK (enquiry_status IN ('new', 'reviewing', 'awaiting_customer', 'in_progress', 'completed', 'cancelled')),
  internal_notes text,
  email_notification_status text NOT NULL DEFAULT 'pending'
    CHECK (email_notification_status IN ('pending', 'sent', 'failed', 'skipped')),
  email_error text,
  source_page text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS enquiries_service_id_idx
  ON public.enquiries (service_id);

CREATE INDEX IF NOT EXISTS enquiries_status_created_at_idx
  ON public.enquiries (enquiry_status, created_at DESC);

CREATE INDEX IF NOT EXISTS enquiries_created_at_idx
  ON public.enquiries (created_at DESC);

CREATE OR REPLACE TRIGGER set_enquiries_updated_at
  BEFORE UPDATE ON public.enquiries
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 8. Enquiry Attachments (private metadata referencing private Storage bucket)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.enquiry_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id uuid NOT NULL REFERENCES public.enquiries(id) ON DELETE CASCADE,
  storage_bucket text NOT NULL DEFAULT 'enquiry-attachments',
  storage_path text NOT NULL UNIQUE,
  original_filename text NOT NULL,
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'application/pdf')),
  file_size_bytes integer NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 5242880),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS enquiry_attachments_enquiry_id_idx
  ON public.enquiry_attachments (enquiry_id);

-- ---------------------------------------------------------------------------
-- 9. eBay Sync Logs (operational audit history)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ebay_sync_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_type text NOT NULL CHECK (sync_type IN ('initial', 'manual', 'scheduled')),
  environment text NOT NULL CHECK (environment IN ('sandbox', 'production')),
  triggered_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  status text NOT NULL DEFAULT 'running'
    CHECK (status IN ('running', 'success', 'partial', 'failed')),
  records_received integer NOT NULL DEFAULT 0,
  records_created integer NOT NULL DEFAULT 0,
  records_updated integer NOT NULL DEFAULT 0,
  records_deactivated integer NOT NULL DEFAULT 0,
  error_summary text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS ebay_sync_logs_env_started_idx
  ON public.ebay_sync_logs (environment, started_at DESC);

CREATE INDEX IF NOT EXISTS ebay_sync_logs_triggered_by_idx
  ON public.ebay_sync_logs (triggered_by);

-- ---------------------------------------------------------------------------
-- 10. eBay OAuth Credentials (strictly server-side / service_role only; AES-256-GCM encrypted)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ebay_oauth_credentials (
  environment text PRIMARY KEY CHECK (environment IN ('sandbox', 'production')),
  access_token_encrypted text NOT NULL,
  access_token_expires_at timestamptz NOT NULL,
  refresh_token_encrypted text NOT NULL,
  refresh_token_expires_at timestamptz,
  encryption_key_version integer NOT NULL DEFAULT 1,
  ebay_user_id text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE TRIGGER set_ebay_oauth_credentials_updated_at
  BEFORE UPDATE ON public.ebay_oauth_credentials
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 11. eBay Connection Status (safe summary for internal operations dashboard)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ebay_connection_status (
  environment text PRIMARY KEY CHECK (environment IN ('sandbox', 'production')),
  is_connected boolean NOT NULL DEFAULT false,
  ebay_seller_username text,
  token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  last_connected_at timestamptz,
  last_successful_sync_at timestamptz,
  last_sync_status text CHECK (last_sync_status IN ('running', 'success', 'partial', 'failed')),
  last_error text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE TRIGGER set_ebay_connection_status_updated_at
  BEFORE UPDATE ON public.ebay_connection_status
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.ebay_connection_status (environment, is_connected)
VALUES ('sandbox', false), ('production', false)
ON CONFLICT (environment) DO NOTHING;
