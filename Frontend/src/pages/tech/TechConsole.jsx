import { useEffect, useState } from "react";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import StatusBadge from "../../components/StatusBadge";
import JobAttachmentsPanel from "../../components/portal/JobAttachmentsPanel";
import TechnicianAvatar from "../../components/portal/TechnicianAvatar";

const AVAILABILITY = ["Available", "Busy", "Off"];

export default function TechConsole() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [selected, setSelected] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [availability, setAvailability] = useState(user?.techAvailability || "Available");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [diag, setDiag] = useState({ problemFound: "", rootCause: "", estimatedLabour: "" });
  const [part, setPart] = useState({ partId: "", serialOrBatchNumber: "", oldPartReturnedToCustomer: false });
  const [labourUnits, setLabourUnits] = useState("");
  const [servicingCharge, setServicingCharge] = useState("");
  const [workPerformed, setWorkPerformed] = useState("");
  const [finalCondition, setFinalCondition] = useState("");
  const [hourMeterReading, setHourMeterReading] = useState("");
  const [reqPartName, setReqPartName] = useState("");
  const [reqPartQty, setReqPartQty] = useState(1);

  async function loadJobs() {
    setLoading(true);
    setError("");
    try {
      const res = await api("/api/bookings");
      setJobs(res.requests);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user?.techAvailability) {
      setAvailability(user.techAvailability);
    }
  }, [user?.techAvailability]);

  useEffect(() => {
    loadJobs();
    api("/api/catalog/parts").then((r) => setCatalog(r.parts)).catch(() => {});
  }, []);

  async function openJob(id) {
    setError("");
    setMessage("");
    try {
      const res = await api(`/api/bookings/${id}`);
      setSelected(res.booking);
    } catch (err) {
      setError(err.message);
    }
  }

  async function changeAvailability(value) {
    setError("");
    try {
      const res = await api("/api/technician/availability", {
        method: "PATCH",
        body: { availability: value },
      });
      setAvailability(res.techAvailability);
      setMessage("Availability updated.");
    } catch (err) {
      setError(err.message);
    }
  }

  // Runs a job action, then refreshes the selected job and the list
  async function act(path, body, successText) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api(`/api/bookings/${selected._id}${path}`, { method: "POST", body });
      const detail = await api(`/api/bookings/${selected._id}`);
      setSelected(detail.booking);
      setMessage(successText);
      loadJobs();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const s = selected?.status;

  return (
    <div className="space-y-6">
      {/* Availability dropdown in content area to preserve workflow */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <TechnicianAvatar technician={user} size="lg" />
          <div>
            <p className="text-sm text-ink-secondary">Only jobs assigned to you appear here.</p>
          </div>
        </div>
        <label className="text-xs font-semibold text-ink-secondary">
          Availability
          <select
            value={availability}
            onChange={(e) => changeAvailability(e.target.value)}
            className="mt-1 block px-3 py-2 rounded-xl border border-surface-border text-sm"
          >
            {AVAILABILITY.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
      </div>

      {error && <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>}
      {message && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">{message}</div>}

      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-6">
        <div className="bg-surface-card rounded-2xl border border-surface-border shadow-sm overflow-hidden">
          {loading ? (
            <p className="p-6 text-sm text-ink-secondary">Loading jobs...</p>
          ) : jobs.length === 0 ? (
            <p className="p-6 text-sm text-ink-secondary">No assigned jobs.</p>
          ) : (
            <ul className="divide-y divide-surface-border">
              {jobs.map((j) => (
                <li key={j._id}>
                  <button
                    onClick={() => openJob(j._id)}
                    className={`w-full text-left p-4 hover:bg-surface-subtle ${selected?._id === j._id ? "bg-brand-soft" : ""}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-ink-primary">{j.requestId}</span>
                      <StatusBadge status={j.status} />
                    </div>
                    <p className="text-xs text-ink-secondary mt-1">
                      {j.serviceType} · {j.bookingType}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-surface-card rounded-2xl border border-surface-border shadow-sm p-6 space-y-5">
          {!selected && <p className="text-sm text-ink-secondary">Select a job to work on it.</p>}

          {selected && (
            <>
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-ink-primary">{selected.requestId}</span>
                <StatusBadge status={s} />
              </div>

              {s === "Assigned" && (
                <button
                  disabled={busy}
                  onClick={() => act("/inspect", {}, "Inspection started.")}
                  className="px-4 py-2 rounded-xl bg-brand text-white text-sm font-semibold disabled:opacity-50"
                >
                  Start inspection
                </button>
              )}

              {s === "Inspecting" && (
                <div className="space-y-3 border-t border-surface-border pt-4">
                  <h3 className="text-sm font-bold text-ink-primary">Diagnosis report</h3>
                  <textarea
                    placeholder="What is wrong with the equipment?"
                    value={diag.problemFound}
                    onChange={(e) => setDiag({ ...diag, problemFound: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-surface-border text-sm"
                    rows={2}
                  />
                  <textarea
                    placeholder="Root cause"
                    value={diag.rootCause}
                    onChange={(e) => setDiag({ ...diag, rootCause: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-surface-border text-sm"
                    rows={2}
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Estimated labour (BDT)"
                    value={diag.estimatedLabour}
                    onChange={(e) => setDiag({ ...diag, estimatedLabour: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-surface-border text-sm"
                  />
                  <button
                    disabled={busy || diag.problemFound.length < 5 || diag.rootCause.length < 5 || diag.estimatedLabour === ""}
                    onClick={() =>
                      act(
                        "/diagnosis",
                        {
                          problemFound: diag.problemFound,
                          rootCause: diag.rootCause,
                          estimatedLabour: Number(diag.estimatedLabour),
                          recommendedParts: [],
                        },
                        "Diagnosis submitted. Waiting for the manager's quotation."
                      )
                    }
                    className="px-4 py-2 rounded-xl bg-brand text-white text-sm font-semibold disabled:opacity-50"
                  >
                    Submit diagnosis
                  </button>
                </div>
              )}

              {s === "In Progress" && (
                <div className="space-y-3 border-t border-surface-border pt-4">
                  <h3 className="text-sm font-bold text-ink-primary">Log installed part</h3>
                  <select
                    value={part.partId}
                    onChange={(e) => setPart({ ...part, partId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-surface-border text-sm"
                  >
                    <option value="">Select original part</option>
                    {catalog.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} · {p.brand} · batch {p.batchNumber}
                      </option>
                    ))}
                  </select>
                  <input
                    placeholder="Serial or batch number on the installed part"
                    value={part.serialOrBatchNumber}
                    onChange={(e) => setPart({ ...part, serialOrBatchNumber: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-surface-border text-sm"
                  />
                  <label className="flex items-center gap-2 text-sm text-ink-secondary">
                    <input
                      type="checkbox"
                      checked={part.oldPartReturnedToCustomer}
                      onChange={(e) => setPart({ ...part, oldPartReturnedToCustomer: e.target.checked })}
                    />
                    Old part returned to customer
                  </label>
                  <button
                    disabled={busy || !part.partId || !part.serialOrBatchNumber}
                    onClick={() => act("/parts", part, "Part recorded.")}
                    className="px-4 py-2 rounded-xl border border-surface-border text-sm font-semibold hover:bg-surface-subtle disabled:opacity-50"
                  >
                    Record part
                  </button>

                  <div className="space-y-3 border-t border-surface-border pt-4">
                    <h3 className="text-sm font-bold text-ink-primary">Request parts for this job</h3>
                    <div className="flex gap-2">
                      <input
                        placeholder="Part name / OEM #"
                        value={reqPartName}
                        onChange={(e) => setReqPartName(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-xl border border-surface-border text-sm"
                      />
                      <input
                        type="number"
                        min={1}
                        value={reqPartQty}
                        onChange={(e) => setReqPartQty(e.target.value)}
                        className="w-20 px-3 py-2 rounded-xl border border-surface-border text-sm"
                      />
                      <button
                        type="button"
                        disabled={busy || !reqPartName.trim()}
                        onClick={async () => {
                          setBusy(true);
                          setError("");
                          try {
                            await api("/api/procurement/parts-requests", {
                              method: "POST",
                              body: {
                                requestType: "service_job",
                                procurementScenario: "normal_unavailable",
                                serviceRequestId: selected._id,
                                items: [{ partName: reqPartName, quantity: Number(reqPartQty) || 1 }],
                              },
                            });
                            setReqPartName("");
                            setMessage("Parts requirement submitted to Manager.");
                          } catch (err) {
                            setError(err.message);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="px-3 py-2 rounded-xl border border-surface-border text-xs font-semibold hover:bg-surface-subtle"
                      >
                        Request
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-surface-border pt-4">
                    <h3 className="text-sm font-bold text-ink-primary">Completion report</h3>
                    <div className="space-y-2">
                      <div className="grid sm:grid-cols-2 gap-2">
                        <div>
                          <label htmlFor="labour-units" className="block text-sm font-medium text-ink-secondary">
                            Labour Units (integer ≥ 0)
                          </label>
                          <input
                            id="labour-units"
                            type="number"
                            min={0}
                            step={1}
                            placeholder="e.g. 1"
                            value={labourUnits}
                            onChange={(e) => setLabourUnits(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm"
                          />
                          <p className="text-xs text-ink-secondary mt-1">৳800 fixed payment per labour unit</p>
                        </div>
                        <div>
                          <label htmlFor="servicing-charge" className="block text-sm font-medium text-ink-secondary">
                            Servicing Charge (BDT)
                          </label>
                          <input
                            id="servicing-charge"
                            type="number"
                            min={0}
                            placeholder="e.g. 2000"
                            value={servicingCharge}
                            onChange={(e) => setServicingCharge(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm"
                          />
                          <p className="text-xs text-ink-secondary mt-1">45% commission applies to this amount</p>
                        </div>
                      </div>
                      <input
                        type="number"
                        min={0}
                        placeholder="Generator Hour-Meter Reading (optional)"
                        value={hourMeterReading}
                        onChange={(e) => setHourMeterReading(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-surface-border text-sm"
                      />
                      <textarea
                        placeholder="Completed work description (at least 10 characters)"
                        value={workPerformed}
                        onChange={(e) => setWorkPerformed(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-surface-border text-sm"
                        rows={3}
                      />
                      <textarea
                        placeholder="Final condition after repair (optional)"
                        value={finalCondition}
                        onChange={(e) => setFinalCondition(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-surface-border text-sm"
                        rows={2}
                      />
                    </div>
                    {(() => {
                      const parsedLabour = labourUnits === "" ? null : Number(labourUnits);
                      const validLabour =
                        parsedLabour !== null && Number.isInteger(parsedLabour) && parsedLabour >= 0;
                      const parsedCharge = servicingCharge === "" ? null : Number(servicingCharge);
                      const validCharge =
                        parsedCharge !== null && Number.isFinite(parsedCharge) && parsedCharge >= 0;
                      const fixedLabour = validLabour ? parsedLabour * 800 : 0;
                      const commission = validCharge ? Math.round(parsedCharge * 0.45) : 0;
                      return (
                        <div className="mt-3 p-3 rounded-xl bg-surface-subtle text-sm text-slate-800">
                          <div className="font-medium">
                            Fixed Labour Payment:{" "}
                            {validLabour ? `৳${fixedLabour} (${parsedLabour} × ৳800)` : "Enter labour units"}
                          </div>
                          <div className="mt-1">
                            Servicing Commission: {validCharge ? `৳${commission}` : "Enter servicing charge"}
                          </div>
                          <div className="mt-2 font-bold text-ink-primary">
                            Total Technician Earnings:{" "}
                            {validLabour && validCharge ? `৳${fixedLabour + commission}` : "—"}
                          </div>
                        </div>
                      );
                    })()}
                    <button
                      disabled={
                        busy ||
                        workPerformed.trim().length < 10 ||
                        labourUnits === "" ||
                        !Number.isInteger(Number(labourUnits)) ||
                        Number(labourUnits) < 0 ||
                        servicingCharge === "" ||
                        Number(servicingCharge) < 0
                      }
                      onClick={() =>
                        act(
                          "/complete",
                          {
                            workPerformed,
                            labourUnits: Number(labourUnits),
                            servicingCharge: Number(servicingCharge),
                            ...(finalCondition.trim() ? { finalCondition: finalCondition.trim() } : {}),
                            ...(hourMeterReading !== "" ? { hourMeterReading: Number(hourMeterReading) } : {}),
                          },
                          "Job marked completed."
                        )
                      }
                      className="px-4 py-2 rounded-xl bg-brand text-white text-sm font-semibold disabled:opacity-50"
                    >
                      Submit completion
                    </button>
                  </div>
                </div>
              )}

              {(s === "Quote Sent" || s === "Pending") && (
                <p className="text-sm text-ink-secondary border-t border-surface-border pt-4">
                  Waiting on the customer or manager. No action needed.
                </p>
              )}

              <JobAttachmentsPanel
                bookingId={selected._id}
                canEdit={["Assigned", "Inspecting", "In Progress"].includes(s)}
                beforeInspectionNotes={selected.beforeInspectionNotes || ""}
                finalCondition={selected.finalCondition || ""}
                attachments={selected.attachments || []}
                onRefresh={() => openJob(selected._id)}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
