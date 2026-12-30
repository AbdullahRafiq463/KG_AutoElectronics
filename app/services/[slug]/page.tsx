import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { catalogue, direct, price } from "@/lib/services/catalogue";
import { Cards } from "@/components/services/Catalogue";
import Appointment from "@/components/booking/Appointment";
type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";
async function find(p: Props) {
  const { slug } = await p.params;
  const item = (await catalogue()).find((i) => i.slug === slug);
  if (!item) notFound();
  return item;
}
export async function generateMetadata(p: Props) {
  const item = await find(p);
  return {
    title: item.title + " | KG Auto Electronics",
    description: item.description.slice(0, 155) || item.title,
    alternates: { canonical: "/services/" + item.slug },
    robots: {
      index:
        process.env.EBAY_INDEX_APPROVED === "true" &&
        process.env.SITE_INDEXABLE === "true",
    },
  };
}
export default async function Detail(p: Props) {
  const r = await find(p),
    related = (await catalogue())
      .filter((i) => i.category === r.category && r.id !== i.id)
      .slice(0, 4);
  const schema = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: r.title,
    url: "https://kgautoelectronics.com/services/" + r.slug,
    provider: { "@id": "https://kgautoelectronics.com/#organization" },
  };
  return (
    <main className="max-w-6xl mx-auto py-12 px-5 space-y-8 break-words">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
        }}
      />
      <Link href="/services">← All services</Link>
      <section className="grid md:grid-cols-2 gap-8 border border-white/10 rounded-2xl p-5">
        <div>
          {r.images.map((src, i) => (
            <Image
              unoptimized
              width={640}
              height={480}
              key={src + i}
              src={src}
              alt={r.title + " " + (i + 1)}
              className="mb-3 object-contain"
            />
          ))}
        </div>
        <div className="space-y-5">
          <small>eBay · {r.category}</small>
          <h1 className="font-heading text-3xl font-bold">{r.title}</h1>
          <p className="text-xl">{price(r.amount)}</p>
          <p>{r.description}</p>
          {r.specs.map(([k, v]) => (
            <p key={k}>
              <strong>{k}</strong> {v}
            </p>
          ))}
          {!!r.fit.length && (
            <details>
              <summary>Listed vehicle compatibility</summary>
              {r.fit.map((v, i) => (
                <p key={i}>{v}</p>
              ))}
            </details>
          )}
          <a className="block underline" href={r.url} rel="noopener noreferrer">
            View listing on eBay
          </a>
          <small>Checked {new Date(r.updated).toUTCString()}</small>
        </div>
      </section>
      {direct() && (
        <>
          <nav className="flex flex-wrap gap-4 items-center">
            <a href="#booking" className="p-3 rounded-lg bg-red-700">
              Enquire about this service
            </a>
            <a href="https://wa.me/447305330916">WhatsApp</a>
            <a href="mailto:kgautoelectronics@gmail.com">Email</a>
          </nav>
          <Appointment selected={{ id: r.id, title: r.title }} />
        </>
      )}
      {!!related.length && (
        <>
          <h2>Related listings</h2>
          <Cards items={related} />
        </>
      )}
    </main>
  );
}
