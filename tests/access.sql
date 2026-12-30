-- Execute within a rolled back transaction on an empty catalogue.
INSERT INTO public.services(environment,ebay_item_id,slug,title,listing_url,is_published)
SELECT stage,'123456789012','test','Fixture','https://www.'||case when stage='sandbox' then 'sandbox.' else '' end||'ebay.co.uk/itm/123456789012',stage='production'
FROM unnest(ARRAY['sandbox','production']) stage;
DO $$ BEGIN
  BEGIN
    UPDATE public.services SET is_published=true WHERE environment='sandbox';
    RAISE EXCEPTION 'Sandbox published';
  EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
SET LOCAL ROLE anon;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.public_services)<>1 OR (SELECT count(*) FROM public.services WHERE environment='sandbox')<>0 THEN RAISE EXCEPTION 'Leak'; END IF;
 PERFORM * FROM public.service_categories;
 PERFORM * FROM public.service_part_numbers;
 PERFORM * FROM public.service_vehicle_compatibility;
 BEGIN PERFORM source_payload FROM public.services; RAISE EXCEPTION 'Payload visible'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM * FROM public.enquiries; RAISE EXCEPTION 'PII visible'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.enquiries) OR EXISTS(SELECT 1 FROM public.admin_profiles) THEN RAISE EXCEPTION 'Admin leak'; END IF;
 BEGIN PERFORM * FROM public.ebay_oauth_credentials; RAISE EXCEPTION 'Token visible'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
