import { useEffect, useMemo, useState } from "react";
import { MessageCircle, Search } from "lucide-react";
import { api } from "../api/client";
import { SectionHeader } from "../components/ui";
import PartIllustration from "../components/ui/PartIllustration";
import { whatsappLink } from "../config/site";
import { PART_CATEGORIES, partCategory, partDisplayName, samplePartNumber } from "../utils/partDisplay";

export default function Products() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [error, setError] = useState("");

  useEffect(() => {
    api("/api/public/products")
      .then((res) =>
        setProducts(
          (res.products || []).map((p) => ({
            id: p._id,
            image: p.imageUrl || "",
            name: partDisplayName(p),
            category: partCategory(p),
            number: samplePartNumber(p),
          }))
        )
      )
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(
    () => ["All", ...PART_CATEGORIES.filter((c) => products.some((p) => p.category === c))],
    [products]
  );

  const query = search.trim().toLowerCase();
  const visible = products.filter(
    (p) =>
      (category === "All" || p.category === category) &&
      (!query || `${p.name} ${p.number} ${p.category || ""}`.toLowerCase().includes(query))
  );

  return (
    <div className="container-page section-y space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <SectionHeader
          as="h1"
          title="Spare parts catalog"
          description="Browse sample generator spare parts. Prices are shown in the live service."
          className="!mb-0"
        />
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-ink-secondary absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            aria-label="Search parts"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search part or number"
            className="input-field !pl-10"
          />
        </div>
      </div>

      {categories.length > 1 && (
        <div role="group" aria-label="Part category" className="flex gap-2 overflow-x-auto pb-2">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={`px-3.5 py-1.5 rounded-md text-sm font-medium whitespace-nowrap border transition-colors ${
                category === c
                  ? "bg-brand text-white border-brand"
                  : "bg-surface-card text-ink-secondary border-surface-border hover:border-ink-primary"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div role="alert" className="p-3 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-ink-secondary">Loading products...</p>
      ) : visible.length === 0 ? (
        !error && (
          <div className="p-8 rounded-lg border border-surface-border bg-surface-subtle text-center space-y-4">
            <p className="text-sm text-ink-secondary">No matching parts found in the sample catalogue.</p>
            <a href={whatsappLink()} target="_blank" rel="noreferrer" className="btn-secondary">
              <MessageCircle className="w-4 h-4" />
              WhatsApp us
            </a>
          </div>
        )
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {visible.map((p) => (
            <article
              key={p.id}
              className="card-lift bg-surface-card rounded-lg border border-surface-border p-5 flex flex-col gap-4"
            >
              {p.image ? (
                <div className="aspect-[4/3] overflow-hidden rounded-md border border-surface-border bg-white">
                  <img src={p.image} alt={p.name} loading="lazy" decoding="async" className="w-full h-full object-contain" />
                </div>
              ) : (
                <PartIllustration category={p.category} />
              )}
              <div className="flex-1 space-y-2">
                <h2 className="font-display font-semibold text-lg text-ink-primary">{p.name}</h2>
                <p className="text-sm text-ink-secondary">
                  Sample part number: <span className="font-mono">{p.number}</span>
                </p>
              </div>
              <div className="pt-4 border-t border-surface-border flex items-center justify-between gap-2">
                <span className="text-sm text-ink-secondary">Sample part</span>
                <a
                  href={whatsappLink(`Hello GenacFix, I want to inquire about ${p.name} (${p.number}).`)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Inquire about ${p.name} on WhatsApp`}
                  className="btn-secondary !py-2 !px-4"
                >
                  <MessageCircle className="w-4 h-4" />
                  Inquire
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
