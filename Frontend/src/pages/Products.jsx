import { useEffect, useState } from "react";
import { Search, PackageCheck, AlertCircle, Send } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";

const BRANDS = [
  "All",
  "Cummins",
  "Perkins",
  "Caterpillar",
  "Volvo Penta",
  "Mitsubishi",
  "Doosan",
  "Yanmar",
  "Baudouin",
  "Deutz",
  "MTU",
];

export default function Products() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [brand, setBrand] = useState("All");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [inquiryTarget, setInquiryTarget] = useState(null);
  const [inqForm, setInqForm] = useState({
    name: "",
    phone: "",
    email: "",
    generatorBrand: "",
    engineModel: "",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const canSeePrices =
    user && ["super_admin", "ac_manager", "generator_manager", "customer"].includes(user.role);

  async function loadProducts() {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (brand !== "All") params.set("brand", brand);
      const q = params.toString() ? `?${params.toString()}` : "";
      if (user) {
        const res = await api(`/api/catalog/parts${q}`);
        setProducts(res.parts || []);
      } else {
        const res = await api(`/api/public/products${q}`);
        setProducts(res.products || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
  }, [user?.role, brand]);

  async function submitInquiry(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      await api("/api/public/inquiries", {
        method: "POST",
        body: {
          name: inqForm.name || user?.name || "",
          phone: inqForm.phone || user?.phone || "",
          email: inqForm.email || user?.email || "",
          partId: inquiryTarget?._id,
          partName: inquiryTarget?.name || "",
          generatorBrand: inqForm.generatorBrand,
          engineModel: inqForm.engineModel,
          message: inqForm.message,
        },
      });
      setNotice("Inquiry submitted. Our team will contact you shortly.");
      setInquiryTarget(null);
      setInqForm({ name: "", phone: "", email: "", generatorBrand: "", engineModel: "", message: "" });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
            Multi-Brand Generator Parts
          </p>
          <h1 className="text-3xl font-display font-bold text-ink-primary mt-1">
            Spare Parts &amp; Products Catalog
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            {canSeePrices
              ? "Verified OEM & aftermarket parts with live stock availability and pricing."
              : "Browse verified generator spare parts and stock availability. Log in as a customer to view prices."}
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadProducts();
          }}
          className="flex gap-2 w-full md:w-auto"
        >
          <div className="relative flex-1 md:w-72">
            <Search className="w-4 h-4 text-ink-secondary absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search part, OEM #, model..."
              className="input-soft !pl-10 !py-2.5"
            />
          </div>
          <button type="submit" className="btn-pill-primary !py-2.5 !px-5">
            Search
          </button>
        </form>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2">
        {BRANDS.map((b) => (
          <button
            key={b}
            type="button"
            onClick={() => setBrand(b)}
            className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition ${
              brand === b
                ? "bg-ink-primary text-white border-ink-primary"
                : "bg-surface-card text-ink-secondary border-surface-border hover:border-ink-primary"
            }`}
          >
            {b}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-sm text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-ink-secondary">Loading products...</p>
      ) : products.length === 0 ? (
        <div className="p-8 rounded-2xl border border-surface-border bg-surface-subtle text-center space-y-3">
          <p className="text-sm text-ink-secondary">No matching parts found in catalog.</p>
          <button
            type="button"
            onClick={() => setInquiryTarget({ name: "Custom Part Request" })}
            className="btn-pill-outline"
          >
            Submit Custom Part Inquiry
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {products.map((p) => {
            const avail = p.availableStock ?? Math.max(0, (p.stockQuantity || 0) - (p.reservedQuantity || 0));
            const inStock = avail > 0;
            return (
              <div
                key={p._id}
                className="bg-surface-card rounded-2xl border border-surface-border p-5 flex flex-col justify-between gap-4 hover:shadow-sm transition"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-surface-subtle text-ink-primary">
                      {p.brand}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${
                        inStock
                          ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                          : "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300"
                      }`}
                    >
                      {inStock ? <PackageCheck className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                      {inStock ? `In Stock (${avail})` : "Out of Stock"}
                    </span>
                  </div>
                  <h2 className="font-display font-bold text-lg text-ink-primary">{p.name}</h2>
                  <div className="text-xs text-ink-secondary space-y-1">
                    {p.sku && <p>SKU: <span className="font-mono">{p.sku}</span></p>}
                    {p.oemPartNumber && <p>OEM #: <span className="font-mono">{p.oemPartNumber}</span></p>}
                    {p.modelNumber && <p>Model: {p.modelNumber}</p>}
                    <p>
                      Quality: {p.qualityType || "OEM"} · Condition: {p.condition || "New"} · Warranty:{" "}
                      {p.warrantyMonths ?? 6}m
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-surface-border flex items-center justify-between gap-2">
                  {canSeePrices && p.unitPrice !== undefined ? (
                    <span className="font-display font-bold text-lg text-ink-primary">
                      ৳{Number(p.unitPrice).toLocaleString()}
                    </span>
                  ) : (
                    <span className="text-xs text-ink-secondary">Price on customer login</span>
                  )}
                  <button
                    type="button"
                    onClick={() => setInquiryTarget(p)}
                    className="btn-pill-soft !py-1.5 !px-3.5 !text-xs"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Inquire
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {inquiryTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={submitInquiry}
            className="bg-surface-card rounded-2xl border border-surface-border max-w-md w-full p-6 space-y-4 shadow-float"
          >
            <h3 className="font-display font-bold text-lg">
              Inquire: {inquiryTarget.name}
            </h3>
            {!user && (
              <>
                <input
                  required
                  placeholder="Your Name"
                  value={inqForm.name}
                  onChange={(e) => setInqForm({ ...inqForm, name: e.target.value })}
                  className="input-rounded"
                />
                <input
                  required
                  placeholder="Phone Number"
                  value={inqForm.phone}
                  onChange={(e) => setInqForm({ ...inqForm, phone: e.target.value })}
                  className="input-rounded"
                />
                <input
                  type="email"
                  placeholder="Email (optional)"
                  value={inqForm.email}
                  onChange={(e) => setInqForm({ ...inqForm, email: e.target.value })}
                  className="input-rounded"
                />
              </>
            )}
            <div className="grid grid-cols-2 gap-3">
              <input
                placeholder="Generator Brand"
                value={inqForm.generatorBrand}
                onChange={(e) => setInqForm({ ...inqForm, generatorBrand: e.target.value })}
                className="input-rounded"
              />
              <input
                placeholder="Engine Model"
                value={inqForm.engineModel}
                onChange={(e) => setInqForm({ ...inqForm, engineModel: e.target.value })}
                className="input-rounded"
              />
            </div>
            <textarea
              required
              rows={3}
              placeholder="Quantity needed, serial number, or question..."
              value={inqForm.message}
              onChange={(e) => setInqForm({ ...inqForm, message: e.target.value })}
              className="input-rounded"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInquiryTarget(null)}
                className="btn-pill-outline"
              >
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="btn-pill-primary">
                {submitting ? "Sending..." : "Submit Inquiry"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
