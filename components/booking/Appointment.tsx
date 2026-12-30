"use client";
import { conversion } from "@/components/common/Metrics";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  ChevronRight,
  Loader2,
  Sparkles,
  Upload,
  AlertCircle,
  MessageSquare,
  X,
} from "lucide-react";
import { Heading } from "@/components/ui/heading";
import { Button } from "@/components/ui/button";
import {
  enquirySubmissionSchema,
  type EnquirySubmissionInput,
} from "@/lib/enquiries/schema";
import { SITE_CONFIG } from "@/lib/config/site";

const MAX_FILES = 3;
const MAX_FILE_SIZE_BYTES = 4000000;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "application/pdf",
]);

export default function Appointment({
  selected,
}: {
  selected?: { id: string; title: string };
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [missingFiles, setMissingFiles] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [submittedVehicle, setSubmittedVehicle] = useState<string>("");
  const [attachments, setAttachments] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<EnquirySubmissionInput>({
    resolver: zodResolver(enquirySubmissionSchema),
    defaultValues: {
      customer_name: "",
      email: "",
      phone: "",
      vehicle_make: "",
      vehicle_model: "",
      vehicle_year: "",
      vehicle_registration: "",
      service_label: "",
      fault_description: "",
      preferred_contact_method: "phone",
      preferred_date: "",
      preferred_time: "",
      website: "",
    },
  });

  const handleFilesChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    setFileError(null);

    setAttachments([]);
    if (selected.reduce((n, f) => n + f.size, 0) > MAX_FILE_SIZE_BYTES) {
      setFileError("Attachments must total 4 MB or less.");
      return;
    }
    if (selected.length > MAX_FILES) {
      setFileError(`Please select up to ${MAX_FILES} files.`);
      return;
    }

    for (const file of selected) {
      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        setFileError(`"${file.name}" is not a JPEG, PNG, or PDF file.`);
        return;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        setFileError(`"${file.name}" exceeds the 4 MB combined limit.`);
        return;
      }
    }

    setAttachments(selected);
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, idx) => idx !== index));
    setFileError(null);
  };

  const onSubmit = async (data: EnquirySubmissionInput) => {
    if (fileError) return;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const formData = new FormData();
      formData.append("oem_part_number", data.oem_part_number || "");
      formData.append("customer_name", data.customer_name);
      formData.append("email", data.email);
      formData.append("phone", data.phone);
      formData.append("vehicle_make", data.vehicle_make);
      formData.append("vehicle_model", data.vehicle_model);
      if (data.vehicle_year) formData.append("vehicle_year", data.vehicle_year);
      if (data.vehicle_registration) {
        formData.append("vehicle_registration", data.vehicle_registration);
      }
      if (selected) formData.append("service_id", selected.id);
      if (data.service_label)
        formData.append("service_label", data.service_label);
      formData.append("fault_description", data.fault_description);
      formData.append(
        "preferred_contact_method",
        data.preferred_contact_method,
      );
      if (data.preferred_date)
        formData.append("preferred_date", data.preferred_date);
      if (data.preferred_time)
        formData.append("preferred_time", data.preferred_time);
      formData.append(
        "source_page",
        typeof window !== "undefined" ? window.location.pathname : "/",
      );
      formData.append("website", data.website || "");

      for (const file of attachments) {
        formData.append("attachments", file);
      }

      const response = await fetch("/api/enquiries", {
        method: "POST",
        body: formData,
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok || !payload?.ok || !payload?.referenceNumber) {
        const message =
          payload?.error?.message ||
          "Unable to submit your enquiry right now. Please try again or contact us on WhatsApp.";
        setSubmitError(message);
        return;
      }

      setSubmittedVehicle(
        [
          data.vehicle_make,
          data.vehicle_model,
          data.vehicle_year,
          selected?.title || data.service_label,
          data.fault_description.slice(0, 100),
        ]
          .filter(Boolean)
          .join(" · "),
      );
      setMissingFiles(payload.attachmentsReady === false);
      setSubmittedRef(payload.referenceNumber);
      conversion("generate_lead");
      setAttachments([]);
      reset();
    } catch {
      setSubmitError(
        "A network error prevented your enquiry from being saved. Please check your connection and try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const whatsappFollowUpUrl = submittedRef
    ? `${SITE_CONFIG.whatsappUrl}?text=${encodeURIComponent(
        `Hi KG Auto Electronics, I just submitted repair enquiry ${submittedRef}${
          submittedVehicle ? ` for my ${submittedVehicle}` : ""
        }.`,
      )}`
    : SITE_CONFIG.whatsappUrl;

  return (
    <section
      id="booking"
      className="relative py-24 bg-[#141414] overflow-hidden"
    >
      {/* Background spot glows using radial gradients to prevent GPU rendering/filter bugs on mobile */}
      <div className="absolute top-1/4 left-1/4 w-[400px] h-[400px] bg-[radial-gradient(circle,rgba(255,45,45,0.05)_0%,transparent_70%)] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-[radial-gradient(circle,rgba(217,4,41,0.05)_0%,transparent_70%)] pointer-events-none" />

      <div className="max-w-4xl mx-auto px-6 relative z-10">
        <Heading
          badge="Repair Enquiry"
          title="Submit Your Diagnostics & Repair Enquiry"
          subtitle="Send your vehicle and fault details for a local drive-in diagnostic in Oldham or UK mail-in repair. Our engineering team will review your request and follow up."
        />

        <div className="relative glass-card rounded-2xl p-8 sm:p-12 border border-white/5 bg-[#090909]/60 shadow-2xl">
          <AnimatePresence mode="wait">
            {!submittedRef ? (
              <motion.form
                key="form"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onSubmit={handleSubmit(onSubmit)}
                className="grid grid-cols-1 sm:grid-cols-2 gap-6"
              >
                {/* Honeypot anti-spam field */}
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="enquiry-website">Website</label>
                  <input
                    id="enquiry-website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    {...register("website")}
                  />
                </div>

                {/* Customer Name */}
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="customer_name"
                    className="font-heading text-xs font-bold uppercase tracking-wider text-muted-text"
                  >
                    Your Name (Required)
                  </label>
                  <input
                    id="customer_name"
                    type="text"
                    {...register("customer_name")}
                    placeholder="John Doe"
                    className="w-full bg-[#141414] border border-white/5 text-sm text-white px-5 py-3.5 rounded-xl outline-none focus:border-primary-red/50 transition-colors font-body"
                  />
                  {errors.customer_name && (
                    <span className="text-[11px] text-primary-red font-semibold">
                      {errors.customer_name.message}
                    </span>
                  )}
                </div>

                {/* Email */}
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="email"
                    className="font-heading text-xs font-bold uppercase tracking-wider text-muted-text"
                  >
                    Email Address (Required)
                  </label>
                  <input
                    id="email"
                    type="email"
                    {...register("email")}
                    placeholder="john@example.com"
                    className="w-full bg-[#141414] border border-white/5 text-sm text-white px-5 py-3.5 rounded-xl outline-none focus:border-primary-red/50 transition-colors font-body"
                  />
                  {errors.email && (
                    <span className="text-[11px] text-primary-red font-semibold">
                      {errors.email.message}
                    </span>
                  )}
                </div>

                {/* Phone */}
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="phone"
                    className="font-heading text-xs font-bold uppercase tracking-wider text-muted-text"
                  >
                    Phone Number (Required)
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    {...register("phone")}
                    placeholder="e.g. 07305330916"
                    className="w-full bg-[#141414] border border-white/5 text-sm text-white px-5 py-3.5 rounded-xl outline-none focus:border-primary-red/50 transition-colors font-body"
                  />
                  {errors.phone && (
                    <span className="text-[11px] text-primary-red font-semibold">
                      {errors.phone.message}
                    </span>
                  )}
                </div>

                {/* Preferred Contact Method */}
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="preferred_contact_method"
                    className="font-heading text-xs font-bold uppercase tracking-wider text-muted-text"
                  >
                    Preferred Contact Method (Required)
                  </label>
                  <select
                    id="preferred_contact_method"
                    {...register("preferred_contact_method")}
                    className="w-full bg-[#141414] border border-white/5 text-sm text-white px-5 py-3.5 rounded-xl outline-none focus:border-primary-red/50 transition-colors font-body"
                  >
                    <option value="phone">Phone Call</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="email">Email</option>
                  </select>
                  {errors.preferred_contact_method && (
                    <span className="text-[11px] text-primary-red font-semibold">
                      {errors.preferred_contact_method.message}
                    </span>
                  )}
                </div>

                {/* Vehicle Make */}
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="vehicle_make"
                    className="font-heading text-xs font-bold uppercase tracking-wider text-muted-text"
                  >
                    Vehicle Manufacturer (Required)
                  </label>
                  <input
                    id="vehicle_make"
                    type="text"
                    {...register("vehicle_make")}
                    placeholder="e.g. Mercedes, BMW, Audi"
                    className="w-full bg-[#141414] border border-white/5 text-sm text-white px-5 py-3.5 rounded-xl outline-none focus:border-primary-red/50 transition-colors font-body"
                  />
                  {errors.vehicle_make && (
                    <span className="text-[11px] text-primary-red font-semibold">
                      {errors.vehicle_make.message}
                    </span>
                  )}
                </div>

                {/* Vehicle Model */}
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="vehicle_model"
                    className="font-heading text-xs font-bold uppercase tracking-wider text-muted-text"
                  >
                    Vehicle Model (Required)
                  </label>
                  <input
                    id="vehicle_model"
                    type="text"
                    {...register("vehicle_model")}
                    placeholder="e.g. Vito, E-Class, 5-Series"
                    className="w-full bg-[#141414] border border-white/5 text-sm text-white px-5 py-3.5 rounded-xl outline-none focus:border-primary-red/50 transition-colors font-body"
                  />
                  {errors.vehicle_model && (
                    <span className="text-[11px] text-primary-red font-semibold">
                      {errors.vehicle_model.message}
                    </span>
                  )}
                </div>

                {/* Vehicle Year */}
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="vehicle_year"
                    className="font-heading text-xs font-bold uppercase tracking-wider text-muted-text"
                  >
                    Vehicle Year (Optional)
                  </label>
                  <input
                    id="vehicle_year"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    {...register("vehicle_year")}
                    placeholder="e.g. 2017"
                    className="w-full bg-[#141414] border border-white/5 text-sm text-white px-5 py-3.5 rounded-xl outline-none focus:border-primary-red/50 transition-colors font-body"
                  />
                  {errors.vehicle_year && (
                    <span className="text-[11px] text-primary-red font-semibold">
                      {errors.vehicle_year.message}
                    </span>
                  )}
                </div>

                {/* Vehicle Registration */}
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="vehicle_registration"
                    className="font-heading text-xs font-bold uppercase tracking-wider text-muted-text"
                  >
                    Vehicle Registration (Optional)
                  </label>
                  <input
                    id="vehicle_registration"
                    type="text"
                    {...register("vehicle_registration")}
                    placeholder="e.g. BD67 XYZ"
                    className="w-full bg-[#141414] border border-white/5 text-sm text-white px-5 py-3.5 rounded-xl outline-none focus:border-primary-red/50 transition-colors font-body uppercase"
                  />
                  {errors.vehicle_registration && (
                    <span className="text-[11px] text-primary-red font-semibold">
                      {errors.vehicle_registration.message}
                    </span>
                  )}
                </div>

                <label className="block text-sm text-neutral-300">
                  OEM or part number (optional)
                  <input
                    maxLength={80}
                    className="block w-full mt-2 bg-black border border-white/20 rounded-xl p-3"
                    {...register("oem_part_number")}
                  />
                </label>
                <p className="text-xs text-neutral-400 self-center">
                  We use your details to assess the fault and contact you.{" "}
                  <a
                    className="underline"
                    href="/privacy-policy"
                    target="_blank"
                    rel="noopener"
                  >
                    Privacy notice
                  </a>
                </p>
                {selected ? (
                  <p className="sm:col-span-2">{selected.title}</p>
                ) : (
                  <div className="sm:col-span-2 flex flex-col gap-2">
                    <label
                      htmlFor="service-select"
                      className="font-heading text-xs font-bold uppercase tracking-wider text-muted-text"
                    >
                      Repair Area (Optional)
                    </label>
                    <select
                      id="service-select"
                      {...register("service_label")}
                      className="w-full bg-[#141414] border border-white/5 text-sm text-white px-5 py-3.5 rounded-xl outline-none focus:border-primary-red/50 transition-colors font-body"
                    >
                      <option value="">
                        General Electronics Diagnostics / Not Sure
                      </option>
                      <option value="Clock Spring Repairs">
                        Clock Spring / Squib Repairs
                      </option>
                      <option value="ABS Module Repairs">
                        ABS Module Repairs
                      </option>
                      <option value="Instrument Cluster Repairs">
                        Instrument Cluster Repairs
                      </option>
                      <option value="LED Tail Light Repairs">
                        LED Tail Light Repairs
                      </option>
                      <option value="Headlight Module Repairs">
                        Headlight Module Repairs
                      </option>
                      <option value="ECU / Engine Management">
                        ECU / Engine Management
                      </option>
                      <option value="Airbag Module Resetting">
                        Airbag Module Resetting
                      </option>
                      <option value="Diagnostics & Coding">
                        Diagnostics & Coding
                      </option>
                    </select>
                  </div>
                )}

                {/* Preferred Date */}
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="preferred_date"
                    className="font-heading text-xs font-bold uppercase tracking-wider text-muted-text"
                  >
                    Preferred Date (Optional)
                  </label>
                  <input
                    id="preferred_date"
                    type="date"
                    {...register("preferred_date")}
                    className="w-full bg-[#141414] border border-white/5 text-sm text-white px-5 py-3.5 rounded-xl outline-none focus:border-primary-red/50 transition-colors font-body"
                  />
                </div>

                {/* Preferred Time */}
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="preferred_time"
                    className="font-heading text-xs font-bold uppercase tracking-wider text-muted-text"
                  >
                    Preferred Time Window (Optional)
                  </label>
                  <select
                    id="preferred_time"
                    {...register("preferred_time")}
                    className="w-full bg-[#141414] border border-white/5 text-sm text-white px-5 py-3.5 rounded-xl outline-none focus:border-primary-red/50 transition-colors font-body"
                  >
                    <option value="">Any Time</option>
                    <option value="morning">Morning (09:00 - 12:00)</option>
                    <option value="afternoon">Afternoon (12:00 - 15:00)</option>
                    <option value="evening">
                      Late Afternoon (15:00 - 18:00)
                    </option>
                  </select>
                </div>

                {/* Fault Description */}
                <div className="sm:col-span-2 flex flex-col gap-2">
                  <label
                    htmlFor="fault_description"
                    className="font-heading text-xs font-bold uppercase tracking-wider text-muted-text"
                  >
                    Fault Description, Diagnostic Codes & Part Numbers
                    (Required)
                  </label>
                  <textarea
                    id="fault_description"
                    rows={4}
                    {...register("fault_description")}
                    placeholder="Describe the issue, dashboard warnings, fault codes, and any OEM part numbers (e.g. 5K0953569)."
                    className="w-full bg-[#141414] border border-white/5 text-sm text-white px-5 py-3.5 rounded-xl outline-none focus:border-primary-red/50 transition-colors font-body resize-none"
                  />
                  {errors.fault_description && (
                    <span className="text-[11px] text-primary-red font-semibold">
                      {errors.fault_description.message}
                    </span>
                  )}
                </div>

                {/* Diagnostic Photos / Documents */}
                <div className="sm:col-span-2 flex flex-col gap-2">
                  <label
                    htmlFor="enquiry_attachments"
                    className="font-heading text-xs font-bold uppercase tracking-wider text-muted-text"
                  >
                    Diagnostic Photos or Documents (Optional — JPEG, PNG, PDF up
                    to 4 MB combined)
                  </label>
                  <label
                    htmlFor="enquiry_attachments"
                    className="flex items-center justify-center gap-2.5 w-full bg-[#141414] border border-dashed border-white/15 hover:border-primary-red/50 rounded-xl px-5 py-4 text-xs font-body text-neutral-300 cursor-pointer transition-colors"
                  >
                    <Upload className="w-4 h-4 text-primary-red shrink-0" />
                    <span>
                      {attachments.length > 0
                        ? `${attachments.length} file(s) selected (max ${MAX_FILES})`
                        : `Click to attach up to ${MAX_FILES} diagnostic photos or scan reports`}
                    </span>
                    <input
                      id="enquiry_attachments"
                      type="file"
                      accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                      multiple
                      onChange={handleFilesChange}
                      className="sr-only"
                    />
                  </label>

                  {attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-1">
                      {attachments.map((file, idx) => (
                        <div
                          key={`${file.name}-${idx}`}
                          className="flex items-center gap-2 bg-[#141414] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-neutral-300"
                        >
                          <span className="truncate max-w-[200px]">
                            {file.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeAttachment(idx)}
                            className="text-neutral-400 hover:text-white"
                            aria-label={`Remove ${file.name}`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {fileError && (
                    <span className="text-[11px] text-primary-red font-semibold">
                      {fileError}
                    </span>
                  )}
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="sm:col-span-2 flex items-start gap-2.5 rounded-xl bg-primary-red/10 border border-primary-red/30 px-4 py-3 text-xs text-red-200 font-body"
                  >
                    <AlertCircle className="w-4 h-4 text-primary-red shrink-0 mt-0.5" />
                    <span>{submitError}</span>
                  </div>
                )}

                {/* Submit button */}
                <div className="sm:col-span-2 mt-2">
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    variant="primary"
                    className="w-full py-4 text-base rounded-xl"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin mr-2" />
                        Submitting Your Enquiry...
                      </>
                    ) : (
                      <>
                        Submit Repair Enquiry
                        <ChevronRight className="w-5 h-5 ml-1" />
                      </>
                    )}
                  </Button>
                </div>
              </motion.form>
            ) : (
              <motion.div
                key="success"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="flex flex-col items-center justify-center text-center py-12"
              >
                <div className="w-20 h-20 bg-primary-red/10 border border-primary-red/30 rounded-full flex items-center justify-center mb-6 relative">
                  <CheckCircle2 className="w-10 h-10 text-primary-red relative z-10" />
                  <motion.div
                    animate={{ scale: [1, 1.4, 1] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                    className="absolute inset-0 bg-primary-red/20 rounded-full z-0"
                  />
                </div>

                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-red/10 border border-primary-red/20 mb-4">
                  <Sparkles className="w-4 h-4 text-primary-red" />
                  <span className="font-heading text-[10px] font-bold uppercase tracking-wider text-primary-red">
                    Reference: {submittedRef}
                  </span>
                </div>

                <h3 className="font-heading text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mb-3">
                  Repair Enquiry Received
                </h3>
                {missingFiles && (
                  <p role="alert" className="text-amber-300 mb-3">
                    Your enquiry is saved, but we could not confirm all the
                    attachments. Send the files by WhatsApp with this reference.
                    You do not need to submit the form again.
                  </p>
                )}

                <p className="font-body text-sm text-neutral-400 max-w-md leading-relaxed mb-8">
                  Your enquiry has been saved with reference{" "}
                  <span className="text-white font-semibold">
                    {submittedRef}
                  </span>
                  . Our automotive electronics team will review your vehicle
                  details and contact you shortly.
                </p>

                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <a
                    href={whatsappFollowUpUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button
                      variant="primary"
                      className="px-6 py-3.5 rounded-xl"
                    >
                      <MessageSquare className="w-4 h-4 mr-2" />
                      Message on WhatsApp ({submittedRef})
                    </Button>
                  </a>

                  <Button
                    variant="outline"
                    onClick={() => {
                      setSubmittedRef(null);
                      setSubmittedVehicle("");
                      setSubmitError(null);
                    }}
                    className="px-8 py-3.5 rounded-xl"
                  >
                    Submit Another Enquiry
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
