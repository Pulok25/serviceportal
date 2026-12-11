import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { api } from "../../api/client";

const EMPTY_SERVICE = {
  name: "",
  description: "",
  indicativePrice: "",
  category: "AC",
  code: "repair",
  defaultDurationMinutes: 90,
};

const SERVICE_CODES = [
  { value: "installation", label: "Installation" },
  { value: "maintenance", label: "Preventive Maintenance" },
  { value: "repair", label: "Repair / Troubleshooting" },
  { value: "inspection", label: "Technical Inspection" },
  { value: "load_test", label: "Load Bank Test (Generator)" },
];

export default function AdminServiceModal({ open, service, onClose, onSaved }) {
  const isEdit = Boolean(service?._id);
  const [form, setForm] = useState(EMPTY_SERVICE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (service) {
      setForm({
        name: service.name || "",
        description: service.description || "",
        indicativePrice: service.indicativePrice || "",
        category: service.category || "AC",
        code: service.code || "repair",
        defaultDurationMinutes: service.defaultDurationMinutes ?? 90,
      });
    } else {
      setForm(EMPTY_SERVICE);
    }
  }, [open, service]);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        indicativePrice: form.indicativePrice.trim(),
        category: form.category,
        code: form.code,
        defaultDurationMinutes: Number(form.defaultDurationMinutes) || 90,
      };

      if (isEdit) {
        await api(`/api/catalog/service-types/${service._id}`, {
          method: "PATCH",
          body: payload,
        });
      } else {
        await api("/api/catalog/service-types", {
          method: "POST",
          body: payload,
        });
      }
      onSaved(isEdit ? "Service updated successfully." : "Service created successfully.");
      onClose();
    } catch (err) {
      const detailMsg = err.details?.length
        ? err.details.map((d) => (d.path ? `${d.path}: ${d.message}` : d.message)).join("; ")
        : "";
      setError(detailMsg ? `${err.message}: ${detailMsg}` : err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="service-modal-title"
        className="bg-white rounded-3xl border border-surface-border shadow-float w-full max-w-lg max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-border sticky top-0 bg-white z-10 rounded-t-3xl">
          <div>
            <h2 id="service-modal-title" className="text-lg font-display font-bold text-ink-primary">
              {isEdit ? "Edit Service & Price" : "Add New Service"}
            </h2>
            <p className="text-xs text-ink-secondary">
              {isEdit ? "Update service name, description, or current price." : "Define a service offering and its indicative price."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-full text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <label className="block text-xs font-semibold text-ink-secondary">
            Service Name *
            <input
              required
              placeholder="e.g. AC Master Overhaul & Gas Check"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1.5 input-rounded bg-white border-surface-border"
            />
          </label>

          <label className="block text-xs font-semibold text-ink-secondary">
            Description
            <textarea
              rows={3}
              placeholder="Scope of work, inspection checklist, or what is included..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="mt-1.5 input-rounded bg-white border-surface-border resize-none"
            />
          </label>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block text-xs font-semibold text-ink-secondary">
              Service Price *
              <input
                required
                placeholder="e.g. BDT 2,500"
                value={form.indicativePrice}
                onChange={(e) => setForm({ ...form, indicativePrice: e.target.value })}
                className="mt-1.5 input-rounded bg-white border-surface-border"
              />
            </label>

            <label className="block text-xs font-semibold text-ink-secondary">
              Category *
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="mt-1.5 input-rounded bg-white border-surface-border"
              >
                <option value="AC">AC</option>
                <option value="Generator">Generator</option>
              </select>
            </label>

            <label className="block text-xs font-semibold text-ink-secondary">
              Service Type Code *
              <select
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="mt-1.5 input-rounded bg-white border-surface-border"
              >
                {SERVICE_CODES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold text-ink-secondary">
              Est. Duration (Minutes)
              <input
                type="number"
                min={15}
                max={480}
                value={form.defaultDurationMinutes}
                onChange={(e) => setForm({ ...form, defaultDurationMinutes: e.target.value })}
                className="mt-1.5 input-rounded bg-white border-surface-border"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-surface-border">
            <button type="button" onClick={onClose} className="btn-pill-outline !py-2 !px-5">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="btn-pill-primary !py-2 !px-6">
              {busy ? "Saving..." : isEdit ? "Update Service" : "Create Service"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
