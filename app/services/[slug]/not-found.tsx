import Link from "next/link";
export default function Ended() {
  return (
    <main className="p-12">
      <h1 className="text-3xl">This listing is unavailable</h1>
      <Link href="/services" className="underline">
        Browse current services
      </Link>
    </main>
  );
}
