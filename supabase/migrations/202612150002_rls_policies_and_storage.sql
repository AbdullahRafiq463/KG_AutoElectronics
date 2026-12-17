-- Phase 1: Least-Privilege Grants, Explicit service_role Grants, RLS Policies & Private Storage Bucket
-- Non-destructive, idempotent migration for existing project rslsskcftspkmtncbual

-- ---------------------------------------------------------------------------
-- 1. Enable RLS on all new public tables
-- ---------------------------------------------------------------------------
ALTER TABLE public.service_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_vehicle_compatibility ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_part_numbers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiry_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ebay_sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ebay_oauth_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ebay_connection_status ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- 2. Revoke overly broad defaults & apply least-privilege table/column grants
-- ---------------------------------------------------------------------------
REVOKE ALL ON TABLE
  public.service_categories,
  public.services,
  public.service_vehicle_compatibility,
  public.service_part_numbers,
  public.admin_profiles,
  public.enquiries,
  public.enquiry_attachments,
  public.ebay_sync_logs,
  public.ebay_oauth_credentials,
  public.ebay_connection_status,
  public.public_services
FROM PUBLIC, anon, authenticated;

-- Explicit server-side service_role privileges (do not rely on implicit defaults)
GRANT ALL PRIVILEGES ON TABLE
  public.service_categories,
  public.services,
  public.service_vehicle_compatibility,
  public.service_part_numbers,
  public.admin_profiles,
  public.enquiries,
  public.enquiry_attachments,
  public.ebay_sync_logs,
  public.ebay_oauth_credentials,
  public.ebay_connection_status,
  public.public_services
TO service_role;

GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON FUNCTION public.set_updated_at() TO service_role;

-- Public catalogue read access: prefer public.public_services view as the
-- storefront interface; direct public.services grants are strictly limited to
-- the exact safe storefront columns needed by the security_invoker view & RLS.
GRANT SELECT ON TABLE
  public.service_categories,
  public.service_vehicle_compatibility,
  public.service_part_numbers,
  public.public_services
TO anon, authenticated;

GRANT SELECT (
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
  featured_rank,
  is_active,
  is_published
) ON TABLE public.services TO anon, authenticated;

-- Authenticated admin read/update access (filtered further by RLS)
GRANT SELECT ON TABLE
  public.admin_profiles,
  public.enquiry_attachments,
  public.ebay_sync_logs,
  public.ebay_connection_status
TO authenticated;

GRANT SELECT ON TABLE public.enquiries TO authenticated;
GRANT UPDATE (enquiry_status, internal_notes) ON TABLE public.enquiries TO authenticated;

-- Note: public.ebay_oauth_credentials has ZERO grants and ZERO policies for
-- anon/authenticated. Only service_role (server-side backend) may access it.

-- ---------------------------------------------------------------------------
-- 3. Public Catalogue Policies (idempotent; active & published listings only)
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'service_categories'
      AND policyname = 'Public reads categories with published services'
  ) THEN
    CREATE POLICY "Public reads categories with published services"
      ON public.service_categories
      FOR SELECT
      TO anon, authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.services s
          WHERE s.category_id = service_categories.id
            AND s.is_active = true
            AND s.is_published = true
        )
        OR EXISTS (
          SELECT 1
          FROM public.admin_profiles ap
          WHERE ap.user_id = (SELECT auth.uid())
            AND ap.is_active = true
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'services'
      AND policyname = 'Public reads active published services'
  ) THEN
    CREATE POLICY "Public reads active published services"
      ON public.services
      FOR SELECT
      TO anon, authenticated
      USING (
        (is_active = true AND is_published = true)
        OR EXISTS (
          SELECT 1
          FROM public.admin_profiles ap
          WHERE ap.user_id = (SELECT auth.uid())
            AND ap.is_active = true
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'service_vehicle_compatibility'
      AND policyname = 'Public reads compatibility for published services'
  ) THEN
    CREATE POLICY "Public reads compatibility for published services"
      ON public.service_vehicle_compatibility
      FOR SELECT
      TO anon, authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.services s
          WHERE s.id = service_vehicle_compatibility.service_id
            AND s.is_active = true
            AND s.is_published = true
        )
        OR EXISTS (
          SELECT 1
          FROM public.admin_profiles ap
          WHERE ap.user_id = (SELECT auth.uid())
            AND ap.is_active = true
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'service_part_numbers'
      AND policyname = 'Public reads part numbers for published services'
  ) THEN
    CREATE POLICY "Public reads part numbers for published services"
      ON public.service_part_numbers
      FOR SELECT
      TO anon, authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.services s
          WHERE s.id = service_part_numbers.service_id
            AND s.is_active = true
            AND s.is_published = true
        )
        OR EXISTS (
          SELECT 1
          FROM public.admin_profiles ap
          WHERE ap.user_id = (SELECT auth.uid())
            AND ap.is_active = true
        )
      );
  END IF;

  -- -------------------------------------------------------------------------
  -- 4. Admin Profiles Policy (self-read only for active admins)
  -- -------------------------------------------------------------------------
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'admin_profiles'
      AND policyname = 'Admins read own active profile'
  ) THEN
    CREATE POLICY "Admins read own active profile"
      ON public.admin_profiles
      FOR SELECT
      TO authenticated
      USING (
        user_id = (SELECT auth.uid())
        AND is_active = true
      );
  END IF;

  -- -------------------------------------------------------------------------
  -- 5. Internal Operations Policies (active admins only; zero anon access)
  -- -------------------------------------------------------------------------
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'enquiries'
      AND policyname = 'Active admins read enquiries'
  ) THEN
    CREATE POLICY "Active admins read enquiries"
      ON public.enquiries
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.admin_profiles ap
          WHERE ap.user_id = (SELECT auth.uid())
            AND ap.is_active = true
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'enquiries'
      AND policyname = 'Active admins update enquiries'
  ) THEN
    CREATE POLICY "Active admins update enquiries"
      ON public.enquiries
      FOR UPDATE
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.admin_profiles ap
          WHERE ap.user_id = (SELECT auth.uid())
            AND ap.is_active = true
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1
          FROM public.admin_profiles ap
          WHERE ap.user_id = (SELECT auth.uid())
            AND ap.is_active = true
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'enquiry_attachments'
      AND policyname = 'Active admins read enquiry attachments'
  ) THEN
    CREATE POLICY "Active admins read enquiry attachments"
      ON public.enquiry_attachments
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.admin_profiles ap
          WHERE ap.user_id = (SELECT auth.uid())
            AND ap.is_active = true
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'ebay_sync_logs'
      AND policyname = 'Active admins read ebay sync logs'
  ) THEN
    CREATE POLICY "Active admins read ebay sync logs"
      ON public.ebay_sync_logs
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.admin_profiles ap
          WHERE ap.user_id = (SELECT auth.uid())
            AND ap.is_active = true
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'ebay_connection_status'
      AND policyname = 'Active admins read ebay connection status'
  ) THEN
    CREATE POLICY "Active admins read ebay connection status"
      ON public.ebay_connection_status
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.admin_profiles ap
          WHERE ap.user_id = (SELECT auth.uid())
            AND ap.is_active = true
        )
      );
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 6. Private Storage Bucket for Customer Enquiry Attachments
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'enquiry-attachments',
  'enquiry-attachments',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Active admins read private enquiry attachment objects'
  ) THEN
    CREATE POLICY "Active admins read private enquiry attachment objects"
      ON storage.objects
      FOR SELECT
      TO authenticated
      USING (
        bucket_id = 'enquiry-attachments'
        AND EXISTS (
          SELECT 1
          FROM public.admin_profiles ap
          WHERE ap.user_id = (SELECT auth.uid())
            AND ap.is_active = true
        )
      );
  END IF;
END $$;
