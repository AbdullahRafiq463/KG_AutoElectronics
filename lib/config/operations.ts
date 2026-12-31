import "server-only";
import { config } from "@/lib/ebay/auth";
import { getEbayEnvironment, getCronSecret, getEmailEnvConfig } from "./server-env";

function configured(check: () => unknown) {
  try {
    check();
    return true;
  } catch {
    return false;
  }
}

// Report only configuration flags. These do not prove external connectivity.
export function operationsReadiness(connected: boolean) {
  const ebay = configured(config);
  const imports = getEbayEnvironment() !== "production" ||
    process.env.EBAY_IMPORT_APPROVED === "true";
  return {
    ebay,
    manual: ebay && connected && imports,
    mail: configured(getEmailEnvConfig),
    jobs: configured(getCronSecret),
  };
}
