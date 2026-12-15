import { useEffect, useState } from "react";
import { api } from "../../api/client";

export default function InventoryPanel({ role }) {
  const isSuperAdmin = role === "super_admin";
  const [parts, setParts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [subTab, setSubTab] = useState("catalog");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    name: "",
    sku: "",
    brand: "Cummins",
    category: "Generator",
    modelNumber: "",
    oemPartNumber: "",
    aftermarketPartNumber: "",
    condition: "New",
    qualityType: "OEM",
    warrantyMonths: 6,
    importerName: "",
    batchNumber: "",
    stockQuantity: 0,
    unitPrice: 0,
  });

  const [adjust, setAdjust] = useState({ partId: "", delta: 0, reason: "" });

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [pRes, mRes] = await Promise.all([
        api("/api/catalog/parts"),
        api("/api/catalog/stock-movements"),
      ]);
      setParts(pRes.parts || []);
      setMovements(mRes.movements || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function createProduct(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("/api/catalog/parts", {
        method: "POST",
        body: {
          ...form,
          name: form.name.trim(),
          sku: form.sku.trim() || undefined,
          brand: form.brand.trim(),
          modelNumber: form.modelNumber.trim(),
          oemPartNumber: form.oemPartNumber.trim(),
          aftermarketPartNumber: form.aftermarketPartNumber.trim(),
          importerName: form.importerName.trim(),
          batchNumber: form.batchNumber.trim(),
          warrantyMonths: Number(form.warrantyMonths),
          stockQuantity: Number(form.stockQuantity),
          unitPrice: Number(form.unitPrice),
        },
      });
      setMessage("Product added to catalog.");
      setForm({
        ...form,
        name: "",
        sku: "",
        modelNumber: "",
        oemPartNumber: "",
        aftermarketPartNumber: "",
        importerName: "",
        batchNumber: "",
      });
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitAdjustment(e) {
    e.preventDefault();
    if (!adjust.partId) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api(`/api/catalog/parts/${adjust.partId}/adjust-stock`, {
        method: "POST",
        body: { delta: Number(adjust.delta), reason: adjust.reason },
      });
      setMessage("Stock adjusted and movement recorded.");
      setAdjust({ partId: "", delta: 0, reason: "" });
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function deactivateProduct(id) {
    setBusy(true);
    try {
      await api(`/api/catalog/parts/${id}`, { method: "DELETE" });
      setMessage("Product deactivated.");
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab("catalog")}
          className={`px-4 py-1.5 rounded-full text-xs font-medium border ${
            subTab === "catalog"
              ? "bg-ink-primary text-white border-ink-primary"
              : "bg-surface-card text-ink-secondary border-surface-border"
          }`}
        >
          Products &amp; Stock ({parts.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab("movements")}
          className={`px-4 py-1.5 rounded-full text-xs font-medium border ${
            subTab === "movements"
              ? "bg-ink-primary text-white border-ink-primary"
              : "bg-surface-card text-ink-secondary border-surface-border"
          }`}
        >
          Stock Movements ({movements.length})
        </button>
      </div>

      {error && <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-700 dark:text-red-300">{error}</div>}
      {message && <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-sm text-emerald-700 dark:text-emerald-300">{message}</div>}

      {subTab === "catalog" && (
        <div className="space-y-5">
          {isSuperAdmin && (
            <div className="grid lg:grid-cols-2 gap-5">
              <form onSubmit={createProduct} className="bg-surface-card rounded-2xl border border-surface-border p-5 space-y-3">
                <h3 className="font-display font-bold text-base">Add Product / Spare Part</h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input required placeholder="Product Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-rounded" />
                  <input placeholder="SKU" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="input-rounded" />
                  <input required placeholder="Brand (e.g. Cummins)" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="input-rounded" />
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input-rounded">
                    <option value="Generator">Generator</option>
                    <option value="AC">AC</option>
                  </select>
                  <input placeholder="OEM Part #" value={form.oemPartNumber} onChange={(e) => setForm({ ...form, oemPartNumber: e.target.value })} className="input-rounded" />
                  <input placeholder="Model #" value={form.modelNumber} onChange={(e) => setForm({ ...form, modelNumber: e.target.value })} className="input-rounded" />
                  <input required placeholder="Importer Name *" value={form.importerName} onChange={(e) => setForm({ ...form, importerName: e.target.value })} className="input-rounded" />
                  <input required placeholder="Batch # *" value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} className="input-rounded" />
                  <input type="number" min={0} placeholder="Initial Stock" value={form.stockQuantity} onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })} className="input-rounded" />
                  <input type="number" min={0} required placeholder="Selling Price (BDT)" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} className="input-rounded" />
                </div>
                <button type="submit" disabled={busy} className="btn-pill-primary !py-2 !px-5">
                  Create Product
                </button>
              </form>

              <form onSubmit={submitAdjustment} className="bg-surface-card rounded-2xl border border-surface-border p-5 space-y-3">
                <h3 className="font-display font-bold text-base">Adjust Stock Quantity</h3>
                <select required value={adjust.partId} onChange={(e) => setAdjust({ ...adjust, partId: e.target.value })} className="input-rounded">
                  <option value="">Select Product</option>
                  {parts.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} (On hand: {p.stockQuantity}, Reserved: {p.reservedQuantity})
                    </option>
                  ))}
                </select>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input type="number" required placeholder="Delta (+5 or -2)" value={adjust.delta} onChange={(e) => setAdjust({ ...adjust, delta: e.target.value })} className="input-rounded" />
                  <input required placeholder="Reason for adjustment" value={adjust.reason} onChange={(e) => setAdjust({ ...adjust, reason: e.target.value })} className="input-rounded" />
                </div>
                <button type="submit" disabled={busy} className="btn-pill-outline !py-2 !px-5">
                  Record Stock Adjustment
                </button>
              </form>
            </div>
          )}

          <div className="bg-surface-card rounded-2xl border border-surface-border overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-surface-subtle text-xs uppercase text-ink-secondary">
                <tr>
                  <th className="p-3">Part</th>
                  <th className="p-3">Brand / OEM #</th>
                  <th className="p-3">On Hand</th>
                  <th className="p-3">Reserved</th>
                  <th className="p-3">Available</th>
                  <th className="p-3">Selling Price</th>
                  {isSuperAdmin && <th className="p-3">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {loading ? (
                  <tr>
                    <td colSpan={isSuperAdmin ? 7 : 6} className="p-6 text-center text-sm text-ink-secondary">
                      Loading inventory...
                    </td>
                  </tr>
                ) : parts.length === 0 ? (
                  <tr>
                    <td colSpan={isSuperAdmin ? 7 : 6} className="p-6 text-center text-sm text-ink-secondary">
                      No inventory parts found.
                    </td>
                  </tr>
                ) : (
                  parts.map((p) => {
                  const avail = p.availableStock ?? Math.max(0, (p.stockQuantity || 0) - (p.reservedQuantity || 0));
                  return (
                    <tr key={p._id}>
                      <td className="p-3 font-medium">
                        {p.name}
                        {p.sku && <span className="block text-xs text-ink-secondary font-mono">{p.sku}</span>}
                        {(p.importerName || p.batchNumber) && (
                          <span className="block text-xs text-ink-secondary">
                            {[p.importerName && `Importer: ${p.importerName}`, p.batchNumber && `Batch: ${p.batchNumber}`]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-xs">
                        {p.brand}
                        {p.oemPartNumber && <span className="block font-mono text-ink-secondary">{p.oemPartNumber}</span>}
                      </td>
                      <td className="p-3">{p.stockQuantity}</td>
                      <td className="p-3">{p.reservedQuantity}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${avail > 0 ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300" : "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300"}`}>
                          {avail > 0 ? avail : "Out of Stock"}
                        </span>
                      </td>
                      <td className="p-3 font-semibold">৳{Number(p.unitPrice || 0).toLocaleString()}</td>
                      {isSuperAdmin && (
                        <td className="p-3">
                          <button type="button" onClick={() => deactivateProduct(p._id)} className="text-xs text-red-600 dark:text-red-400 hover:underline">
                            Deactivate
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === "movements" && (
        <div className="bg-surface-card rounded-2xl border border-surface-border overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-surface-subtle text-xs uppercase text-ink-secondary">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Product</th>
                <th className="p-3">Type</th>
                <th className="p-3">Qty</th>
                <th className="p-3">On Hand (Before → After)</th>
                <th className="p-3">Reference / Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-sm text-ink-secondary">
                    Loading stock movements...
                  </td>
                </tr>
              ) : movements.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-sm text-ink-secondary">
                    No stock movements recorded yet.
                  </td>
                </tr>
              ) : (
                movements.map((m) => (
                  <tr key={m._id}>
                    <td className="p-3 text-xs text-ink-secondary">{new Date(m.createdAt).toLocaleString()}</td>
                    <td className="p-3 font-medium">{m.partId?.name || "Part"}</td>
                    <td className="p-3 capitalize">{m.movementType}</td>
                    <td className="p-3 font-mono">{m.quantity}</td>
                    <td className="p-3 text-xs">{m.previousOnHand} → {m.newOnHand}</td>
                    <td className="p-3 text-xs">{m.referenceType} {m.referenceId} — {m.reason}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
