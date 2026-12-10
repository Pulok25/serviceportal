import { useEffect, useState } from "react";
import { Snowflake, Zap, Plus, Trash2 } from "lucide-react";
import { api } from "../../api/client";

export default function EquipmentPage() {
  const [equipment, setEquipment] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    category: "AC",
    brand: "",
    model: "",
    capacity: "",
    location: "",
    warrantyDetails: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  async function loadEquipment() {
    setLoading(true);
    setError("");
    try {
      const res = await api("/api/equipment");
      setEquipment(res.equipment || []);
    } catch (err) {
      setError(err.message || "Failed to load equipment");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEquipment();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setFieldErrors({});
    setError("");
    setSubmitting(true);
    try {
      const res = await api("/api/equipment", { method: "POST", body: form });
      setEquipment((prev) => [res.equipment, ...prev]);
      setForm({
        category: "AC",
        brand: "",
        model: "",
        capacity: "",
        location: "",
        warrantyDetails: "",
      });
      setShowForm(false);
    } catch (err) {
      if (Array.isArray(err.details) && err.details.length > 0) {
        const mapped = {};
        for (const d of err.details) mapped[d.path] = d.message;
        setFieldErrors(mapped);
      } else {
        setError(err.message || "Could not save equipment");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleArchive(id) {
    try {
      await api(`/api/equipment/${id}`, { method: "DELETE" });
      setEquipment((prev) => prev.filter((item) => item._id !== id));
    } catch (err) {
      setError(err.message || "Failed to archive equipment");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-brand-navy">My Equipment</h1>
          <p className="text-sm text-slate-600">
            Register your ACs and generators to track service history and book repairs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover"
        >
          <Plus className="w-4 h-4" />
          {showForm ? "Cancel" : "Add Equipment"}
        </button>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-surface-border p-6 shadow-sm space-y-4"
        >
          <h2 className="font-bold text-brand-navy">Register New Equipment</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="eq-cat" className="block text-sm font-medium text-slate-700">
                Category
              </label>
              <select
                id="eq-cat"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm bg-white focus:border-brand focus:outline-none"
              >
                <option value="AC">AC (Air Conditioner)</option>
                <option value="Generator">Generator</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="eq-cap" className="block text-sm font-medium text-slate-700">
                Capacity ({form.category === "Generator" ? "kVA, e.g. 100 kVA" : "Ton, e.g. 1.5 ton"})
              </label>
              <input
                id="eq-cap"
                type="text"
                value={form.capacity}
                onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))}
                placeholder={form.category === "Generator" ? "100 kVA" : "1.5 ton"}
                className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm focus:border-brand focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="eq-brand" className="block text-sm font-medium text-slate-700">
                Brand
              </label>
              <input
                id="eq-brand"
                type="text"
                required
                value={form.brand}
                onChange={(e) => setForm((p) => ({ ...p, brand: e.target.value }))}
                placeholder={form.category === "Generator" ? "Caterpillar / Perkins" : "Gree / Daikin"}
                className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm focus:border-brand focus:outline-none"
              />
              {fieldErrors.brand && <p className="text-xs text-red-600">{fieldErrors.brand}</p>}
            </div>

            <div className="space-y-1">
              <label htmlFor="eq-model" className="block text-sm font-medium text-slate-700">
                Model
              </label>
              <input
                id="eq-model"
                type="text"
                required
                value={form.model}
                onChange={(e) => setForm((p) => ({ ...p, model: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm focus:border-brand focus:outline-none"
              />
              {fieldErrors.model && <p className="text-xs text-red-600">{fieldErrors.model}</p>}
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="eq-loc" className="block text-sm font-medium text-slate-700">
              Installation Location / Address
            </label>
            <input
              id="eq-loc"
              type="text"
              required
              value={form.location}
              onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
              placeholder="e.g. Apt 4B, House 12, Road 7, Banani"
              className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm focus:border-brand focus:outline-none"
            />
            {fieldErrors.location && <p className="text-xs text-red-600">{fieldErrors.location}</p>}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover disabled:opacity-60"
          >
            {submitting ? "Saving..." : "Save Equipment"}
          </button>
        </form>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-surface-border p-8 text-sm text-slate-500">
          Loading equipment...
        </div>
      ) : equipment.length === 0 ? (
        <div className="bg-white rounded-2xl border border-surface-border p-8 text-center space-y-2">
          <p className="font-semibold text-brand-navy text-sm">No equipment registered yet</p>
          <p className="text-xs text-slate-500">
            Click &ldquo;Add Equipment&rdquo; above to register your first AC or Generator.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {equipment.map((eq) => (
            <div
              key={eq._id}
              className="bg-white rounded-2xl border border-surface-border p-5 shadow-sm flex items-start justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <span
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    eq.category === "Generator"
                      ? "bg-amber-50 text-amber-600"
                      : "bg-sky-50 text-sky-600"
                  }`}
                >
                  {eq.category === "Generator" ? (
                    <Zap className="w-5 h-5" />
                  ) : (
                    <Snowflake className="w-5 h-5" />
                  )}
                </span>
                <div className="space-y-1">
                  <p className="font-bold text-brand-navy text-sm">
                    {eq.brand} {eq.model}
                  </p>
                  <p className="text-xs text-slate-500">
                    {eq.category}
                    {eq.capacity ? ` • ${eq.capacity}` : ""}
                  </p>
                  <p className="text-xs text-slate-600">{eq.location}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleArchive(eq._id)}
                aria-label={`Archive ${eq.brand} ${eq.model}`}
                className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
