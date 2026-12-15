import { useEffect, useMemo, useState } from "react";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import StatusBadge from "../../components/StatusBadge";

export default function CustomerAccount() {
  const { user, refreshUser } = useAuth();
  const [tab, setTab] = useState("profile");
  const [bookings, setBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [warrantyClaims, setWarrantyClaims] = useState([]);
  const [partInstallations, setPartInstallations] = useState([]);
  const [profile, setProfile] = useState({
    name: user?.name || "",
    phone: user?.phone || "",
    address: user?.address || "",
  });
  const [complaint, setComplaint] = useState({
    requestId: "",
    rating: 5,
    remark: "",
    isComplaint: true,
  });
  const [warranty, setWarranty] = useState({
    requestId: "",
    claimType: "labour",
    installedPartId: "",
    description: "",
  });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setError("");
    try {
      const [bookingRes, notificationRes, recordRes] = await Promise.all([
        api("/api/bookings"),
        api("/api/notifications"),
        api("/api/customer/service-records"),
      ]);
      setBookings(bookingRes.requests || []);
      setNotifications(notificationRes.notifications || []);
      setFeedback(recordRes.feedback || []);
      setWarrantyClaims(recordRes.warrantyClaims || []);
      setPartInstallations(recordRes.partInstallations || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    setProfile({
      name: user?.name || "",
      phone: user?.phone || "",
      address: user?.address || "",
    });
  }, [user]);

  const completedBookings = useMemo(
    () => bookings.filter((booking) => ["Completed", "Reviewed", "Closed"].includes(booking.status)),
    [bookings]
  );

  async function saveProfile(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      await api("/api/auth/profile", { method: "PATCH", body: profile });
      await refreshUser();
      setMessage("Profile updated.");
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitComplaint(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      await api("/api/feedback", {
        method: "POST",
        body: {
          requestId: complaint.requestId,
          rating: Number(complaint.rating),
          remark: complaint.remark,
          isComplaint: complaint.isComplaint,
        },
      });
      setComplaint({ requestId: "", rating: 5, remark: "", isComplaint: true });
      setMessage("Feedback or complaint submitted.");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitWarrantyClaim(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      await api("/api/warranty-claims", {
        method: "POST",
        body: {
          requestId: warranty.requestId,
          claimType: warranty.claimType,
          ...(warranty.claimType === "parts" ? { installedPartId: warranty.installedPartId } : {}),
          description: warranty.description,
        },
      });
      setWarranty({ requestId: "", claimType: "labour", installedPartId: "", description: "" });
      setMessage("Warranty claim submitted.");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function markRead(id) {
    try {
      await api(`/api/notifications/${id}/read`, { method: "PATCH" });
      setNotifications((items) =>
        items.map((item) => (item._id === id ? { ...item, isRead: true } : item))
      );
    } catch (err) {
      setError(err.message);
    }
  }

  const tabs = [
    { key: "profile", label: "Profile" },
    { key: "notifications", label: "Notifications" },
    { key: "support", label: "Complaints & Warranty" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-primary">Account & Support</h1>
        <p className="text-sm text-ink-secondary">Manage your profile, notifications, complaints, and warranty claims.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`px-4 py-2 rounded-full border text-sm font-medium ${
              tab === item.key
                ? "bg-brand text-white border-brand"
                : "bg-surface-card text-ink-secondary border-surface-border"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-700 dark:text-red-300">{error}</div>}
      {message && <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-sm text-emerald-700 dark:text-emerald-300">{message}</div>}

      {tab === "profile" && (
        <form onSubmit={saveProfile} className="bg-surface-card border border-surface-border rounded-2xl p-5 space-y-4 max-w-2xl">
          <h2 className="font-display font-bold text-lg text-ink-primary">Profile information</h2>
          <label className="block text-xs font-semibold text-ink-secondary">
            Full name
            <input required value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className="input-rounded mt-1.5" />
          </label>
          <label className="block text-xs font-semibold text-ink-secondary">
            Mobile number
            <input required value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} className="input-rounded mt-1.5" />
          </label>
          <label className="block text-xs font-semibold text-ink-secondary">
            Service address
            <textarea required rows={3} value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} className="input-rounded mt-1.5" />
          </label>
          <button type="submit" className="btn-pill-primary">Save profile</button>
        </form>
      )}

      {tab === "notifications" && (
        <div className="space-y-3">
          {notifications.length === 0 ? (
            <p className="text-sm text-ink-secondary">No notifications.</p>
          ) : (
            notifications.map((notification) => (
              <button
                key={notification._id}
                type="button"
                onClick={() => markRead(notification._id)}
                className={`w-full text-left p-4 rounded-2xl border ${
                  notification.isRead
                    ? "bg-surface-card border-surface-border"
                    : "bg-brand-soft border-brand/30"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-ink-primary">{notification.title}</p>
                  {!notification.isRead && <span className="w-2 h-2 rounded-full bg-brand shrink-0" />}
                </div>
                <p className="text-xs text-ink-secondary mt-1">{notification.message}</p>
              </button>
            ))
          )}
        </div>
      )}

      {tab === "support" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form onSubmit={submitComplaint} className="bg-surface-card border border-surface-border rounded-2xl p-5 space-y-4">
            <h2 className="font-display font-bold text-lg text-ink-primary">Feedback or complaint</h2>
            <select required value={complaint.requestId} onChange={(e) => setComplaint({ ...complaint, requestId: e.target.value })} className="input-rounded">
              <option value="">Select completed job</option>
              {completedBookings.map((booking) => (
                <option key={booking._id} value={booking._id}>{booking.requestId} · {booking.serviceType}</option>
              ))}
            </select>
            <select value={complaint.rating} onChange={(e) => setComplaint({ ...complaint, rating: e.target.value })} className="input-rounded">
              {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} / 5</option>)}
            </select>
            <textarea required rows={3} value={complaint.remark} onChange={(e) => setComplaint({ ...complaint, remark: e.target.value })} placeholder="Describe your feedback or complaint..." className="input-rounded" />
            <label className="flex items-center gap-2 text-xs text-ink-secondary">
              <input type="checkbox" checked={complaint.isComplaint} onChange={(e) => setComplaint({ ...complaint, isComplaint: e.target.checked })} />
              Submit as complaint
            </label>
            <button type="submit" className="btn-pill-primary">Submit</button>
          </form>

          <form onSubmit={submitWarrantyClaim} className="bg-surface-card border border-surface-border rounded-2xl p-5 space-y-4">
            <h2 className="font-display font-bold text-lg text-ink-primary">Warranty claim</h2>
            <select required value={warranty.requestId} onChange={(e) => setWarranty({ ...warranty, requestId: e.target.value })} className="input-rounded">
              <option value="">Select closed job</option>
              {bookings.filter((booking) => booking.status === "Closed").map((booking) => (
                <option key={booking._id} value={booking._id}>{booking.requestId} · {booking.serviceType}</option>
              ))}
            </select>
            <select value={warranty.claimType} onChange={(e) => setWarranty({ ...warranty, claimType: e.target.value, installedPartId: "" })} className="input-rounded">
              <option value="labour">Labour warranty</option>
              <option value="parts">Parts warranty</option>
            </select>
            {warranty.claimType === "parts" && (
              <select required value={warranty.installedPartId} onChange={(e) => setWarranty({ ...warranty, installedPartId: e.target.value })} className="input-rounded">
                <option value="">Select installed part</option>
                {partInstallations
                  .filter((installation) => installation.requestId?._id === warranty.requestId)
                  .map((installation) => (
                    <option key={installation._id} value={installation._id}>
                      {installation.partId?.name || "Part"} · {installation.serialOrBatchNumber}
                    </option>
                  ))}
              </select>
            )}
            <textarea required rows={3} value={warranty.description} onChange={(e) => setWarranty({ ...warranty, description: e.target.value })} placeholder="Describe the warranty issue..." className="input-rounded" />
            <button type="submit" className="btn-pill-primary">Submit claim</button>
          </form>

          <div className="lg:col-span-2 space-y-3">
            <h2 className="font-display font-bold text-lg text-ink-primary">Your service records</h2>
            {feedback.map((item) => (
              <div key={item._id} className="bg-surface-card border border-surface-border rounded-xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-ink-primary">{item.requestId?.requestId || "Service request"}</p>
                  <StatusBadge status={item.complaintStatus || "Feedback"} />
                </div>
                <p className="text-xs text-ink-secondary mt-1">{item.remark || "No remark"}</p>
              </div>
            ))}
            {warrantyClaims.map((claim) => (
              <div key={claim._id} className="bg-surface-card border border-surface-border rounded-xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-ink-primary">{claim.requestId?.requestId || "Warranty claim"}</p>
                  <StatusBadge status={claim.status} />
                </div>
                <p className="text-xs text-ink-secondary mt-1">{claim.claimType} warranty · {claim.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
