"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
const key = "kg-analytics-choice";
export function conversion(name: string) {
  try {
    if (
      process.env.NEXT_PUBLIC_METRICS_ENABLED !== "true" ||
      localStorage.getItem(key) !== "yes"
    )
      return;
    let id = sessionStorage.getItem("kg-session");
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem("kg-session", id);
    }
    void fetch("/api/metrics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      referrerPolicy: "no-referrer",
      credentials: "omit",
      keepalive: true,
      body: JSON.stringify({ name, id, consent: true }),
    }).catch(() => undefined);
  } catch {}
}
export default function Metrics() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const enabled = Boolean(
    process.env.NEXT_PUBLIC_METRICS_ENABLED === "true" &&
    !path.startsWith("/admin"),
  );
  useEffect(() => {
    if (!enabled) return;
    const timer = setTimeout(() => {
      try {
        if (!localStorage.getItem(key)) setOpen(true);
      } catch {}
    }, 0);
    if (path.startsWith("/services/")) conversion("view_item");
    if (path === "/services" && location.search) conversion("search");
    function click(e: MouseEvent) {
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      if (!a) return;
      if (a.protocol === "mailto:") conversion("email_click");
      else if (a.protocol === "tel:") conversion("phone_click");
      else if (a.hostname === "wa.me") conversion("whatsapp_click");
      else if (
        /^www\.ebay\.(com|co\.uk)$/.test(a.hostname) &&
        a.pathname.startsWith("/itm/")
      )
        conversion("ebay_click");
    }
    document.addEventListener("click", click);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", click);
    };
  }, [path, enabled]);
  function choose(value: string) {
    try {
      localStorage.setItem(key, value);
      sessionStorage.removeItem("kg-session");
    } catch {}
    setOpen(false);
  }
  if (!enabled) return null;
  return open ? (
    <aside className="fixed bottom-4 left-4 right-4 z-[100] max-w-md rounded-xl bg-neutral-900 border border-neutral-600 p-5 text-white shadow-xl">
      <p>
        Allow event counts with Google Analytics? We send a random session ID
        and the action you took. We leave out form fields and search terms.
      </p>
      <div className="flex gap-4 mt-3">
        <button className="border p-2" onClick={() => choose("no")}>
          Decline
        </button>
        <button className="border p-2" onClick={() => choose("yes")}>
          Allow
        </button>
      </div>
    </aside>
  ) : (
    <button
      className="block mx-auto p-3 text-xs underline"
      onClick={() => setOpen(true)}
    >
      Analytics settings
    </button>
  );
}
