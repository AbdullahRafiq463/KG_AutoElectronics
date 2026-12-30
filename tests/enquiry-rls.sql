BEGIN;
SET LOCAL ROLE service_role;
DO $$ BEGIN
 IF NOT public.consume_enquiry_limit('rollback-only',1,60) OR public.consume_enquiry_limit('rollback-only',1,60) THEN RAISE EXCEPTION 'limit'; END IF;
END $$;
INSERT INTO public.enquiries(reference_number,submission_key,customer_name,email,phone,vehicle_make,vehicle_model,fault_description)
VALUES('ROLLBACK-ONLY','rollback-only','Fixture','test@example.invalid','00000000','Fixture','Fixture','Synthetic rollback test');
RESET ROLE;
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.enquiries WHERE reference_number='ROLLBACK-ONLY') THEN RAISE EXCEPTION 'PII visible'; END IF;
 UPDATE public.enquiries SET internal_notes='blocked' WHERE reference_number='ROLLBACK-ONLY';
 IF FOUND THEN RAISE EXCEPTION 'write allowed'; END IF;
 BEGIN PERFORM public.consume_enquiry_limit('anything',1,60); RAISE EXCEPTION 'RPC exposed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK;
