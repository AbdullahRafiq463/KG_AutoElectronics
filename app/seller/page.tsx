import { Confirmation } from "./Confirmation";
export const metadata = {
  title: "Seller authorisation",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};
export default function Seller() {
  return (
    <main className="max-w-lg mx-auto p-8 mt-20 space-y-6">
      <h1 className="text-3xl">Connect your eBay account</h1>
      <p>
        Only continue if KG Auto Electronics sent you this invitation. Sign in
        on eBay and review the permissions there. We use the connection to read
        your listings. Never share a password or a sign-in code.
      </p>
      <Confirmation />
    </main>
  );
}
