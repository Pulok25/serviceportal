import { useEffect, useState } from "react";
import { api } from "../../api/client";
import InventoryPanel from "../../components/portal/InventoryPanel";
import ProcurementPanel from "../../components/portal/ProcurementPanel";
import BusinessOpsPanel from "../../components/portal/BusinessOpsPanel";

const ROLE_LABEL = {
  super_admin: "Super Admin",
  ac_manager: "AC Manager",
  generator_manager: "Generator Manager",
  technician: "Technician",
};

const EMPTY_STAFF = {
  name: "",
  email: "",
  password: "",
  phone: "",
  role: "technician",
  techQualifications: ["AC"],
};

function Notice({ tone, children }) {
  const cls =
    tone === "error"
      ? "bg-red-50 border-red-200 text-red-700"
      : "bg-emerald-50 border-emerald-200 text-emerald-700";
  return <div role="alert" className={`p-3 rounded-xl border text-sm ${cls}`}>{children}</div>;
}

export default function AdminConsole() {
  const [tab, setTab] = useState("staff");
  const [staff, setStaff] = useState([]);
  const [settings, setSettings] = useState(null);
  const [logs, setLogs] = useState([]);
  const [form, setForm] = useState(EMPTY_STAFF);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadStaff() {
    const res = await api("/api/admin/staff");
    setStaff(res.staff);
  }

  useEffect(() => {
    setError("");
    if (tab === "staff") loadStaff().catch((e) => setError(e.message));
    if (tab === "settings")
      api("/api/admin/settings").then((r) => setSettings(r.settings)).catch((e) => setError(e.message));
    if (tab === "audit")
      api("/api/admin/audit-logs?limit=100").then((r) => setLogs(r.logs)).catch((e) => setError(e.message));
  }, [tab]);

  async function run(fn, successText) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
      setMessage(successText);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function createStaff(e) {
    e.preventDefault();
    run(async () => {
      const body = { ...form };
      if (form.role !== "technician") delete body.techQualifications;
      await api("/api/admin/staff", { method: "POST", body });
      setForm(EMPTY_STAFF);
      await loadStaff();
    }, "Account created.");
  }

  function toggleActive(member) {
    run(async () => {
      await api(`/api/admin/staff/${member._id}/status`, {
        method: "PATCH",
        body: { isActive: !member.isActive },
      });
      await loadStaff();
    }, member.isActive ? "Account deactivated." : "Account activated.");
  }

  function saveSettings(e) {
    e.preventDefault();
    run(async () => {
      const res = await api("/api/admin/settings", {
        method: "PATCH",
        body: {
          scheduledVisitFee: Number(settings.scheduledVisitFee),
          emergencyVisitFee: Number(settings.emergencyVisitFee),
          headTechnicianCharge: Number(settings.headTechnicianCharge ?? 1000),
          labourCharge: Number(settings.labourCharge ?? 800),
          emergencyStartHour: settings.emergencyStartHour,
          emergencyEndHour: settings.emergencyEndHour,
          paymentNumber: settings.paymentNumber || "",
          whatsappNumber: settings.whatsappNumber || "",
          vatRate: settings.vatRate === null || settings.vatRate === "" ? null : Number(settings.vatRate),
        },
      });
      setSettings(res.settings);
    }, "Settings saved.");
  }

  const tabs = [
    { key: "staff", label: "Staff" },
    { key: "inventory", label: "Products & Stock" },
    { key: "procurement", label: "Procurement & Finance" },
    { key: "operations", label: "Customers, AMC & Reports" },
    { key: "settings", label: "Settings" },
    { key: "audit", label: "Audit log" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-brand-navy">Super Admin console</h1>
        <p className="text-sm text-slate-500">Accounts, visit fees, emergency hours and the audit trail.</p>
      </div>

      <div className="flex gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border ${
              tab === t.key ? "bg-brand text-white border-brand" : "bg-white text-slate-700 border-surface-border"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <Notice tone="error">{error}</Notice>}
      {message && <Notice>{message}</Notice>}

      {tab === "staff" && (
        <div className="grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-6">
          <div className="bg-white rounded-2xl border border-surface-border shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="p-3">Name</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Status</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {staff.map((m) => (
                  <tr key={m._id}>
                    <td className="p-3">
                      <div className="font-semibold text-slate-800">{m.name}</div>
                      <div className="text-xs text-slate-500">{m.email}</div>
                    </td>
                    <td className="p-3 text-slate-700">{ROLE_LABEL[m.role] || m.role}</td>
                    <td className="p-3">{m.isActive ? "Active" : "Inactive"}</td>
                    <td className="p-3 text-right">
                      {m.role !== "super_admin" && (
                        <button
                          disabled={busy}
                          onClick={() => toggleActive(m)}
                          className="text-xs font-semibold text-brand disabled:opacity-50"
                        >
                          {m.isActive ? "Deactivate" : "Activate"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form onSubmit={createStaff} className="bg-white rounded-2xl border border-surface-border shadow-sm p-6 space-y-3">
            <h2 className="text-sm font-bold text-brand-navy">Create account</h2>
            <input required placeholder="Full name" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-surface-border text-sm" />
            <input required type="email" placeholder="Email" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-surface-border text-sm" />
            <input required placeholder="Phone" value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-surface-border text-sm" />
            <input required type="password" minLength={8} placeholder="Temporary password (min 8)" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-surface-border text-sm" />
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-surface-border text-sm">
              <option value="technician">Technician</option>
              <option value="ac_manager">AC Manager</option>
              <option value="generator_manager">Generator Manager</option>
            </select>
            {form.role === "technician" && (
              <fieldset className="text-sm text-slate-700 space-y-1">
                <legend className="text-xs font-semibold text-slate-600">Qualifications</legend>
                {["AC", "Generator"].map((q) => (
                  <label key={q} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.techQualifications.includes(q)}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          techQualifications: e.target.checked
                            ? [...form.techQualifications, q]
                            : form.techQualifications.filter((x) => x !== q),
                        })
                      }
                    />
                    {q}
                  </label>
                ))}
              </fieldset>
            )}
            <button disabled={busy} className="w-full px-4 py-2 rounded-xl bg-brand text-white text-sm font-semibold disabled:opacity-50">
              Create account
            </button>
          </form>
        </div>
      )}

      {tab === "settings" && settings && (
        <form onSubmit={saveSettings} className="bg-white rounded-2xl border border-surface-border shadow-sm p-6 grid sm:grid-cols-2 gap-4">
          {[
            ["scheduledVisitFee", "Scheduled visit fee (BDT)", "number"],
            ["emergencyVisitFee", "Emergency visit fee (BDT)", "number"],
            ["headTechnicianCharge", "Head Technician Charge (BDT)", "number"],
            ["labourCharge", "Labour Charge (BDT)", "number"],
            ["emergencyStartHour", "Emergency start (HH:MM)", "text"],
            ["emergencyEndHour", "Emergency end (HH:MM)", "text"],
            ["paymentNumber", "bKash / Nagad number", "text"],
            ["whatsappNumber", "WhatsApp number", "text"],
          ].map(([key, label, type]) => (
            <label key={key} className="text-xs font-semibold text-slate-600">
              {label}
              <input
                type={type}
                value={settings[key] ?? ""}
                onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-surface-border text-sm font-normal text-slate-800"
              />
            </label>
          ))}
          <div className="sm:col-span-2">
            <button disabled={busy} className="px-4 py-2 rounded-xl bg-brand text-white text-sm font-semibold disabled:opacity-50">
              Save settings
            </button>
          </div>
        </form>
      )}

      {tab === "inventory" && <InventoryPanel role="super_admin" />}
      {tab === "procurement" && <ProcurementPanel role="super_admin" />}
      {tab === "operations" && <BusinessOpsPanel role="super_admin" />}

      {tab === "audit" && (
        <div className="bg-white rounded-2xl border border-surface-border shadow-sm overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr>
                <th className="p-3">When</th>
                <th className="p-3">Actor</th>
                <th className="p-3">Action</th>
                <th className="p-3">Entity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {logs.map((l) => (
                <tr key={l._id}>
                  <td className="p-3 whitespace-nowrap">{new Date(l.createdAt).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</td>
                  <td className="p-3">{l.actorId?.name || "—"} <span className="text-slate-400">({l.actorRole})</span></td>
                  <td className="p-3 font-mono">{l.action}</td>
                  <td className="p-3">{l.entityType}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
