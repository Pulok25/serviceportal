import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Pencil, Plus, Printer, RotateCcw, Trash2, X } from "lucide-react";
import { normalizeInvoiceData } from "../../utils/invoiceMapper";
import { downloadInvoicePdf } from "../../utils/invoicePdf";
import InvoiceDocument from "./InvoiceDocument";

export default function InvoicePreviewModal({
  invoice,
  customer,
  booking,
  publicInfo,
  editable = false,
  autoPrint = false,
  onClose,
}) {
  const baseData = useMemo(
    () => normalizeInvoiceData(invoice, { customer, booking, publicInfo }),
    [invoice, customer, booking, publicInfo]
  );

  const [showEditor, setShowEditor] = useState(false);
  const [overrides, setOverrides] = useState({});

  useEffect(() => {
    setOverrides({});
  }, [invoice?._id, invoice?.invoiceNumber]);

  const data = useMemo(
    () => normalizeInvoiceData(invoice, { customer, booking, publicInfo, overrides }),
    [invoice, customer, booking, publicInfo, overrides]
  );

  function triggerPrint() {
    const prevTitle = document.title;
    document.title = `Invoice-${data.meta.invoiceNumber}`;
    document.body.classList.add("printing-invoice");

    const cleanup = () => {
      document.body.classList.remove("printing-invoice");
      document.title = prevTitle;
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);

    requestAnimationFrame(() => {
      window.print();
      // Fallback cleanup in case afterprint does not fire in some environments
      setTimeout(cleanup, 1500);
    });
  }

  useEffect(() => {
    if (!invoice || !autoPrint) return;
    const t = setTimeout(() => {
      triggerPrint();
    }, 120);
    return () => clearTimeout(t);
  }, [invoice, autoPrint]);

  useEffect(() => {
    if (!invoice) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [invoice, onClose]);

  if (!invoice) return null;

  const activeLineItems = overrides.lineItems ?? baseData.lineItems;

  function updateLineItem(index, patch) {
    const next = activeLineItems.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item
    );
    setOverrides((prev) => ({ ...prev, lineItems: next }));
  }

  function addLineItem() {
    const next = [
      ...activeLineItems,
      {
        id: `custom-${Date.now()}`,
        name: "Additional Service / Part",
        description: "",
        unitPrice: 0,
        quantity: 1,
      },
    ];
    setOverrides((prev) => ({ ...prev, lineItems: next }));
  }

  function removeLineItem(index) {
    const next = activeLineItems.filter((_, idx) => idx !== index);
    setOverrides((prev) => ({ ...prev, lineItems: next }));
  }

  return (
    <>
      <div
        className="no-print fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-start justify-center overflow-y-auto p-3 sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-label={`Invoice ${data.meta.invoiceNumber} preview`}
      >
        <div className="w-full max-w-6xl bg-surface-card rounded-2xl border border-surface-border shadow-float overflow-hidden my-auto">
          {/* Toolbar */}
          <div className="sticky top-0 z-20 bg-surface-card/95 backdrop-blur border-b border-surface-border px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="font-mono font-bold text-sm sm:text-base text-ink-primary truncate">
                {data.meta.invoiceNumber}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-brand-soft text-brand">
                {data.meta.status} · {data.meta.paymentStatus}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {editable && (
                <button
                  type="button"
                  onClick={() => setShowEditor((v) => !v)}
                  className={`btn-pill-outline !py-1.5 !px-3.5 !text-xs ${
                    showEditor ? "!border-brand !text-brand" : ""
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {showEditor ? "Hide Editor" : "Edit / Customize"}
                </button>
              )}
              <button
                type="button"
                onClick={triggerPrint}
                className="btn-pill-outline !py-1.5 !px-3.5 !text-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                Print A4
              </button>
              <button
                type="button"
                onClick={() => downloadInvoicePdf(data, `${data.meta.invoiceNumber}.pdf`)}
                className="btn-brand !py-1.5 !px-3.5 !text-xs !rounded-full"
              >
                <Download className="w-3.5 h-3.5" />
                Download PDF
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close invoice preview"
                className="p-2 rounded-full border border-surface-border text-ink-secondary hover:text-ink-primary hover:bg-surface-subtle transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-6 bg-slate-100 dark:bg-slate-900/70">
            <div className={showEditor ? "grid lg:grid-cols-[360px_minmax(0,1fr)] gap-6 items-start" : ""}>
              {editable && showEditor && (
                <div className="bg-surface-card rounded-2xl border border-surface-border p-4 space-y-4 text-xs">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-bold text-sm text-ink-primary">
                      Customize Invoice Preview
                    </h3>
                    <button
                      type="button"
                      onClick={() => setOverrides({})}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-brand hover:underline"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-ink-secondary">Customer Name</span>
                      <input
                        value={data.customer.name}
                        onChange={(e) => setOverrides((p) => ({ ...p, customerName: e.target.value }))}
                        className="input-field !py-1.5 !text-xs"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-ink-secondary">Customer Phone</span>
                      <input
                        value={data.customer.phone}
                        onChange={(e) => setOverrides((p) => ({ ...p, customerPhone: e.target.value }))}
                        className="input-field !py-1.5 !text-xs"
                      />
                    </label>
                    <label className="col-span-2 space-y-1">
                      <span className="text-[11px] font-semibold text-ink-secondary">Customer Address</span>
                      <input
                        value={data.customer.address}
                        onChange={(e) => setOverrides((p) => ({ ...p, customerAddress: e.target.value }))}
                        className="input-field !py-1.5 !text-xs"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-ink-secondary">Discount (%)</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        value={overrides.discountRate ?? data.financials.discountRate}
                        onChange={(e) =>
                          setOverrides((p) => ({
                            ...p,
                            discountRate: Number(e.target.value) || 0,
                            discountAmount: undefined,
                          }))
                        }
                        className="input-field !py-1.5 !text-xs"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-ink-secondary">Tax / VAT (%)</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        value={overrides.vatRate ?? data.financials.vatRate}
                        onChange={(e) =>
                          setOverrides((p) => ({ ...p, vatRate: Number(e.target.value) || 0 }))
                        }
                        className="input-field !py-1.5 !text-xs"
                      />
                    </label>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-ink-secondary uppercase tracking-wide">
                        Line Items ({activeLineItems.length})
                      </span>
                      <button
                        type="button"
                        onClick={addLineItem}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline"
                      >
                        <Plus className="w-3 h-3" />
                        Add Item
                      </button>
                    </div>
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {activeLineItems.map((item, idx) => (
                        <div
                          key={item.id || idx}
                          className="p-2 rounded-xl border border-surface-border bg-surface-subtle/50 space-y-1.5"
                        >
                          <div className="flex items-center gap-1.5">
                            <input
                              placeholder="Product / Service"
                              value={item.name}
                              onChange={(e) => updateLineItem(idx, { name: e.target.value })}
                              className="input-field !py-1 !px-2 !text-xs flex-1"
                            />
                            <button
                              type="button"
                              onClick={() => removeLineItem(idx)}
                              aria-label="Remove item"
                              className="p-1 text-red-500 hover:bg-red-50 rounded-lg"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="number"
                              min={0}
                              placeholder="Unit Price"
                              value={item.unitPrice}
                              onChange={(e) =>
                                updateLineItem(idx, { unitPrice: Number(e.target.value) || 0 })
                              }
                              className="input-field !py-1 !px-2 !text-xs"
                            />
                            <input
                              type="number"
                              min={1}
                              placeholder="Qty"
                              value={item.quantity}
                              onChange={(e) =>
                                updateLineItem(idx, { quantity: Math.max(1, Number(e.target.value) || 1) })
                              }
                              className="input-field !py-1 !px-2 !text-xs"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-ink-secondary">Signatory Name</span>
                      <input
                        value={data.signature.name}
                        onChange={(e) => setOverrides((p) => ({ ...p, signatoryName: e.target.value }))}
                        className="input-field !py-1.5 !text-xs"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-ink-secondary">Signatory Title</span>
                      <input
                        value={data.signature.title}
                        onChange={(e) => setOverrides((p) => ({ ...p, signatoryTitle: e.target.value }))}
                        className="input-field !py-1.5 !text-xs"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-ink-secondary">Company Phone</span>
                      <input
                        value={data.company.phone}
                        onChange={(e) => setOverrides((p) => ({ ...p, companyPhone: e.target.value }))}
                        className="input-field !py-1.5 !text-xs"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-ink-secondary">Company Email</span>
                      <input
                        value={data.company.email}
                        onChange={(e) => setOverrides((p) => ({ ...p, companyEmail: e.target.value }))}
                        className="input-field !py-1.5 !text-xs"
                      />
                    </label>
                    <label className="col-span-2 space-y-1">
                      <span className="text-[11px] font-semibold text-ink-secondary">Company Website</span>
                      <input
                        value={data.company.website}
                        onChange={(e) => setOverrides((p) => ({ ...p, companyWebsite: e.target.value }))}
                        className="input-field !py-1.5 !text-xs"
                      />
                    </label>
                    <label className="col-span-2 space-y-1">
                      <span className="text-[11px] font-semibold text-ink-secondary">
                        Terms &amp; Conditions (one per line)
                      </span>
                      <textarea
                        rows={3}
                        value={data.sidebar.termsLines.join("\n")}
                        onChange={(e) =>
                          setOverrides((p) => ({
                            ...p,
                            termsLines: e.target.value
                              .split("\n")
                              .map((l) => l.trim())
                              .filter(Boolean),
                          }))
                        }
                        className="input-field !py-1.5 !text-xs"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Live Responsive A4 Preview */}
              <div className="w-full overflow-x-auto pb-2">
                <InvoiceDocument data={data} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Isolated Print Portal: only visible during @media print */}
      {createPortal(
        <div className="invoice-print-portal hidden print:block">
          <InvoiceDocument data={data} />
        </div>,
        document.body
      )}
    </>
  );
}
