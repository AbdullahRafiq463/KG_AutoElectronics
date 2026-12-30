import { ExternalLink, Mail } from "lucide-react";
export default function TopTrustBar() {
  return (
    <div className="w-full bg-black border-b border-white/10 text-xs text-neutral-300">
      <div className="max-w-7xl mx-auto px-4 h-8 flex items-center justify-between gap-3">
        <a
          className="flex items-center gap-2"
          href="https://www.ebay.co.uk/usr/kgautoelectronics"
          target="_blank"
          rel="noopener noreferrer"
        >
          View eBay profile <ExternalLink size={12} />
        </a>
        <a
          className="flex items-center gap-2"
          href="mailto:kgautoelectronics@gmail.com"
        >
          <Mail size={14} />
          Contact the workshop
        </a>
      </div>
    </div>
  );
}
