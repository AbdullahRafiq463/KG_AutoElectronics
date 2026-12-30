import Image from "next/image";
import Link from "next/link";
import { catalogue, price, type Listing } from "@/lib/services/catalogue";
export function Cards({ items }: { items: Listing[] }) {
  return (
    <div className="grid grid-cols-1 min-[400px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-4">
      {items.map((item) => (
        <Link
          prefetch={false}
          key={item.id}
          href={"/services/" + item.slug}
          className="group flex flex-col bg-neutral-900 rounded-xl border border-white/10 overflow-hidden hover:border-red-500"
        >
          <div className="relative aspect-[4/3] grid place-items-center bg-neutral-950">
            {item.images.length ? (
              <Image
                src={item.images[0]}
                alt={item.title}
                fill
                unoptimized
                className="object-contain"
              />
            ) : (
              <span className="font-heading text-red-500 font-bold">
                KG AUTO
              </span>
            )}
          </div>
          <div className="p-4 flex flex-col gap-2 grow">
            <small className="text-neutral-400">{item.category}</small>
            <h3 className="font-semibold break-words">{item.title}</h3>
            <p className="mt-auto pt-3">{price(item.amount)}</p>
            <span className="text-red-400">View details →</span>
            <small className="text-neutral-400">
              Checked {new Date(item.updated).toUTCString()}
            </small>
          </div>
        </Link>
      ))}
    </div>
  );
}
export type Query = Record<string, string | undefined>;
export default async function Catalogue({
  query = {},
  home = false,
}: {
  query?: Query;
  home?: boolean;
}) {
  const all = await catalogue();
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const terms = (query.q || "").slice(0, 100).split(/\s+/).map(norm);
  const matches = all.filter((r) => {
    const text = norm(
      [r.title, r.category, r.description, ...r.fit, ...r.specs.flat()].join(
        " ",
      ),
    );
    return (
      (!query.category || query.category === r.category) &&
      (!query.brand || r.makes.includes(query.brand)) &&
      terms.every((t) => text.includes(t))
    );
  });
  if (query.sort === "price")
    matches.sort((a, b) => (a.amount ?? Infinity) - (b.amount ?? Infinity));
  if (query.sort === "title")
    matches.sort((a, b) => a.title.localeCompare(b.title));
  const page = Math.max(
    1,
    Math.min(
      Math.ceil(matches.length / 20),
      Number.parseInt(query.page || "1") || 1,
    ),
  );
  const url = (n: number) =>
    "/services?" +
    new URLSearchParams({
      q: query.q || "",
      brand: query.brand || "",
      category: query.category || "",
      sort: query.sort || "",
      page: String(n),
    });
  return (
    <section
      id="services"
      className="max-w-[1600px] mx-auto w-full px-5 py-12 space-y-6"
    >
      <h2 className="text-3xl font-heading font-bold">eBay repair listings</h2>
      {!home && (
        <form
          action="/services"
          className="grid grid-cols-2 lg:grid-cols-6 gap-3 [&_select]:bg-neutral-900 [&_select]:p-3 [&_select]:min-w-0"
        >
          <input
            type="search"
            className="col-span-2 bg-neutral-900 p-3"
            name="q"
            aria-label="Find repairs"
            placeholder="Vehicle, part number or fault"
            defaultValue={query.q}
          />
          <select name="brand" aria-label="Make" defaultValue={query.brand}>
            <option value="">All makes</option>
            {[...new Set(all.flatMap((r) => r.makes))].sort().map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select
            name="category"
            aria-label="Category"
            defaultValue={query.category}
          >
            <option value="">All categories</option>
            {[...new Set(all.map((r) => r.category).filter(Boolean))]
              .sort()
              .map((x) => (
                <option key={x}>{x}</option>
              ))}
          </select>
          <select name="sort" aria-label="Order" defaultValue={query.sort}>
            <option value="">Default order</option>
            <option value="price">Price ↑</option>
            <option value="title">Title A–Z</option>
          </select>
          <button className="bg-red-700 rounded-lg">Search</button>
        </form>
      )}
      {!matches.length ? (
        <p>
          No matching listings.{" "}
          <Link className="underline" href="/services">
            Reset filters
          </Link>
        </p>
      ) : (
        <Cards
          items={
            home
              ? matches.slice(0, 5)
              : matches.slice((page - 1) * 20, page * 20)
          }
        />
      )}
      <nav className="flex gap-4 underline">
        {home ? (
          <Link href="/services">Browse all listings</Link>
        ) : (
          <>
            {page > 1 && <Link href={url(page - 1)}>Previous</Link>}
            {matches.length > page * 20 && (
              <Link href={url(page + 1)}>Next</Link>
            )}
          </>
        )}
      </nav>
    </section>
  );
}
