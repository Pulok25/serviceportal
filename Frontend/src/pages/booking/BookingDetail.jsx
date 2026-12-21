import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Download, Eye, MessageCircle } from "lucide-react";
import { api } from "../../api/client";
import StatusBadge from "../../components/StatusBadge";
import JobAttachmentsPanel from "../../components/portal/JobAttachmentsPanel";
import InvoicePreviewModal from "../../components/invoice/InvoicePreviewModal";
import { normalizeInvoiceData } from "../../utils/invoiceMapper";
import { downloadInvoicePdf } from "../../utils/invoicePdf";

function formatDhaka(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function BookingDetail() {
  const { id } = useParams();
  const [booking, setBooking] = useState(null);
  const [publicInfo, setPublicInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState(null);

  const [paymentForm, setPaymentForm] = useState({
    method: "bKash",
    trxId: "",
    senderNumber: "",
  });

  async function load() {
    setLoading(true);
    setError("");
    try {
      const res = await api(`/api/bookings/${id}`);
      setBooking(res.booking);
    } catch (err) {
      setError(err.message || "Failed to load booking");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    api("/api/public/info")
      .then((res) => setPublicInfo(res.data))
      .catch(() => {});
  }, [id]);

  async function handlePayVisitFee(e) {
    e.preventDefault();
    setError("");
    setActionBusy(true);
    try {
      const res = await api(`/api/bookings/${id}/payment`, {
        method: "POST",
        body: paymentForm,
      });
      setBooking(res.booking);
    } catch (err) {
      setError(err.message || "Payment submission failed");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleQuoteDecision(decision) {
    setError("");
    setActionBusy(true);
    try {
      const res = await api(`/api/bookings/${id}/quotation/decision`, {
        method: "POST",
        body: { decision },
      });
      setBooking(res.booking);
    } catch (err) {
      setError(err.message || "Could not submit decision");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleCancel() {
    setError("");
    setActionBusy(true);
    try {
      const res = await api(`/api/bookings/${id}/cancel`, {
        method: "POST",
        body: { reason: "Cancelled by customer" },
      });
      setBooking(res.booking);
    } catch (err) {
      setError(err.message || "Could not cancel booking");
    } finally {
      setActionBusy(false);
    }
  }

  const paymentNumber =
    publicInfo?.paymentNumber || import.meta.env.VITE_PAYMENT_NUMBER || "not configured";
  const whatsappDigits = (
    publicInfo?.whatsappNumber || import.meta.env.VITE_WHATSAPP_NUMBER || ""
  ).replace(/\D/g, "");

  if (loading) {
    return (
      <div className="bg-surface-card rounded-2xl border border-surface-border p-8 text-sm text-ink-muted">
        Loading booking details...
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="bg-surface-card rounded-2xl border border-surface-border p-8 text-sm text-red-600 dark:text-red-400">
        {error || "Booking not found"}
      </div>
    );
  }

  const payStatus = booking.visitFeePayment?.status || "unpaid";
  const canCancel = ["Submitted", "Under Review", "Approved"].includes(booking.status);

  return (
    <div className="space-y-6">
      <Link
        to="/dashboard/requests"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary hover:text-ink-primary"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to My Bookings
      </Link>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs sm:text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="bg-surface-card rounded-2xl border border-surface-border p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-surface-border pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-ink-primary">
                {booking.requestId}
              </span>
              <StatusBadge status={booking.status} />
            </div>
            <h1 className="text-lg font-bold text-ink-primary capitalize">
              {booking.category} • {booking.serviceType.replace("_", " ")} ({booking.bookingType})
            </h1>
            <p className="text-xs text-ink-muted">Address: {booking.address}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {booking.bookingType === "emergency" && whatsappDigits && (
              <a
                href={`https://wa.me/${whatsappDigits}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp Emergency Desk
              </a>
            )}
            {canCancel && (
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleCancel}
                className="px-3.5 py-2 rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-60"
              >
                Cancel Booking
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase text-ink-muted">Equipment</p>
            <p className="text-ink-primary mt-0.5">
              {booking.equipmentId?.brand} {booking.equipmentId?.model}{" "}
              {booking.equipmentId?.capacity ? `(${booking.equipmentId.capacity})` : ""}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-ink-muted">Visit Fee Payment</p>
            <p className="text-ink-primary mt-0.5 font-mono text-xs">
              ৳{booking.visitFeeAmount} BDT • {payStatus}
              {booking.visitFeePayment?.trxId ? ` (${booking.visitFeePayment.trxId})` : ""}
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase text-ink-muted">Problem Description</p>
          <p className="text-sm text-ink-secondary mt-1">{booking.problemDescription}</p>
        </div>

        {booking.status === "Quote Sent" && (
          <div className="p-4 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-900/60 space-y-3">
            <p className="text-sm font-semibold text-purple-900 dark:text-purple-200">
              Your quotation is ready for approval
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => handleQuoteDecision("accept")}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                Accept Quotation &amp; Start Repair
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => handleQuoteDecision("decline")}
                className="px-4 py-2 rounded-xl bg-surface-card border border-rose-300 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                Decline Quotation (Visit Fee Only)
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Pay Visit Fee Form if unpaid or rejected */}
      {["unpaid", "rejected"].includes(payStatus) && booking.status !== "Cancelled" && (
        <form
          onSubmit={handlePayVisitFee}
          className="bg-surface-card rounded-2xl border border-surface-border p-6 shadow-sm space-y-4"
        >
          <h2 className="font-bold text-ink-primary text-sm">Submit Visit Fee Payment</h2>
          <p className="text-xs text-ink-secondary">
            Send <strong className="font-mono">৳{booking.visitFeeAmount} BDT</strong> via bKash or Nagad to{" "}
            <strong className="font-mono">{paymentNumber}</strong>.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={paymentForm.method}
              onChange={(e) => setPaymentForm((p) => ({ ...p, method: e.target.value }))}
              className="px-3 py-2 rounded-xl border border-surface-border text-sm bg-surface-card"
            >
              <option value="bKash">bKash</option>
              <option value="Nagad">Nagad</option>
            </select>
            <input
              type="text"
              required
              placeholder="TrxID"
              value={paymentForm.trxId}
              onChange={(e) => setPaymentForm((p) => ({ ...p, trxId: e.target.value }))}
              className="px-3 py-2 rounded-xl border border-surface-border text-sm font-mono"
            />
            <input
              type="tel"
              required
              placeholder="Sender Number"
              value={paymentForm.senderNumber}
              onChange={(e) => setPaymentForm((p) => ({ ...p, senderNumber: e.target.value }))}
              className="px-3 py-2 rounded-xl border border-surface-border text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={actionBusy}
            className="px-5 py-2 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover"
          >
            {actionBusy ? "Submitting..." : "Submit TrxID"}
          </button>
        </form>
      )}

      {booking.diagnosis && (
        <div className="bg-surface-card rounded-2xl border border-surface-border p-6 shadow-sm space-y-3">
          <h2 className="font-bold text-ink-primary text-sm">Diagnosis Report</h2>
          <p className="text-sm text-ink-secondary"><span className="font-semibold">Problem found:</span> {booking.diagnosis.problemFound}</p>
          <p className="text-sm text-ink-secondary"><span className="font-semibold">Root cause:</span> {booking.diagnosis.rootCause}</p>
          <p className="text-sm text-ink-secondary"><span className="font-semibold">Estimated labour:</span> ৳{booking.diagnosis.estimatedLabour}</p>
        </div>
      )}

      {booking.quotation && (
        <div className="bg-surface-card rounded-2xl border border-surface-border p-6 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-ink-primary text-sm">Quotation</h2>
            <span className="text-xs font-mono text-ink-muted">Rev {booking.quotation.revisionNumber} · {booking.quotation.status}</span>
          </div>
          <table className="w-full text-xs">
            <thead className="text-left text-ink-muted">
              <tr><th className="py-1.5">Part</th><th className="py-1.5">Qty</th><th className="py-1.5 text-right">Amount (৳)</th></tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {booking.quotation.items.map((it, i) => (
                <tr key={i}>
                  <td className="py-1.5">{it.name}</td>
                  <td className="py-1.5">{it.quantity}</td>
                  <td className="py-1.5 text-right font-mono">{it.quantity * it.unitPrice}</td>
                </tr>
              ))}
              <tr>
                <td className="py-1.5">Labour</td><td></td>
                <td className="py-1.5 text-right font-mono">{booking.quotation.labourCharge}</td>
              </tr>
              <tr>
                <td className="py-1.5">Head technician</td><td></td>
                <td className="py-1.5 text-right font-mono">{booking.quotation.headTechnicianCharge || 0}</td>
              </tr>
              <tr>
                <td className="py-1.5">Transport</td><td></td>
                <td className="py-1.5 text-right font-mono">{booking.quotation.transportationCost || 0}</td>
              </tr>
              <tr>
                <td className="py-1.5">Additional charges</td><td></td>
                <td className="py-1.5 text-right font-mono">{booking.quotation.otherCharges || 0}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td colSpan={2} className="pt-2">Total</td>
                <td className="pt-2 text-right font-mono">৳{booking.quotation.totalAmount}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {booking.completionReport && (
        <div className="bg-surface-card rounded-2xl border border-surface-border p-6 shadow-sm space-y-2">
          <h2 className="font-bold text-ink-primary text-sm">Completion Report</h2>
          <p className="text-sm text-ink-secondary">{booking.completionReport.workPerformed}</p>
          {booking.completionReport.finalCondition && (
            <p className="text-sm text-ink-secondary">
              <span className="font-semibold">Final condition:</span> {booking.completionReport.finalCondition}
            </p>
          )}
          {booking.completionReport.serviceNotes && (
            <p className="text-sm text-ink-secondary">
              <span className="font-semibold">Service notes:</span> {booking.completionReport.serviceNotes}
            </p>
          )}
        </div>
      )}

      {booking.invoices?.length > 0 && (
        <div className="bg-surface-card rounded-2xl border border-surface-border p-6 shadow-sm space-y-3">
          <h2 className="font-bold text-ink-primary text-sm">Invoices</h2>
          {booking.invoices.map((inv) => {
            const normalized = normalizeInvoiceData(inv, {
              customer: booking.customerId,
              booking,
              publicInfo,
            });
            return (
              <div key={inv._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border pb-3 last:border-0">
                <div>
                  <p className="font-mono text-sm font-bold text-ink-primary">{inv.invoiceNumber}</p>
                  <p className="text-xs text-ink-muted">Balance due ৳{inv.balanceDue} · {inv.status}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewInvoice(inv)}
                    className="btn-pill-outline !py-1.5 !px-3 !text-xs"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    View / Print
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadInvoicePdf(normalized, `${normalized.meta.invoiceNumber}.pdf`)
                    }
                    className="btn-pill-soft !py-1.5 !px-3 !text-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PDF
                  </button>
                  {inv.status === "Issued" && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const fd = new FormData(e.currentTarget);
                        setActionBusy(true);
                        setError("");
                        try {
                          await api(`/api/invoices/${inv._id}/pay`, {
                            method: "POST",
                            body: { paymentMethod: fd.get("method"), paymentReference: fd.get("reference") },
                          });
                          await load();
                        } catch (err) {
                          setError(err.message || "Payment failed");
                        } finally {
                          setActionBusy(false);
                        }
                      }}
                      className="flex gap-2"
                    >
                      <select name="method" className="px-2 py-1.5 rounded-xl border border-surface-border text-xs">
                        <option value="bKash">bKash</option>
                        <option value="Nagad">Nagad</option>
                        <option value="BankTransfer">Bank transfer</option>
                      </select>
                      <input name="reference" required placeholder="TrxID" className="px-2 py-1.5 rounded-xl border border-surface-border text-xs font-mono" />
                      <button type="submit" disabled={actionBusy} className="px-3 py-1.5 rounded-xl bg-brand text-white text-xs font-semibold disabled:opacity-50">
                        Pay
                      </button>
                    </form>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {previewInvoice && (
        <InvoicePreviewModal
          invoice={previewInvoice}
          customer={booking.customerId}
          booking={booking}
          publicInfo={publicInfo}
          editable={false}
          onClose={() => setPreviewInvoice(null)}
        />
      )}

      {(booking.attachments?.length > 0 || booking.beforeInspectionNotes || booking.finalCondition) && (
        <div className="bg-surface-card rounded-2xl border border-surface-border p-6 shadow-sm">
          <JobAttachmentsPanel
            bookingId={booking._id}
            canEdit={false}
            beforeInspectionNotes={booking.beforeInspectionNotes || ""}
            finalCondition={booking.finalCondition || ""}
            attachments={booking.attachments || []}
          />
        </div>
      )}

      {/* Status History */}
      <div className="bg-surface-card rounded-2xl border border-surface-border p-6 shadow-sm space-y-3">
        <h2 className="font-bold text-ink-primary text-sm">Status History (Asia/Dhaka)</h2>
        <ol className="space-y-2.5 text-xs">
          {(booking.statusHistory || []).map((entry, idx) => (
            <li key={idx} className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border pb-2 last:border-0">
              <div>
                <span className="font-semibold text-ink-primary">{entry.status}</span>
                {entry.note && <span className="text-ink-secondary ml-2">— {entry.note}</span>}
              </div>
              <span className="font-mono text-ink-muted">{formatDhaka(entry.changedAt)}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
