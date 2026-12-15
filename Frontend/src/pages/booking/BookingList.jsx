import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api/client";
import StatusBadge from "../../components/StatusBadge";

const PAYMENT_LABELS = {
  unpaid: "Unpaid",
  pending_verification: "Pending Verification",
  verified: "Verified",
  rejected: "Rejected",
};

export default function BookingList() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/api/bookings")
      .then((res) => setRequests(res.requests || []))
      .catch((err) => setError(err.message || "Failed to load bookings"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-ink-primary">My Bookings</h1>
          <p className="text-sm text-ink-secondary">
            Track live service progress, visit fee verification, and quotations.
          </p>
        </div>
        <Link
          to="/dashboard/book"
          className="px-4 py-2.5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover"
        >
          New Booking
        </Link>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs sm:text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-surface-card rounded-2xl border border-surface-border p-8 text-sm text-ink-muted">
          Loading bookings...
        </div>
      ) : requests.length === 0 ? (
        <div className="bg-surface-card rounded-2xl border border-surface-border p-8 text-center space-y-2">
          <p className="font-semibold text-ink-primary text-sm">No service requests yet</p>
          <p className="text-xs text-ink-muted">
            Create your first booking to get started.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((r) => {
            const payStatus = r.visitFeePayment?.status || "unpaid";
            return (
              <div
                key={r._id}
                className="bg-surface-card rounded-2xl border border-surface-border p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-ink-primary bg-surface-subtle px-2 py-0.5 rounded">
                      {r.requestId}
                    </span>
                    <StatusBadge status={r.status} />
                    {r.bookingType === "emergency" && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/60">
                        Emergency
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-ink-primary">
                    {r.equipmentId
                      ? `${r.equipmentId.brand} ${r.equipmentId.model} (${r.category})`
                      : r.category}{" "}
                    — <span className="capitalize">{r.serviceType.replace("_", " ")}</span>
                  </p>
                  <p className="text-xs text-ink-muted">
                    Visit Fee: <span className="font-mono">৳{r.visitFeeAmount}</span> • Payment:{" "}
                    <span className="font-medium text-ink-secondary">
                      {PAYMENT_LABELS[payStatus] || payStatus}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {["unpaid", "rejected"].includes(payStatus) && r.status !== "Cancelled" && (
                    <Link
                      to={`/dashboard/requests/${r._id}`}
                      className="px-3.5 py-2 rounded-xl bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600"
                    >
                      Pay Visit Fee
                    </Link>
                  )}
                  <Link
                    to={`/dashboard/requests/${r._id}`}
                    className="px-3.5 py-2 rounded-xl border border-surface-border text-xs font-semibold text-ink-primary hover:bg-surface-subtle"
                  >
                    View Details
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
