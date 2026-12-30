"use client";
import { useEffect, useRef } from "react";
export function Confirmation() {
  const token = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (token.current && location.hash) {
      token.current.value = location.hash.slice(1);
      history.replaceState(null, "", "/seller");
    }
  }, []);
  return (
    <form method="post" action="/api/ebay/invitation">
      <input type="hidden" name="invitation" ref={token} />
      <button className="rounded-xl p-4 bg-red-700">Continue to eBay</button>
    </form>
  );
}
