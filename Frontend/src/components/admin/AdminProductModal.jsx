import { useEffect, useState } from "react";
import { X, Upload, Image as ImageIcon, Trash2 } from "lucide-react";
import { api } from "../../api/client";

const EMPTY_FORM = {
  name: "",
  description: "",
  imageUrl: "",
  sku: "",
  brand: "",
  category: "Generator",
  modelNumber: "",
  oemPartNumber: "",
  aftermarketPartNumber: "",
  condition: "New",
  warrantyMonths: 6,
  importerName: "",
  batchNumber: "",
  stockQuantity: 0,
  unitPrice: "",
};

function compressImageToDataUrl(file, maxSize = 640, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Unsupported image format."));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        // JPEG has no transparency: paint white first so PNG cut-outs do not turn black
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function AdminProductModal({ open, product, onClose, onSaved }) {
  const isEdit = Boolean(product?._id);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (product) {
      setForm({
        name: product.name || "",
        description: product.description || "",
        imageUrl: product.imageUrl || "",
        sku: product.sku || "",
        brand: product.brand || "",
        category: product.category || "Generator",
        modelNumber: product.modelNumber || "",
        oemPartNumber: product.oemPartNumber || "",
        aftermarketPartNumber: product.aftermarketPartNumber || "",
        condition: product.condition || "New",
        qualityType: product.qualityType,
        warrantyMonths: product.warrantyMonths ?? 6,
        importerName: product.importerName || "",
        batchNumber: product.batchNumber || "",
        stockQuantity: product.stockQuantity ?? 0,
        unitPrice: product.unitPrice ?? "",
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [open, product]);

  if (!open) return null;

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file (JPG, PNG, or WebP).");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Image file must be 10 MB or smaller.");
      return;
    }
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setForm((prev) => ({ ...prev, imageUrl: dataUrl }));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        imageUrl: form.imageUrl.trim(),
        sku: form.sku.trim() || undefined,
        brand: form.brand.trim(),
        category: form.category,
        modelNumber: form.modelNumber.trim(),
        oemPartNumber: form.oemPartNumber.trim(),
        aftermarketPartNumber: form.aftermarketPartNumber.trim(),
        condition: form.condition,
        qualityType: form.qualityType,
        warrantyMonths: Number(form.warrantyMonths) || 0,
        importerName: form.importerName.trim(),
        batchNumber: form.batchNumber.trim(),
        unitPrice: Number(form.unitPrice),
      };

      if (isEdit) {
        await api(`/api/catalog/parts/${product._id}`, {
          method: "PATCH",
          body: payload,
        });
      } else {
        await api("/api/catalog/parts", {
          method: "POST",
          body: {
            ...payload,
            stockQuantity: Number(form.stockQuantity) || 0,
          },
        });
      }
      onSaved(isEdit ? "Product updated successfully." : "Product added to catalog.");
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-modal-title"
        className="bg-surface-card rounded-3xl border border-surface-border shadow-float w-full max-w-2xl max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-border sticky top-0 bg-surface-card z-10 rounded-t-3xl">
          <div>
            <h2 id="product-modal-title" className="text-lg font-display font-bold text-ink-primary">
              {isEdit ? "Edit Product" : "Add New Product"}
            </h2>
            <p className="text-xs text-ink-secondary">
              {isEdit ? "Update product details, pricing, and image." : "Create a new spare part or product in the catalog."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-md text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Image Upload & Preview */}
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center p-4 rounded-2xl bg-surface-muted border border-surface-border">
            <div className="w-24 h-24 rounded-2xl bg-surface-card border border-surface-border flex items-center justify-center overflow-hidden shrink-0">
              {form.imageUrl ? (
                <img src={form.imageUrl} alt="Product preview" className="w-full h-full object-cover" />
              ) : (
                <ImageIcon className="w-8 h-8 text-ink-muted" />
              )}
            </div>
            <div className="flex-1 space-y-2 w-full">
              <div className="flex flex-wrap items-center gap-2">
                <label className="btn-secondary !py-1.5 !px-3.5 text-xs cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Upload Image
                  <input type="file" accept="image/*" onChange={handleFileChange} className="sr-only" />
                </label>
                {form.imageUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, imageUrl: "" }))}
                    className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400 hover:text-red-700 dark:text-red-300 px-2 py-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
              <input
                type="text"
                placeholder="Or paste an image URL (https://...)"
                value={form.imageUrl.startsWith("data:") ? "" : form.imageUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, imageUrl: e.target.value }))}
                className="w-full rounded-xl bg-surface-card border border-surface-border px-3 py-2 text-xs text-ink-primary placeholder:text-ink-secondary focus:border-ink-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block text-xs font-semibold text-ink-secondary sm:col-span-2">
              Product Name *
              <input
                required
                placeholder="e.g. Oil filter"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1.5 input-rounded bg-surface-card border-surface-border"
              />
            </label>

            <label className="block text-xs font-semibold text-ink-secondary sm:col-span-2">
              Description
              <textarea
                rows={2}
                placeholder="Short product specifications, compatibility, or notes..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="mt-1.5 input-rounded bg-surface-card border-surface-border resize-none"
              />
            </label>

            <label className="block text-xs font-semibold text-ink-secondary">
              Selling Price (BDT) *
              <input
                required
                type="number"
                min={0}
                placeholder="0"
                value={form.unitPrice}
                onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                className="mt-1.5 input-rounded bg-surface-card border-surface-border"
              />
            </label>

            <label className="block text-xs font-semibold text-ink-secondary">
              Category *
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="mt-1.5 input-rounded bg-surface-card border-surface-border"
              >
                <option value="Generator">Generator</option>
                <option value="AC">AC</option>
              </select>
            </label>

            <label className="block text-xs font-semibold text-ink-secondary">
              Brand *
              <input
                required
                placeholder="Brand name"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                className="mt-1.5 input-rounded bg-surface-card border-surface-border"
              />
            </label>

            <label className="block text-xs font-semibold text-ink-secondary">
              SKU
              <input
                placeholder="e.g. GEN-0001"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="mt-1.5 input-rounded bg-surface-card border-surface-border"
              />
            </label>

            <label className="block text-xs font-semibold text-ink-secondary">
              Part #
              <input
                placeholder="Part number"
                value={form.oemPartNumber}
                onChange={(e) => setForm({ ...form, oemPartNumber: e.target.value })}
                className="mt-1.5 input-rounded bg-surface-card border-surface-border"
              />
            </label>

            <label className="block text-xs font-semibold text-ink-secondary">
              Model #
              <input
                placeholder="Model Number"
                value={form.modelNumber}
                onChange={(e) => setForm({ ...form, modelNumber: e.target.value })}
                className="mt-1.5 input-rounded bg-surface-card border-surface-border"
              />
            </label>

            <label className="block text-xs font-semibold text-ink-secondary">
              Warranty (Months)
              <input
                type="number"
                min={0}
                value={form.warrantyMonths}
                onChange={(e) => setForm({ ...form, warrantyMonths: e.target.value })}
                className="mt-1.5 input-rounded bg-surface-card border-surface-border"
              />
            </label>

            <label className="block text-xs font-semibold text-ink-secondary">
              Importer Name *
              <input
                required
                placeholder="e.g. GenacFix Imports"
                value={form.importerName}
                onChange={(e) => setForm({ ...form, importerName: e.target.value })}
                className="mt-1.5 input-rounded bg-surface-card border-surface-border"
              />
            </label>

            <label className="block text-xs font-semibold text-ink-secondary">
              Batch # *
              <input
                required
                placeholder="Batch Number"
                value={form.batchNumber}
                onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
                className="mt-1.5 input-rounded bg-surface-card border-surface-border"
              />
            </label>

            {!isEdit && (
              <label className="block text-xs font-semibold text-ink-secondary">
                Initial Stock Quantity
                <input
                  type="number"
                  min={0}
                  value={form.stockQuantity}
                  onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })}
                  className="mt-1.5 input-rounded bg-surface-card border-surface-border"
                />
              </label>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-surface-border">
            <button type="button" onClick={onClose} className="btn-secondary !py-2 !px-5">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="btn-primary !py-2 !px-6">
              {busy ? "Saving..." : isEdit ? "Save Changes" : "Create Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
