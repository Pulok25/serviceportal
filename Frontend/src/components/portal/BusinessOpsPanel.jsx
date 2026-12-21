import { useEffect, useState } from "react";
import { Download, Eye, Plus, Printer, Trash2 } from "lucide-react";
import { api } from "../../api/client";
import StatusBadge from "../StatusBadge";
import InvoicePreviewModal from "../invoice/InvoicePreviewModal";
import { formatCurrency, normalizeInvoiceData } from "../../utils/invoiceMapper";
import { downloadInvoicePdf } from "../../utils/invoicePdf";

function normalizeSection(s) {
  return s === "invoices" ? "finance" : s;
}

export default function BusinessOpsPanel({ role, initialSection = "customers" }) {
  const isSuperAdmin = role === "super_admin";
  const [section, setSection] = useState(normalizeSection(initialSection));
  const [customers, setCustomers] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [maintenance, setMaintenance] = useState([]);
  const [amcContracts, setAmcContracts] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [opReport, setOpReport] = useState(null);
  const [finReport, setFinReport] = useState(null);
  const [publicInfo, setPublicInfo] = useState(null);
  const [previewInvoice, setPreviewInvoice] = useState(null);
  const [autoPrintInvoice, setAutoPrintInvoice] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    setSection(normalizeSection(initialSection));
  }, [initialSection]);

  const [genForm, setGenForm] = useState({
    ownerId: "",
    category: "Generator",
    brand: "Cummins",
    model: "",
    kvaCapacity: "",
    engineModel: "",
    engineSerialNumber: "",
    importDate: "",
    currentHourMeter: 0,
    location: "",
  });

  const [invForm, setInvForm] = useState({
    customerId: "",
    invoiceType: "combined",
    items: [{ description: "Generator Service & Spare Parts", quantity: 1, unitPrice: 0 }],
    transportationCost: 0,
    otherCharges: 0,
  });

  const [amcForm, setAmcForm] = useState({
    customerId: "",
    contractType: "monthly",
    equipmentId: "",
    startDate: "",
    endDate: "",
    contractAmount: 0,
  });

  async function loadAll() {
    setError("");
    try {
      const calls = [
        api("/api/customers"),
        api("/api/equipment/all"),
        api("/api/quotations"),
        api("/api/invoices"),
        api("/api/maintenance"),
        api("/api/amc"),
        api("/api/inquiries"),
        api("/api/notifications"),
        api("/api/reports/operational"),
        api("/api/public/info").catch(() => ({ data: null })),
      ];
      if (isSuperAdmin) calls.push(api("/api/reports/financial"));

      const res = await Promise.all(calls);
      setCustomers(res[0].customers || []);
      setEquipment(res[1].equipment || []);
      setQuotations(res[2].quotations || []);
      setInvoices(res[3].invoices || []);
      setMaintenance(res[4].schedules || []);
      setAmcContracts(res[5].contracts || []);
      setInquiries(res[6].inquiries || []);
      setNotifications(res[7].notifications || []);
      setOpReport(res[8].report || null);
      setPublicInfo(res[9]?.data || null);
      if (isSuperAdmin) setFinReport(res[10].report || null);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, [isSuperAdmin]);

  async function registerGenerator(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await api("/api/equipment/staff", {
        method: "POST",
        body: {
          ...genForm,
          kvaCapacity: genForm.kvaCapacity ? Number(genForm.kvaCapacity) : null,
          currentHourMeter: Number(genForm.currentHourMeter) || 0,
          importDate: genForm.importDate ? new Date(genForm.importDate).toISOString() : null,
        },
      });
      setMessage("Generator/Equipment registered.");
      setGenForm({ ...genForm, model: "", engineModel: "", engineSerialNumber: "", location: "" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  function updateInvItem(index, patch) {
    setInvForm((prev) => ({
      ...prev,
      items: prev.items.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    }));
  }

  function addInvItem() {
    setInvForm((prev) => ({
      ...prev,
      items: [...prev.items, { description: "", quantity: 1, unitPrice: 0 }],
    }));
  }

  function removeInvItem(index) {
    setInvForm((prev) => ({
      ...prev,
      items: prev.items.length > 1 ? prev.items.filter((_, idx) => idx !== index) : prev.items,
    }));
  }

  function previewDraftInvoice() {
    const selectedCustomer = customers.find((c) => c._id === invForm.customerId) || null;
    const draftItems = invForm.items
      .filter((item) => item.description.trim())
      .map((item) => {
        const qty = Math.max(1, Number(item.quantity) || 1);
        const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
        return {
          description: item.description.trim(),
          quantity: qty,
          unitPrice,
          total: qty * unitPrice,
        };
      });
    const partsCost = draftItems.reduce((sum, item) => sum + item.total, 0);
    const transport = Math.max(0, Number(invForm.transportationCost) || 0);
    const other = Math.max(0, Number(invForm.otherCharges) || 0);
    const subtotal = partsCost + transport + other;

    setAutoPrintInvoice(false);
    setPreviewInvoice({
      invoiceNumber: "DRAFT-PREVIEW",
      invoiceType: invForm.invoiceType,
      customerId: selectedCustomer || { name: "Select Customer" },
      status: "Draft",
      paymentStatus: "Unpaid",
      items: draftItems,
      partsCost,
      transportationCost: transport,
      otherCharges: other,
      subtotal,
      vatRate: 0,
      vatAmount: 0,
      totalAmount: subtotal,
      paidAmount: 0,
      balanceDue: subtotal,
      createdAt: new Date().toISOString(),
    });
  }

  async function createInvoice(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      const validItems = invForm.items
        .filter((item) => item.description.trim() && Number(item.unitPrice) >= 0)
        .map((item) => ({
          description: item.description.trim(),
          quantity: Math.max(1, Number(item.quantity) || 1),
          unitPrice: Math.max(0, Number(item.unitPrice) || 0),
        }));

      await api("/api/invoices", {
        method: "POST",
        body: {
          customerId: invForm.customerId,
          invoiceType: invForm.invoiceType,
          transportationCost: Number(invForm.transportationCost) || 0,
          otherCharges: Number(invForm.otherCharges) || 0,
          items: validItems,
        },
      });
      setMessage("Invoice created with snapshot of Head Tech & Labour rates.");
      setInvForm({
        customerId: "",
        invoiceType: "combined",
        items: [{ description: "Generator Service & Spare Parts", quantity: 1, unitPrice: 0 }],
        transportationCost: 0,
        otherCharges: 0,
      });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function recordPartialPayment(inv) {
    const amountStr = window.prompt(`Enter payment amount (Balance due: ৳${inv.balanceDue}):`, String(inv.balanceDue));
    if (!amountStr) return;
    try {
      await api(`/api/invoices/${inv._id}/payments`, {
        method: "POST",
        body: { amount: Number(amountStr), method: "Cash" },
      });
      setMessage("Payment recorded.");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function createAmc(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await api("/api/amc", {
        method: "POST",
        body: {
          customerId: amcForm.customerId,
          contractType: amcForm.contractType,
          coveredGenerators: [amcForm.equipmentId],
          startDate: new Date(amcForm.startDate).toISOString(),
          endDate: new Date(amcForm.endDate).toISOString(),
          contractAmount: Number(amcForm.contractAmount) || 0,
        },
      });
      setMessage("AMC contract created.");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function completeMaintenance(id) {
    try {
      await api(`/api/maintenance/${id}/complete`, { method: "PATCH", body: {} });
      setMessage("Maintenance marked completed and next schedule calculated.");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  const sections = [
    { key: "customers", label: "Customers & Generators" },
    { key: "finance", label: "Quotes & Invoices" },
    { key: "amc", label: "Maintenance & AMC" },
    { key: "alerts", label: `Inquiries & Alerts (${notifications.filter((n) => !n.isRead).length})` },
    { key: "reports", label: "Reports" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {sections.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setSection(s.key)}
            className={`px-4 py-1.5 rounded-full text-xs font-medium border ${
              section === s.key
                ? "bg-ink-primary text-white border-ink-primary"
                : "bg-surface-card text-ink-secondary border-surface-border"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {error && <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-700 dark:text-red-300">{error}</div>}
      {message && <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-sm text-emerald-700 dark:text-emerald-300">{message}</div>}

      {section === "customers" && (
        <div className="space-y-5">
          <form onSubmit={registerGenerator} className="bg-surface-card rounded-2xl border border-surface-border p-5 space-y-3">
            <h3 className="font-display font-bold text-base">Register Customer Generator</h3>
            <div className="grid sm:grid-cols-3 gap-3">
              <select required value={genForm.ownerId} onChange={(e) => setGenForm({ ...genForm, ownerId: e.target.value })} className="input-rounded">
                <option value="">Select Customer</option>
                {customers.map((c) => <option key={c._id} value={c._id}>{c.name} ({c.phone})</option>)}
              </select>
              <input required placeholder="Brand (e.g. Cummins)" value={genForm.brand} onChange={(e) => setGenForm({ ...genForm, brand: e.target.value })} className="input-rounded" />
              <input required placeholder="Generator Model" value={genForm.model} onChange={(e) => setGenForm({ ...genForm, model: e.target.value })} className="input-rounded" />
              <input type="number" placeholder="kVA Capacity" value={genForm.kvaCapacity} onChange={(e) => setGenForm({ ...genForm, kvaCapacity: e.target.value })} className="input-rounded" />
              <input placeholder="Engine Model" value={genForm.engineModel} onChange={(e) => setGenForm({ ...genForm, engineModel: e.target.value })} className="input-rounded" />
              <input placeholder="Engine Serial #" value={genForm.engineSerialNumber} onChange={(e) => setGenForm({ ...genForm, engineSerialNumber: e.target.value })} className="input-rounded" />
              <input type="date" title="Import Date (18-month warranty)" value={genForm.importDate} onChange={(e) => setGenForm({ ...genForm, importDate: e.target.value })} className="input-rounded" />
              <input type="number" placeholder="Hour Meter" value={genForm.currentHourMeter} onChange={(e) => setGenForm({ ...genForm, currentHourMeter: e.target.value })} className="input-rounded" />
              <input required placeholder="Site Location" value={genForm.location} onChange={(e) => setGenForm({ ...genForm, location: e.target.value })} className="input-rounded" />
            </div>
            <button type="submit" className="btn-pill-primary !py-2 !px-5">Register Generator</button>
          </form>

          <div className="grid sm:grid-cols-2 gap-3">
            {equipment.map((eq) => (
              <div key={eq._id} className="bg-surface-card rounded-2xl border border-surface-border p-4 space-y-1 text-sm">
                <div className="flex justify-between">
                  <strong>{eq.brand} {eq.model}</strong>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-surface-subtle">{eq.currentHourMeter || 0}h</span>
                </div>
                <p className="text-xs text-ink-secondary">
                  Owner: {eq.ownerId?.name} · {eq.location}
                </p>
                <p className="text-xs text-ink-secondary">
                  Warranty: {eq.warrantyNeedsVerification ? "Needs Import Date Verification" : eq.warrantyEndAt ? `Valid until ${new Date(eq.warrantyEndAt).toLocaleDateString()}` : "Not set"}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {section === "finance" && (
        <div className="space-y-5">
          <form onSubmit={createInvoice} className="bg-surface-card rounded-2xl border border-surface-border p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base">
                Create Invoice (Auto-applies Head Tech &amp; Labour Rates)
              </h3>
              <button
                type="button"
                onClick={previewDraftInvoice}
                className="btn-pill-outline !py-1.5 !px-3.5 !text-xs"
              >
                <Eye className="w-3.5 h-3.5" />
                Preview Draft
              </button>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <select required value={invForm.customerId} onChange={(e) => setInvForm({ ...invForm, customerId: e.target.value })} className="input-rounded">
                <option value="">Select Customer</option>
                {customers.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
              <select value={invForm.invoiceType} onChange={(e) => setInvForm({ ...invForm, invoiceType: e.target.value })} className="input-rounded">
                <option value="combined">Combined (Service + Parts)</option>
                <option value="service">Service Only</option>
                <option value="parts">Parts Only</option>
                <option value="amc">AMC</option>
              </select>
              <input type="number" min={0} placeholder="Transport Cost (৳)" value={invForm.transportationCost} onChange={(e) => setInvForm({ ...invForm, transportationCost: e.target.value })} className="input-rounded" />
              <input type="number" min={0} placeholder="Other Charges (৳)" value={invForm.otherCharges} onChange={(e) => setInvForm({ ...invForm, otherCharges: e.target.value })} className="input-rounded" />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-secondary uppercase tracking-wide">
                  Invoice Line Items ({invForm.items.length})
                </span>
                <button
                  type="button"
                  onClick={addInvItem}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Item Row
                </button>
              </div>
              {invForm.items.map((item, idx) => (
                <div key={idx} className="grid sm:grid-cols-[1fr_100px_140px_auto] gap-2 items-center">
                  <input
                    required
                    placeholder="Product / Service Description"
                    value={item.description}
                    onChange={(e) => updateInvItem(idx, { description: e.target.value })}
                    className="input-rounded !py-2"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="Qty"
                    value={item.quantity}
                    onChange={(e) => updateInvItem(idx, { quantity: e.target.value })}
                    className="input-rounded !py-2"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Unit Price (৳)"
                    value={item.unitPrice}
                    onChange={(e) => updateInvItem(idx, { unitPrice: e.target.value })}
                    className="input-rounded !py-2"
                  />
                  <button
                    type="button"
                    onClick={() => removeInvItem(idx)}
                    disabled={invForm.items.length === 1}
                    aria-label="Remove item row"
                    className="p-2 rounded-xl border border-surface-border text-ink-secondary hover:text-red-600 disabled:opacity-40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-ink-secondary">
                Items + Extra Charges Subtotal:{" "}
                <strong className="text-ink-primary">
                  {formatCurrency(
                    invForm.items.reduce(
                      (s, i) => s + Math.max(1, Number(i.quantity) || 1) * Math.max(0, Number(i.unitPrice) || 0),
                      0
                    ) +
                      (Number(invForm.transportationCost) || 0) +
                      (Number(invForm.otherCharges) || 0)
                  )}
                </strong>{" "}
                (plus applicable Head Tech / Labour / VAT on submit)
              </p>
              <button type="submit" className="btn-pill-primary !py-2 !px-5">Create Invoice</button>
            </div>
          </form>

          <div className="space-y-3">
            {invoices.map((inv) => {
              const normalized = normalizeInvoiceData(inv, { publicInfo });
              return (
                <div key={inv._id} className="bg-surface-card rounded-2xl border border-surface-border p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm">{inv.invoiceNumber}</span>
                      <StatusBadge status={inv.status} />
                    </div>
                    <p className="text-xs text-ink-secondary">
                      {inv.customerId?.name} · Items: {inv.items?.length || 0} · Head Tech: ৳{inv.headTechnicianCharge ?? 0} · Labour: ৳{inv.labourCharge ?? 0} · Parts: ৳{inv.partsCost ?? 0} · Total: ৳{inv.totalAmount ?? inv.subtotal} · Due: ৳{inv.balanceDue}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAutoPrintInvoice(false);
                        setPreviewInvoice(inv);
                      }}
                      className="btn-pill-outline !py-1 !px-3 !text-xs"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Preview / Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAutoPrintInvoice(true);
                        setPreviewInvoice(inv);
                      }}
                      className="btn-pill-outline !py-1 !px-3 !text-xs"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print A4
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadInvoicePdf(normalized, `${normalized.meta.invoiceNumber}.pdf`)
                      }
                      className="btn-brand !py-1 !px-3 !text-xs !rounded-full"
                    >
                      <Download className="w-3.5 h-3.5" />
                      PDF
                    </button>
                    {inv.balanceDue > 0 && inv.status !== "Void" && (
                      <button type="button" onClick={() => recordPartialPayment(inv)} className="btn-pill-outline !py-1 !px-3 !text-xs">
                        Record Payment
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {previewInvoice && (
        <InvoicePreviewModal
          invoice={previewInvoice}
          publicInfo={publicInfo}
          editable={true}
          autoPrint={autoPrintInvoice}
          onClose={() => {
            setPreviewInvoice(null);
            setAutoPrintInvoice(false);
          }}
        />
      )}

      {section === "amc" && (
        <div className="space-y-5">
          <form onSubmit={createAmc} className="bg-surface-card rounded-2xl border border-surface-border p-5 space-y-3">
            <h3 className="font-display font-bold text-base">Create AMC Contract</h3>
            <div className="grid sm:grid-cols-3 gap-3">
              <select required value={amcForm.customerId} onChange={(e) => setAmcForm({ ...amcForm, customerId: e.target.value })} className="input-rounded">
                <option value="">Customer</option>
                {customers.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
              <select required value={amcForm.equipmentId} onChange={(e) => setAmcForm({ ...amcForm, equipmentId: e.target.value })} className="input-rounded">
                <option value="">Covered Generator</option>
                {equipment.map((eq) => <option key={eq._id} value={eq._id}>{eq.brand} {eq.model}</option>)}
              </select>
              <select value={amcForm.contractType} onChange={(e) => setAmcForm({ ...amcForm, contractType: e.target.value })} className="input-rounded">
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
              <input required type="date" value={amcForm.startDate} onChange={(e) => setAmcForm({ ...amcForm, startDate: e.target.value })} className="input-rounded" />
              <input required type="date" value={amcForm.endDate} onChange={(e) => setAmcForm({ ...amcForm, endDate: e.target.value })} className="input-rounded" />
              <input type="number" min={0} placeholder="Contract Amount (BDT)" value={amcForm.contractAmount} onChange={(e) => setAmcForm({ ...amcForm, contractAmount: e.target.value })} className="input-rounded" />
            </div>
            <button type="submit" className="btn-pill-primary !py-2 !px-5">Create AMC</button>
          </form>

          <div className="grid sm:grid-cols-2 gap-3">
            {maintenance.map((m) => (
              <div key={m._id} className="bg-surface-card rounded-2xl border border-surface-border p-4 flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-sm">{m.equipmentId?.brand} {m.equipmentId?.model}</p>
                  <p className="text-xs text-ink-secondary">{m.checklistRef || m.maintenanceType} · Due: {new Date(m.nextServiceAt).toLocaleDateString()}</p>
                </div>
                <button type="button" onClick={() => completeMaintenance(m._id)} className="btn-pill-outline !py-1 !px-3 !text-xs">
                  Mark Done
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {section === "alerts" && (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="space-y-2">
            <h3 className="font-display font-bold text-base">Product Inquiries ({inquiries.length})</h3>
            {inquiries.map((iq) => (
              <div key={iq._id} className="bg-surface-card rounded-2xl border border-surface-border p-4 text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="font-mono font-bold">{iq.inquiryNumber}</span>
                  <StatusBadge status={iq.status} />
                </div>
                <p className="text-xs text-ink-secondary">{iq.name} ({iq.phone}) — {iq.partName || iq.generatorBrand}</p>
                <p className="text-xs">{iq.message}</p>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <h3 className="font-display font-bold text-base">Notifications ({notifications.length})</h3>
            {notifications.map((n) => (
              <div key={n._id} className={`rounded-2xl border p-3 text-sm ${n.isRead ? "bg-surface-card border-surface-border" : "bg-brand-soft border-brand/30"}`}>
                <p className="font-semibold">{n.title}</p>
                <p className="text-xs text-ink-secondary">{n.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {section === "reports" && (
        <div className="space-y-5">
          {opReport && (
            <div className="bg-surface-card rounded-2xl border border-surface-border p-5 space-y-3">
              <h3 className="font-display font-bold text-base">Operational Summary</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div className="p-3 rounded-xl bg-surface-subtle"><p className="text-xs text-ink-secondary">Total Requests</p><p className="text-xl font-bold">{opReport.totalRequests}</p></div>
                <div className="p-3 rounded-xl bg-surface-subtle"><p className="text-xs text-ink-secondary">Open Jobs</p><p className="text-xl font-bold">{opReport.openRequests}</p></div>
                <div className="p-3 rounded-xl bg-surface-subtle"><p className="text-xs text-ink-secondary">Pending Parts Req.</p><p className="text-xl font-bold">{opReport.partsRequestsPending}</p></div>
                <div className="p-3 rounded-xl bg-surface-subtle"><p className="text-xs text-ink-secondary">Out of Stock Parts</p><p className="text-xl font-bold">{opReport.outOfStockCount}</p></div>
              </div>
            </div>
          )}

          {isSuperAdmin && finReport && (
            <div className="bg-surface-card rounded-2xl border border-surface-border p-5 space-y-3">
              <h3 className="font-display font-bold text-base">Financial Report (Super Admin Only)</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div className="p-3 rounded-xl bg-surface-subtle"><p className="text-xs text-ink-secondary">Customer Invoiced</p><p className="text-xl font-bold">৳{finReport.totalInvoiced.toLocaleString()}</p></div>
                <div className="p-3 rounded-xl bg-surface-subtle"><p className="text-xs text-ink-secondary">Customer Collected</p><p className="text-xl font-bold">৳{finReport.totalCollected.toLocaleString()}</p></div>
                <div className="p-3 rounded-xl bg-surface-subtle"><p className="text-xs text-ink-secondary">Supplier Purchases</p><p className="text-xl font-bold">৳{finReport.totalPurchaseCost.toLocaleString()}</p></div>
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40"><p className="text-xs text-emerald-700 dark:text-emerald-300">Est. Gross Margin</p><p className="text-xl font-bold text-emerald-800 dark:text-emerald-200">৳{finReport.estimatedGrossMargin.toLocaleString()}</p></div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
