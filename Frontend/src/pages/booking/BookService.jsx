import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, CheckCircle2, MessageCircle } from "lucide-react";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";

const DEFAULT_VISIT_FEES = {
  scheduled: 500,
  emergency: 1000,
};

const SERVICE_TYPES = [
  { value: "installation", label: "Installation" },
  { value: "maintenance", label: "Routine Maintenance" },
  { value: "repair", label: "Repair" },
  { value: "inspection", label: "Technical Inspection" },
  { value: "load_test", label: "Generator Load Test", generatorOnly: true },
];

export default function BookService() {
  const { user } = useAuth();
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const [equipment, setEquipment] = useState([]);
  const [loadingEq, setLoadingEq] = useState(true);
  const [publicInfo, setPublicInfo] = useState(null);

  const [form, setForm] = useState({
    equipmentId: "",
    serviceType: "repair",
    bookingType: "scheduled",
    problemDescription: "",
    address: user?.address || "",
    scheduledAt: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Step 2: created booking awaiting visit fee TrxID
  const [createdBooking, setCreatedBooking] = useState(null);
  const [paymentForm, setPaymentForm] = useState({
    method: "bKash",
    trxId: "",
    senderNumber: user?.phone || "",
  });
  const [paymentDone, setPaymentDone] = useState(false);

  useEffect(() => {
    api("/api/public/info")
      .then((res) => setPublicInfo(res.data))
      .catch(() => {});
    api("/api/equipment")
      .then((res) => {
        const list = res.equipment || [];
        setEquipment(list);
        if (list.length > 0) {
          setForm((prev) => ({
            ...prev,
            equipmentId: list[0]._id,
            address: prev.address || list[0].location || "",
          }));
        }
      })
      .catch(() => {})
      .finally(() => setLoadingEq(false));
  }, []);

  const selectedEquipment = useMemo(
    () => equipment.find((e) => e._id === form.equipmentId),
    [equipment, form.equipmentId]
  );

  const availableServiceTypes = useMemo(() => {
    return SERVICE_TYPES.filter(
      (st) => !st.generatorOnly || selectedEquipment?.category === "Generator"
    );
  }, [selectedEquipment]);

  async function handleBookingSubmit(e) {
    e.preventDefault();
    setFieldErrors({});
    setError("");

    const localErrors = {};
    if (!form.equipmentId) localErrors.equipmentId = "Please select equipment";
    if (form.problemDescription.trim().length < 10) {
      localErrors.problemDescription = "Describe the problem in at least 10 characters";
    }
    if (!form.address.trim()) localErrors.address = "Service address is required";
    if (form.bookingType === "scheduled" && !form.scheduledAt) {
      localErrors.scheduledAt = "Preferred date and time is required";
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        equipmentId: form.equipmentId,
        serviceType: form.serviceType,
        bookingType: form.bookingType,
        problemDescription: form.problemDescription.trim(),
        address: form.address.trim(),
        ...(form.bookingType === "scheduled"
          ? { scheduledAt: new Date(form.scheduledAt).toISOString() }
          : {}),
      };
      const res = await api("/api/bookings", {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
        body: payload,
      });
      setCreatedBooking(res.booking);
    } catch (err) {
      if (Array.isArray(err.details) && err.details.length > 0) {
        const mapped = {};
        for (const d of err.details) mapped[d.path] = d.message;
        setFieldErrors(mapped);
      } else {
        setError(err.message || "Could not submit booking");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePaymentSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await api(`/api/bookings/${createdBooking._id}/payment`, {
        method: "POST",
        body: paymentForm,
      });
      setPaymentDone(true);
    } catch (err) {
      setError(err.message || "Could not submit payment TrxID");
    } finally {
      setSubmitting(false);
    }
  }

  const visitFees = {
    scheduled: publicInfo?.scheduledVisitFee ?? DEFAULT_VISIT_FEES.scheduled,
    emergency: publicInfo?.emergencyVisitFee ?? DEFAULT_VISIT_FEES.emergency,
  };
  const paymentNumber =
    publicInfo?.paymentNumber || import.meta.env.VITE_PAYMENT_NUMBER || "not configured";
  const whatsappDigits = (
    publicInfo?.whatsappNumber || import.meta.env.VITE_WHATSAPP_NUMBER || ""
  ).replace(/\D/g, "");

  if (loadingEq) {
    return (
      <div className="bg-surface-card rounded-2xl border border-surface-border p-8 text-sm text-ink-muted">
        Loading your registered equipment...
      </div>
    );
  }

  if (equipment.length === 0) {
    return (
      <div className="bg-surface-card rounded-2xl border border-surface-border p-8 text-center space-y-3">
        <h1 className="text-lg font-bold text-ink-primary">Register Equipment First</h1>
        <p className="text-sm text-ink-secondary">
          Every service request must be linked to a registered AC or Generator so we can track its service history.
        </p>
        <Link
          to="/dashboard/equipment"
          className="inline-block px-5 py-2.5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover"
        >
          Add Equipment
        </Link>
      </div>
    );
  }

  if (createdBooking) {
    return (
      <div className="bg-surface-card rounded-2xl border border-surface-border p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border pb-4">
          <div>
            <span className="font-mono text-xs font-bold text-brand bg-brand-soft px-2.5 py-1 rounded-lg">
              {createdBooking.requestId}
            </span>
            <h1 className="text-xl font-extrabold text-ink-primary mt-2">
              {paymentDone ? "Payment Submitted" : "Pay Advance Visit Fee"}
            </h1>
          </div>
          {createdBooking.bookingType === "emergency" && whatsappDigits && (
            <a
              href={`https://wa.me/${whatsappDigits}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp Emergency Desk
            </a>
          )}
        </div>

        {paymentDone ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 flex items-start gap-3 text-sm text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <p>
                Payment submitted. A manager will verify it before your request is reviewed.
              </p>
            </div>
            <Link
              to={`/dashboard/requests/${createdBooking._id}`}
              className="inline-block px-5 py-2.5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover"
            >
              View Booking Details
            </Link>
          </div>
        ) : (
          <form onSubmit={handlePaymentSubmit} className="space-y-4">
            <div className="p-4 rounded-xl bg-brand-soft border border-blue-200 dark:border-blue-900/60 text-sm text-ink-primary space-y-1">
              <p className="font-semibold">
                Visit Fee Due: ৳ {createdBooking.visitFeeAmount} BDT
              </p>
              <p className="text-xs text-ink-secondary">
                Send via bKash or Nagad to:{" "}
                <strong className="font-mono">{paymentNumber}</strong>, then enter your TrxID below.
              </p>
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs sm:text-sm text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label htmlFor="pay-method" className="block text-sm font-medium text-ink-secondary">
                  Method
                </label>
                <select
                  id="pay-method"
                  value={paymentForm.method}
                  onChange={(e) => setPaymentForm((p) => ({ ...p, method: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm bg-surface-card"
                >
                  <option value="bKash">bKash</option>
                  <option value="Nagad">Nagad</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="pay-trx" className="block text-sm font-medium text-ink-secondary">
                  Transaction ID (TrxID)
                </label>
                <input
                  id="pay-trx"
                  type="text"
                  required
                  value={paymentForm.trxId}
                  onChange={(e) => setPaymentForm((p) => ({ ...p, trxId: e.target.value }))}
                  placeholder="e.g. 9K7A2B1C"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm font-mono"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="pay-sender" className="block text-sm font-medium text-ink-secondary">
                  Sender Number
                </label>
                <input
                  id="pay-sender"
                  type="tel"
                  required
                  value={paymentForm.senderNumber}
                  onChange={(e) => setPaymentForm((p) => ({ ...p, senderNumber: e.target.value }))}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover disabled:opacity-60"
            >
              {submitting ? "Submitting TrxID..." : "Submit Payment TrxID"}
            </button>
          </form>
        )}
      </div>
    );
  }

  return (
    <form
      onSubmit={handleBookingSubmit}
      className="bg-surface-card rounded-2xl border border-surface-border p-6 sm:p-8 shadow-sm space-y-5"
    >
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-ink-primary">Book a Service</h1>
        <p className="text-sm text-ink-secondary mt-0.5">
          Select your equipment, service type, and preferred schedule.
        </p>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs sm:text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1">
          <label htmlFor="book-eq" className="block text-sm font-medium text-ink-secondary">
            Equipment
          </label>
          <select
            id="book-eq"
            value={form.equipmentId}
            onChange={(e) => {
              const eq = equipment.find((item) => item._id === e.target.value);
              setForm((p) => ({
                ...p,
                equipmentId: e.target.value,
                serviceType:
                  eq?.category !== "Generator" && p.serviceType === "load_test"
                    ? "repair"
                    : p.serviceType,
                address: eq?.location || p.address,
              }));
            }}
            className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm bg-surface-card"
          >
            {equipment.map((eq) => (
              <option key={eq._id} value={eq._id}>
                [{eq.category}] {eq.brand} {eq.model} {eq.capacity ? `(${eq.capacity})` : ""}
              </option>
            ))}
          </select>
          {fieldErrors.equipmentId && (
            <p className="text-xs text-red-600 dark:text-red-400">{fieldErrors.equipmentId}</p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="book-type" className="block text-sm font-medium text-ink-secondary">
            Service Type
          </label>
          <select
            id="book-type"
            value={form.serviceType}
            onChange={(e) => setForm((p) => ({ ...p, serviceType: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm bg-surface-card"
          >
            {availableServiceTypes.map((st) => (
              <option key={st.value} value={st.value}>
                {st.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1">
          <label htmlFor="book-priority" className="block text-sm font-medium text-ink-secondary">
            Booking Priority
          </label>
          <select
            id="book-priority"
            value={form.bookingType}
            onChange={(e) => setForm((p) => ({ ...p, bookingType: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm bg-surface-card"
          >
            <option value="scheduled">Scheduled (৳{visitFees.scheduled} BDT visit fee)</option>
            <option value="emergency">Emergency (৳{visitFees.emergency} BDT visit fee)</option>
          </select>
        </div>

        {form.bookingType === "scheduled" && (
          <div className="space-y-1">
            <label htmlFor="book-date" className="block text-sm font-medium text-ink-secondary">
              Preferred Date &amp; Time
            </label>
            <input
              id="book-date"
              type="datetime-local"
              value={form.scheduledAt}
              onChange={(e) => setForm((p) => ({ ...p, scheduledAt: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm"
            />
            {fieldErrors.scheduledAt && (
              <p className="text-xs text-red-600 dark:text-red-400">{fieldErrors.scheduledAt}</p>
            )}
          </div>
        )}
      </div>

      <div className="space-y-1">
        <label htmlFor="book-address" className="block text-sm font-medium text-ink-secondary">
          Service Address
        </label>
        <input
          id="book-address"
          type="text"
          required
          value={form.address}
          onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
          className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm"
        />
        {fieldErrors.address && <p className="text-xs text-red-600 dark:text-red-400">{fieldErrors.address}</p>}
      </div>

      <div className="space-y-1">
        <label htmlFor="book-desc" className="block text-sm font-medium text-ink-secondary">
          Problem Description
        </label>
        <textarea
          id="book-desc"
          rows={3}
          required
          value={form.problemDescription}
          onChange={(e) => setForm((p) => ({ ...p, problemDescription: e.target.value }))}
          placeholder="Describe symptoms, error codes, or noise..."
          className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm"
        />
        {fieldErrors.problemDescription && (
          <p className="text-xs text-red-600 dark:text-red-400">{fieldErrors.problemDescription}</p>
        )}
      </div>

      <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-100">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" />
        <div>
          <p className="font-semibold">
            Advance Visit Fee: ৳{visitFees[form.bookingType]} BDT
          </p>
          <p>The visit fee is paid in advance and is not refundable if you decline the quotation.</p>
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="px-6 py-2.5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover disabled:opacity-60"
      >
        {submitting ? "Submitting..." : "Create Booking & Proceed to Visit Fee"}
      </button>
    </form>
  );
}
