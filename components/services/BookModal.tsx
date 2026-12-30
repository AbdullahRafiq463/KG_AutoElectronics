"use client";
import { conversion } from "@/components/common/Metrics";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Wrench,
  Send,
  CheckCircle,
  MessageSquare,
  Loader2,
  AlertCircle,
  Upload,
} from "lucide-react";
import { Service, SERVICES_DATA } from "@/src/data/services";
import { Button } from "@/components/ui/button";
import { SITE_CONFIG } from "@/lib/config/site";
import type { PreferredContactMethod } from "@/lib/types/database";

interface BookModalProps {
  service: Service | null;
  onClose: () => void;
}

const MAX_FILES = 3;
const MAX_FILE_SIZE_BYTES = 4000000;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "application/pdf",
]);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function BookModal({ service, onClose }: BookModalProps) {
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    service ? service.id : (SERVICES_DATA[0]?.id ?? ""),
  );
  const [customerName, setCustomerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [vehicleMake, setVehicleMake] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");
  const [vehicleYear, setVehicleYear] = useState("");
  const [vehicleReg, setVehicleReg] = useState("");
  const [preferredContact, setPreferredContact] =
    useState<PreferredContactMethod>("phone");
  const [faultNotes, setFaultNotes] = useState("");
  const [websiteHoneypot, setWebsiteHoneypot] = useState("");
  const [attachments, setAttachments] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [missingFiles, setMissingFiles] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  if (!service && !selectedServiceId) return null;

  const currentService =
    SERVICES_DATA.find((s) => s.id === selectedServiceId) ||
    service ||
    SERVICES_DATA[0];

  const handleFilesChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    setErrorMessage(null);

    setAttachments([]);
    if (selected.reduce((n, f) => n + f.size, 0) > MAX_FILE_SIZE_BYTES) {
      setErrorMessage("Attachments must total 4 MB or less.");
      return;
    }
    if (selected.length > MAX_FILES) {
      setErrorMessage(`Please attach at most ${MAX_FILES} files.`);
      return;
    }

    for (const file of selected) {
      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        setErrorMessage(`"${file.name}" must be a JPEG, PNG, or PDF file.`);
        return;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        setErrorMessage(`"${file.name}" exceeds the 4 MB combined limit.`);
        return;
      }
    }

    setAttachments(selected);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const formData = new FormData();
      formData.append(
        "oem_part_number",
        String(new FormData(e.currentTarget).get("oem_part_number") || ""),
      );
      formData.append("customer_name", customerName);
      formData.append("email", email);
      formData.append("phone", phone);
      formData.append("vehicle_make", vehicleMake);
      formData.append("vehicle_model", vehicleModel);
      if (vehicleYear.trim())
        formData.append("vehicle_year", vehicleYear.trim());
      if (vehicleReg.trim())
        formData.append("vehicle_registration", vehicleReg.trim());
      if (currentService?.id && UUID_REGEX.test(currentService.id)) {
        formData.append("service_id", currentService.id);
      }
      if (currentService?.title) {
        formData.append("service_label", currentService.title);
      }
      formData.append("fault_description", faultNotes);
      formData.append("preferred_contact_method", preferredContact);
      formData.append(
        "source_page",
        typeof window !== "undefined" ? window.location.pathname : "/services",
      );
      formData.append("website", websiteHoneypot);

      for (const file of attachments) {
        formData.append("attachments", file);
      }

      const response = await fetch("/api/enquiries", {
        method: "POST",
        body: formData,
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.ok || !payload?.referenceNumber) {
        setErrorMessage(
          payload?.error?.message ||
            "Could not submit your enquiry. Please check your details and try again.",
        );
        return;
      }

      setMissingFiles(payload.attachmentsReady === false);
      setSubmittedRef(payload.referenceNumber);
      conversion("generate_lead");
    } catch {
      setErrorMessage(
        "Network error while sending your enquiry. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWhatsAppDirect = () => {
    const refPart = submittedRef
      ? `*Enquiry Reference:* ${submittedRef}\n`
      : "";
    const text = encodeURIComponent(
      `Hello KG Auto Electronics, I would like to enquire about a repair:\n\n${refPart}*Service:* ${
        currentService?.title || "General Diagnostics"
      }\n*Vehicle:* ${[vehicleMake, vehicleModel, vehicleYear].filter(Boolean).join(" ")}\n*Fault:* ${faultNotes.slice(0, 100)}`,
    );
    conversion("whatsapp_click");
    window.open(
      `${SITE_CONFIG.whatsappUrl}?text=${text}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/80 backdrop-blur-md z-0"
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ duration: 0.3 }}
          className="relative w-full max-w-lg glass bg-[#141414]/95 border border-white/10 rounded-3xl p-6 sm:p-8 z-10 shadow-[0_0_50px_rgba(255,45,45,0.25)] overflow-hidden my-auto max-h-[92vh] overflow-y-auto"
        >
          {/* Close Button */}
          <button
            onClick={onClose}
            className="absolute top-5 right-5 z-20 w-9 h-9 rounded-full bg-surface/80 border border-white/10 flex items-center justify-center text-neutral-400 hover:text-white hover:border-primary-red transition-all"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>

          {submittedRef ? (
            <div className="text-center py-8 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-8 h-8" />
              </div>
              <div className="inline-block px-3 py-1 rounded-full bg-primary-red/10 border border-primary-red/25 text-[11px] font-heading font-bold uppercase tracking-wider text-primary-red">
                Ref: {submittedRef}
              </div>
              <h3 className="font-heading text-2xl font-bold text-white">
                Repair Enquiry Received!
              </h3>
              {missingFiles && (
                <p role="alert" className="text-amber-300 mb-3">
                  Your enquiry is saved, but we could not confirm all the
                  attachments. Send the files by WhatsApp with this reference.
                  You do not need to submit the form again.
                </p>
              )}
              <p className="text-sm font-body text-neutral-300 max-w-md mx-auto">
                Thank you,{" "}
                <span className="text-white font-bold">{customerName}</span>.
                Your enquiry for{" "}
                <span className="text-primary-red font-semibold">
                  {currentService?.title || "Auto Electronics Repair"}
                </span>{" "}
                has been logged. Our technician will review it and contact you
                via{" "}
                <span className="text-white font-semibold">
                  {preferredContact}
                </span>
                .
              </p>
              <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Button variant="primary" onClick={handleWhatsAppDirect}>
                  <MessageSquare className="w-4 h-4" />
                  <span>WhatsApp Fast Track ({submittedRef})</span>
                </Button>
                <Button variant="outline" onClick={onClose}>
                  Close
                </Button>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Wrench className="w-5 h-5 text-primary-red" />
                <span className="text-xs font-heading font-bold uppercase tracking-wider text-primary-red">
                  Workshop Repair Enquiry
                </span>
              </div>

              <h3 className="font-heading text-2xl font-extrabold text-white mb-1">
                Enquire About Your Electronics Repair
              </h3>
              <p className="text-xs text-neutral-400 font-body mb-5">
                Submit your vehicle and fault details. Our engineering team will
                review your request and reply with next steps.
              </p>

              <form onSubmit={handleSubmit} className="space-y-3.5 text-left">
                {/* Honeypot */}
                <input
                  type="text"
                  tabIndex={-1}
                  aria-hidden="true"
                  autoComplete="off"
                  value={websiteHoneypot}
                  onChange={(e) => setWebsiteHoneypot(e.target.value)}
                  className="sr-only"
                />

                {/* Select Service */}
                <div>
                  <label className="block text-xs font-heading font-bold uppercase tracking-wider text-neutral-300 mb-1">
                    Repair Service
                  </label>
                  <select
                    value={selectedServiceId}
                    onChange={(e) => setSelectedServiceId(e.target.value)}
                    className="w-full bg-[#090909] border border-white/15 rounded-xl px-3 py-2.5 text-xs font-body text-white focus:outline-none focus:border-primary-red"
                  >
                    {SERVICES_DATA.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Name & Email */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-heading font-bold uppercase tracking-wider text-neutral-300 mb-1">
                      Your Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. John Smith"
                      className="w-full bg-[#090909] border border-white/15 rounded-xl px-3 py-2 text-xs font-body text-white placeholder-neutral-500 focus:outline-none focus:border-primary-red"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-heading font-bold uppercase tracking-wider text-neutral-300 mb-1">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. john@example.com"
                      className="w-full bg-[#090909] border border-white/15 rounded-xl px-3 py-2 text-xs font-body text-white placeholder-neutral-500 focus:outline-none focus:border-primary-red"
                    />
                  </div>
                </div>

                {/* Phone & Preferred Contact */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-heading font-bold uppercase tracking-wider text-neutral-300 mb-1">
                      Phone / Mobile *
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 07305330916"
                      className="w-full bg-[#090909] border border-white/15 rounded-xl px-3 py-2 text-xs font-body text-white placeholder-neutral-500 focus:outline-none focus:border-primary-red"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-heading font-bold uppercase tracking-wider text-neutral-300 mb-1">
                      Preferred Contact *
                    </label>
                    <select
                      value={preferredContact}
                      onChange={(e) =>
                        setPreferredContact(
                          e.target.value as PreferredContactMethod,
                        )
                      }
                      className="w-full bg-[#090909] border border-white/15 rounded-xl px-3 py-2 text-xs font-body text-white focus:outline-none focus:border-primary-red"
                    >
                      <option value="phone">Phone Call</option>
                      <option value="whatsapp">WhatsApp</option>
                      <option value="email">Email</option>
                    </select>
                  </div>
                </div>

                {/* Vehicle Make & Model */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-heading font-bold uppercase tracking-wider text-neutral-300 mb-1">
                      Vehicle Make *
                    </label>
                    <input
                      type="text"
                      required
                      value={vehicleMake}
                      onChange={(e) => setVehicleMake(e.target.value)}
                      placeholder="e.g. Mercedes-Benz"
                      className="w-full bg-[#090909] border border-white/15 rounded-xl px-3 py-2 text-xs font-body text-white placeholder-neutral-500 focus:outline-none focus:border-primary-red"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-heading font-bold uppercase tracking-wider text-neutral-300 mb-1">
                      Vehicle Model *
                    </label>
                    <input
                      type="text"
                      required
                      value={vehicleModel}
                      onChange={(e) => setVehicleModel(e.target.value)}
                      placeholder="e.g. E-Class W212"
                      className="w-full bg-[#090909] border border-white/15 rounded-xl px-3 py-2 text-xs font-body text-white placeholder-neutral-500 focus:outline-none focus:border-primary-red"
                    />
                  </div>
                </div>

                {/* Year & Registration */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-heading font-bold uppercase tracking-wider text-neutral-300 mb-1">
                      Year (Optional)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={vehicleYear}
                      onChange={(e) => setVehicleYear(e.target.value)}
                      placeholder="e.g. 2017"
                      className="w-full bg-[#090909] border border-white/15 rounded-xl px-3 py-2 text-xs font-body text-white placeholder-neutral-500 focus:outline-none focus:border-primary-red"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-heading font-bold uppercase tracking-wider text-neutral-300 mb-1">
                      Registration (Optional)
                    </label>
                    <input
                      type="text"
                      value={vehicleReg}
                      onChange={(e) => setVehicleReg(e.target.value)}
                      placeholder="e.g. BD67 XYZ"
                      className="w-full bg-[#090909] border border-white/15 rounded-xl px-3 py-2 text-xs font-body text-white placeholder-neutral-500 focus:outline-none focus:border-primary-red uppercase"
                    />
                  </div>
                </div>

                <label className="block text-sm text-neutral-300">
                  OEM or part number (optional)
                  <input
                    maxLength={80}
                    className="block w-full mt-2 bg-black border border-white/20 rounded-xl p-3"
                    name="oem_part_number"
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
                {/* Fault Description */}
                <div>
                  <label className="block text-xs font-heading font-bold uppercase tracking-wider text-neutral-300 mb-1">
                    Describe Fault or Symptoms *
                  </label>
                  <textarea
                    rows={3}
                    required
                    minLength={10}
                    value={faultNotes}
                    onChange={(e) => setFaultNotes(e.target.value)}
                    placeholder="Describe dashboard lights, error codes, part numbers, or symptoms..."
                    className="w-full bg-[#090909] border border-white/15 rounded-xl px-3 py-2 text-xs font-body text-white placeholder-neutral-500 focus:outline-none focus:border-primary-red resize-none"
                  />
                </div>

                {/* Optional Diagnostic Attachment */}
                <div>
                  <label className="flex items-center justify-center gap-2 w-full bg-[#090909] border border-dashed border-white/15 hover:border-primary-red/50 rounded-xl px-3 py-2.5 text-xs font-body text-neutral-300 cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5 text-primary-red" />
                    <span>
                      {attachments.length > 0
                        ? `${attachments.length} file(s) attached`
                        : "Attach photo / diagnostic report (JPEG, PNG, PDF, max 4 MB combined)"}
                    </span>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                      multiple
                      onChange={handleFilesChange}
                      className="sr-only"
                    />
                  </label>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl bg-primary-red/10 border border-primary-red/30 px-3 py-2.5 text-xs text-red-200 font-body"
                  >
                    <AlertCircle className="w-4 h-4 text-primary-red shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <div className="pt-2 flex flex-col sm:flex-row gap-3">
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    variant="primary"
                    size="md"
                    className="w-full shadow-[0_0_20px_rgba(255,45,45,0.4)]"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Submit Repair Enquiry</span>
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={handleWhatsAppDirect}
                    className="w-full border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"
                  >
                    <MessageSquare className="w-4 h-4 text-emerald-400" />
                    <span>WhatsApp Chat</span>
                  </Button>
                </div>
              </form>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
