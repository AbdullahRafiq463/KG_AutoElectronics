import { z } from "zod";

const PHONE_REGEX = /^[+\d\s().-]{7,25}$/;

export const PREFERRED_CONTACT_METHODS = [
  "phone",
  "whatsapp",
  "email",
] as const;

export const enquirySubmissionSchema = z.object({
  customer_name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(100, "Full name must be 100 characters or fewer."),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .max(254, "Email address is too long."),
  phone: z
    .string()
    .trim()
    .min(7, "Please enter a valid phone number.")
    .max(25, "Phone number is too long.")
    .refine(
      (val) => PHONE_REGEX.test(val) && val.replace(/\D/g, "").length >= 7,
      "Please enter a valid UK or international phone number.",
    ),
  vehicle_make: z
    .string()
    .trim()
    .min(2, "Vehicle manufacturer is required.")
    .max(80, "Vehicle manufacturer is too long."),
  vehicle_model: z
    .string()
    .trim()
    .min(1, "Vehicle model is required.")
    .max(80, "Vehicle model is too long."),
  vehicle_year: z
    .string()
    .trim()
    .max(10, "Vehicle year is invalid.")
    .optional()
    .refine((val) => {
      if (!val) return true;
      if (!/^\d{4}$/.test(val)) return false;
      const year = Number(val);
      return year >= 1950 && year <= new Date().getFullYear() + 1;
    }, "Vehicle year must be a 4-digit year (e.g. 2018)."),
  vehicle_registration: z
    .string()
    .trim()
    .max(20, "Vehicle registration must be 20 characters or fewer.")
    .optional(),
  oem_part_number: z.string().trim().max(80).optional(),
  service_id: z.string().uuid("Invalid service identifier.").optional(),
  service_label: z.string().trim().max(200).optional(),
  fault_description: z
    .string()
    .trim()
    .min(10, "Please describe the fault or symptoms (at least 10 characters).")
    .max(3000, "Fault description must be 3000 characters or fewer."),
  preferred_contact_method: z.enum(PREFERRED_CONTACT_METHODS, {
    message: "Please select a preferred contact method.",
  }),
  preferred_date: z.string().trim().max(30).optional(),
  preferred_time: z.string().trim().max(50).optional(),
  source_page: z.string().trim().max(200).optional(),
  // Anti-spam honeypot field — legitimate users leave this blank
  website: z.string().max(200).optional(),
});

export type EnquirySubmissionInput = z.infer<typeof enquirySubmissionSchema>;
