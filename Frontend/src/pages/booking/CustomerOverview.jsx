import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Wrench, PlusCircle, ClipboardList } from "lucide-react";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import StatusBadge from "../../components/StatusBadge";

export default function CustomerOverview() {
  const { user } = useAuth();
  const [equipment, setEquipment] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api("/api/equipment"), api("/api/bookings")])
      .then(([eqRes, reqRes]) => {
        setEquipment(eqRes.equipment || []);
        setRequests(reqRes.requests || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const activeCount = requests.filter(
    (r) => !["Closed", "Cancelled", "Rejected", "Quote Declined"].includes(r.status)
  ).length;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-surface-border p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-brand-navy">
            Welcome, {user?.name}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Manage your ACs and generators, track active repairs, and approve quotations.
          </p>
        </div>
        <Link
          to="/dashboard/book"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover"
        >
          <PlusCircle className="w-4 h-4" />
          Book Service
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-surface-border p-5 shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-brand-soft text-brand flex items-center justify-center">
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Registered Equipment</p>
            <p className="text-2xl font-extrabold text-brand-navy">
              {loading ? "—" : equipment.length}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-surface-border p-5 shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Active Service Requests</p>
            <p className="text-2xl font-extrabold text-brand-navy">
              {loading ? "—" : activeCount}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-surface-border shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-surface-border flex items-center justify-between">
          <h2 className="font-bold text-brand-navy text-sm">Recent Bookings</h2>
          <Link to="/dashboard/requests" className="text-xs font-semibold text-brand hover:underline">
            View all
          </Link>
        </div>
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading bookings...</div>
        ) : requests.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No bookings yet. Register your AC or generator to create your first service request.
          </div>
        ) : (
          <div className="divide-y divide-surface-border">
            {requests.slice(0, 5).map((r) => (
              <Link
                key={r._id}
                to={`/dashboard/requests/${r._id}`}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50 transition-colors"
              >
                <div>
                  <span className="font-mono text-xs font-bold text-brand-navy mr-2">
                    {r.requestId}
                  </span>
                  <span className="text-sm text-slate-700 capitalize">
                    {r.category} • {r.serviceType.replace("_", " ")}
                  </span>
                </div>
                <StatusBadge status={r.status} />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
