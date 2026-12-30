"use client";
import { useState } from "react";
import { invitation } from "./actions";
export default function InviteSeller() {
  const [url, setUrl] = useState("");
  return (
    <div>
      <button
        onClick={async () => {
          setUrl(await invitation().catch(() => ""));
        }}
      >
        Create seller link
      </button>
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
