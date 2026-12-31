"use client";
import { useState } from "react";
import { invitation } from "./actions";
export default function InviteSeller() {
  const [url, setUrl] = useState("");
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <div>
      <button
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setFailed(false);
          setUrl("");
          try {
            setUrl(await invitation());
          } catch {
            setFailed(true);
          } finally {
            setPending(false);
          }
        }}
      >
        {pending ? "Creating link…" : "Create seller link"}
      </button>
      {failed && <p role="alert">Could not create the link. Check the connection settings.</p>}
      {url && (
        <label className="block max-w-sm">
          Share privately within 10 minutes. This replaces any outstanding link.
          <input
            className="w-full"
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
          />
        </label>
      )}
    </div>
  );
}
