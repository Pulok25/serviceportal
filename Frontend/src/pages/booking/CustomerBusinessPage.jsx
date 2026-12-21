import { useEffect, useMemo, useState } from "react";
import { Download, Eye, Printer } from "lucide-react";
import { api } from "../../api/client";
import StatusBadge from "../../components/StatusBadge";
import InvoiceDocument from "../../components/invoice/InvoiceDocument";
import InvoicePreviewModal from "../../components/invoice/InvoicePreviewModal";
import { formatCurrency, formatInvoiceDate, normalizeInvoiceData } from "../../utils/invoiceMapper";
import { downloadInvoicePdf } from "../../utils/invoicePdf";

export default function CustomerBusinessPage() {
  const [tab, setTab] = useState("quotations");
  const [quotations, setQuotations] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [maintenance, setMaintenance] = useState([]);
  const [amcContracts, setAmcContracts] = useState([]);
  const [parts, setParts] = useState([]);
  const [publicInfo, setPublicInfo] = useState(null);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(null);
  const [modalInvoice, setModalInvoice] = useState(null);
  const [autoPrintModal, setAutoPrintModal] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [quoteForm, setQuoteForm] = useState({
    quotationType: "parts",
    partId: "",
    partName: "",
    quantity: 1,
    notes: "",
  });

  async function loadAll() {
    setError("");
    try {
      const [qRes, iRes, mRes, aRes, pRes, infoRes] = await Promise.all([
        api("/api/quotations"),
        api("/api/invoices"),
        api("/api/maintenance"),
        api("/api/amc"),
        api("/api/catalog/parts"),
        api("/api/public/info").catch(() => ({ data: null })),
      ]);
      setQuotations(qRes.quotations || []);
      const invList = iRes.invoices || [];
      setInvoices(invList);
      setSelectedInvoiceId((prev) => prev || invList[0]?._id || null);
      setMaintenance(mRes.schedules || []);
      setAmcContracts(aRes.contracts || []);
      setParts(pRes.parts || []);
      setPublicInfo(infoRes?.data || null);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const selectedInvoice = useMemo(
    () => invoices.find((inv) => inv._id === selectedInvoiceId) || invoices[0] || null,
    [invoices, selectedInvoiceId]
  );

  const selectedInvoiceData = useMemo(
    () => (selectedInvoice ? normalizeInvoiceData(selectedInvoice, { publicInfo }) : null),
    [selectedInvoice, publicInfo]
  );

  async function submitQuoteRequest(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      const selectedPart = parts.find((p) => p._id === quoteForm.partId);
      const items = selectedPart || quoteForm.partName
        ? [
            {
              partId: selectedPart?._id,
              name: selectedPart?.name || quoteForm.partName,
              quantity: Number(quoteForm.quantity) || 1,
            },
          ]
        : [];
      await api("/api/quotations/request", {
        method: "POST",
        body: {
          quotationType: quoteForm.quotationType,
          items,
          notes: quoteForm.notes,
        },
      });
      setMessage("Quotation request submitted.");
      setQuoteForm({ quotationType: "parts", partId: "", partName: "", quantity: 1, notes: "" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function decideQuotation(id, decision) {
    setError("");
    setMessage("");
    try {
      await api(`/api/quotations/${id}/decide`, { method: "POST", body: { decision } });
      setMessage(`Quotation ${decision}ed.`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  const tabs = [
    { key: "quotations", label: "My Quotations" },
    { key: "invoices", label: "My Invoices" },
    { key: "maintenance", label: "Maintenance & AMC" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-primary">
          Quotations, Invoices &amp; AMC
        </h1>
        <p className="text-sm text-ink-secondary">
          Request parts/service quotes, review invoices, and track maintenance &amp; AMC contracts.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-full text-sm font-medium border transition ${
              tab === t.key
                ? "bg-brand text-white border-brand"
                : "bg-surface-card text-ink-secondary border-surface-border hover:border-ink-primary"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-sm text-emerald-700 dark:text-emerald-300">
          {message}
        </div>
      )}

      {tab === "quotations" && (
        <div className="space-y-6">
          <form
            onSubmit={submitQuoteRequest}
            className="bg-surface-card rounded-2xl border border-surface-border p-5 space-y-4"
          >
            <h2 className="font-display font-bold text-lg">Request a Quotation</h2>
            <div className="grid sm:grid-cols-3 gap-3">
              <select
                value={quoteForm.quotationType}
                onChange={(e) => setQuoteForm({ ...quoteForm, quotationType: e.target.value })}
                className="input-rounded"
              >
                <option value="parts">Parts Quotation</option>
                <option value="service">Service Quotation</option>
                <option value="combined">Combined Parts &amp; Service</option>
              </select>
              <select
                value={quoteForm.partId}
                onChange={(e) => setQuoteForm({ ...quoteForm, partId: e.target.value })}
                className="input-rounded"
              >
                <option value="">Select catalog part (optional)</option>
                {parts.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({p.brand}) — ৳{p.unitPrice}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={quoteForm.quantity}
                onChange={(e) => setQuoteForm({ ...quoteForm, quantity: e.target.value })}
                placeholder="Qty"
                className="input-rounded"
              />
            </div>
            <input
              placeholder="Or type custom part/model name (optional)"
              value={quoteForm.partName}
              onChange={(e) => setQuoteForm({ ...quoteForm, partName: e.target.value })}
              className="input-rounded"
            />
            <textarea
              rows={2}
              placeholder="Generator brand, engine model, or service requirements..."
              value={quoteForm.notes}
              onChange={(e) => setQuoteForm({ ...quoteForm, notes: e.target.value })}
              className="input-rounded"
            />
            <button type="submit" className="btn-pill-primary">
              Submit Quotation Request
            </button>
          </form>

          <div className="space-y-3">
            {quotations.map((q) => (
              <div
                key={q._id}
                className="bg-surface-card rounded-2xl border border-surface-border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm">{q.quotationNumber || "Quote"}</span>
                    <StatusBadge status={q.status} />
                  </div>
                  <p className="text-xs text-ink-secondary">
                    Type: {q.quotationType} · Total: ৳{Number(q.totalAmount || 0).toLocaleString()}
                  </p>
                  {q.notes && <p className="text-xs text-ink-secondary">{q.notes}</p>}
                </div>
                {q.status === "sent" && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => decideQuotation(q._id, "accept")}
                      className="btn-pill-primary !py-2 !px-4 !text-xs"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => decideQuotation(q._id, "decline")}
                      className="btn-pill-outline !py-2 !px-4 !text-xs"
                    >
                      Decline
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "invoices" && (
        <div className="space-y-5">
          {invoices.length === 0 ? (
            <p className="text-sm text-ink-secondary">No invoices yet.</p>
          ) : (
            <>
              <div className="grid gap-3">
                {invoices.map((inv) => {
                  const isSelected = (selectedInvoiceId || invoices[0]?._id) === inv._id;
                  const normalized = normalizeInvoiceData(inv, { publicInfo });
                  return (
                    <div
                      key={inv._id}
                      className={`bg-surface-card rounded-2xl border p-4 sm:p-5 transition ${
                        isSelected ? "border-brand shadow-sm" : "border-surface-border"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedInvoiceId(inv._id)}
                          className="text-left space-y-1 flex-1 min-w-[200px]"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-ink-primary">
                              {inv.invoiceNumber}
                            </span>
                            <span className="text-xs text-ink-secondary capitalize">
                              ({inv.invoiceType})
                            </span>
                            <StatusBadge status={inv.status} />
                          </div>
                          <p className="text-xs text-ink-secondary">
                            Date: {formatInvoiceDate(inv.createdAt)} · Total:{" "}
                            <strong className="text-ink-primary">
                              {formatCurrency(inv.totalAmount ?? inv.subtotal)}
                            </strong>{" "}
                            · Due: {formatCurrency(inv.balanceDue)} ({inv.paymentStatus})
                          </p>
                        </button>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedInvoiceId(inv._id);
                              setAutoPrintModal(false);
                              setModalInvoice(inv);
                            }}
                            className="btn-pill-outline !py-1.5 !px-3 !text-xs"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedInvoiceId(inv._id);
                              setAutoPrintModal(true);
                              setModalInvoice(inv);
                            }}
                            className="btn-pill-outline !py-1.5 !px-3 !text-xs"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Print A4
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              downloadInvoicePdf(normalized, `${normalized.meta.invoiceNumber}.pdf`)
                            }
                            className="btn-brand !py-1.5 !px-3 !text-xs !rounded-full"
                          >
                            <Download className="w-3.5 h-3.5" />
                            PDF
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {selectedInvoice && (
                <div className="bg-slate-100 dark:bg-slate-900/60 rounded-2xl border border-surface-border p-3 sm:p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                      Invoice Preview — {selectedInvoice.invoiceNumber}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAutoPrintModal(true);
                          setModalInvoice(selectedInvoice);
                        }}
                        className="btn-pill-outline !py-1.5 !px-3 !text-xs"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print A4
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadInvoicePdf(
                            selectedInvoiceData,
                            `${selectedInvoiceData.meta.invoiceNumber}.pdf`
                          )
                        }
                        className="btn-brand !py-1.5 !px-3 !text-xs !rounded-full"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download PDF
                      </button>
                    </div>
                  </div>
                  <div className="overflow-x-auto pb-2">
                    <InvoiceDocument data={selectedInvoiceData} />
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {modalInvoice && (
        <InvoicePreviewModal
          invoice={modalInvoice}
          publicInfo={publicInfo}
          editable={false}
          autoPrint={autoPrintModal}
          onClose={() => {
            setModalInvoice(null);
            setAutoPrintModal(false);
          }}
        />
      )}

      {tab === "maintenance" && (
        <div className="space-y-6">
          <div className="space-y-3">
            <h2 className="font-display font-bold text-lg">AMC Contracts</h2>
            {amcContracts.length === 0 ? (
              <p className="text-sm text-ink-secondary">No AMC contracts found.</p>
            ) : (
              amcContracts.map((c) => (
                <div key={c._id} className="bg-surface-card rounded-2xl border border-surface-border p-4 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-sm">{c.contractNumber}</span>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="text-xs text-ink-secondary">
                    Type: {c.contractType} · {new Date(c.startDate).toLocaleDateString()} to{" "}
                    {new Date(c.endDate).toLocaleDateString()} · Every {c.serviceFrequencyDays} days
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="space-y-3">
            <h2 className="font-display font-bold text-lg">Maintenance Schedules</h2>
            {maintenance.length === 0 ? (
              <p className="text-sm text-ink-secondary">No maintenance schedules found.</p>
            ) : (
              maintenance.map((m) => (
                <div key={m._id} className="bg-surface-card rounded-2xl border border-surface-border p-4 space-y-1">
                  <p className="font-semibold text-sm">
                    {m.equipmentId?.brand} {m.equipmentId?.model} — {m.checklistRef || m.maintenanceType}
                  </p>
                  <p className="text-xs text-ink-secondary">
                    Next Service: {new Date(m.nextServiceAt).toLocaleDateString()}
                    {m.nextDueHourMeter ? ` · Next Due Hour: ${m.nextDueHourMeter}h` : ""}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
