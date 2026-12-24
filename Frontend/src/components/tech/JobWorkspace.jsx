import { useEffect, useState, useRef } from "react";
import { PackagePlus, Pause, Phone, Play, Truck } from "lucide-react";
import { api } from "../../api/client";
import { statusLabel } from "../../config/labels";
import StatusBadge from "../StatusBadge";
import JobAttachmentsPanel from "../portal/JobAttachmentsPanel";

const UPLOAD_STATUSES = ["Assigned", "Inspecting", "Inspection Report Submitted", "In Progress"];
const PARTS_REQUEST_STATUSES = [
  "Inspecting",
  "Inspection Report Submitted",
  "In Progress",
  "Waiting for Parts",
  "Pending",
];

function Notice({ children }) {
  return (
    <p className="rounded-lg border border-surface-border bg-surface-subtle p-3.5 text-sm text-ink-secondary">
      {children}
    </p>
  );
}

function Section({ title, children }) {
  return (
    <section className="space-y-3 border-t border-surface-border pt-5">
      <h4 className="text-base font-semibold text-ink-primary">{title}</h4>
      {children}
    </section>
  );
}

function Field({ label, children }) {
  return (
    <label className="block space-y-1.5 text-sm font-medium text-ink-primary">
      <span>{label}</span>
      {children}
    </label>
  );
}

/** Parts the technician has asked the Manager to source for this job. */
function PartsRequestSection({ job }) {
  const [requests, setRequests] = useState([]);
  const [partName, setPartName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const canRequest = PARTS_REQUEST_STATUSES.includes(job.status);

  async function load() {
    try {
      const res = await api(`/api/procurement/parts-requests?serviceRequestId=${job._id}`);
      setRequests(res.partsRequests || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, [job._id]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("/api/procurement/parts-requests", {
        method: "POST",
        body: {
          requestType: "service_job",
          procurementScenario: "normal_unavailable",
          serviceRequestId: job._id,
          items: [{ partName: partName.trim(), quantity: Number(quantity) }],
        },
      });
      setPartName("");
      setQuantity("1");
      setMessage("Parts request sent to the Manager.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!canRequest && requests.length === 0) return null;

  return (
    <Section title="Request parts from Manager">
      {canRequest && (
        <form onSubmit={submit} className="flex flex-col sm:flex-row gap-2">
          <input
            aria-label="Part name"
            value={partName}
            onChange={(e) => setPartName(e.target.value)}
            placeholder="Part name"
            minLength={2}
            maxLength={160}
            required
            className="input-field flex-1"
          />
          <input
            aria-label="Quantity"
            type="number"
            min={1}
            step={1}
            required
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="input-field sm:!w-24"
          />
          <button type="submit" disabled={busy || partName.trim().length < 2} className="btn-secondary">
            <PackagePlus className="w-4 h-4" />
            {busy ? "Sending..." : "Request part"}
          </button>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      {message && <p className="text-sm text-emerald-700 dark:text-emerald-300">{message}</p>}
      {requests.length > 0 && (
        <ul className="divide-y divide-surface-border rounded-lg border border-surface-border">
          {requests.map((r) => (
            <li key={r._id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm">
              <span className="text-ink-primary">
                {r.items.map((i) => `${i.partName} × ${i.quantity}`).join(", ")}
              </span>
              <span className="text-xs font-semibold text-ink-secondary">
                {r.requestNumber} · {statusLabel(r.status)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/**
 * Everything a technician does on one job. The parent keys this by job id so
 * half-typed forms never carry over from one job to another.
 */
export default function JobWorkspace({ job, catalog, onChanged }) {
  const status = job.status;
  const report = job.completionReport;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const feedbackRef = useRef(null);

  // Buttons sit far below the banner, especially on phones; bring the result into view.
  useEffect(() => {
    if (error || message) feedbackRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [error, message]);

  const [diag, setDiag] = useState({ problemFound: "", rootCause: "", estimatedLabour: "" });
  const [part, setPart] = useState({ partId: "", serialOrBatchNumber: "", oldPartReturnedToCustomer: false });
  const [done, setDone] = useState({
    workPerformed: report?.workPerformed || "",
    finalCondition: report?.finalCondition || "",
    serviceNotes: report?.serviceNotes || "",
    hourMeterReading: report?.hourMeterReading ?? "",
    labourUnits: report?.assignedLabourUnits ?? "",
    servicingCharge: report?.servicingChargeAtSubmission ?? "",
  });

  const attachments = job.attachments || [];
  const hasBefore = attachments.some((a) => a.stage === "before_inspection");
  const hasAfter = attachments.some((a) => a.stage === "after_repair");
  const isRework = status === "In Progress" && Boolean(report);
  const reworkNote = isRework ? job.statusHistory?.[job.statusHistory.length - 1]?.note : "";
  const phone = job.customerId?.phone;
  const callable = phone && /\d/.test(phone);

  async function act(path, body, successText) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api(`/api/bookings/${job._id}${path}`, { method: "POST", body });
      await onChanged();
      setMessage(successText);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const setStatus = (next, text) => act("/status", { status: next }, text);
  const updateDone = (key) => (e) => setDone((prev) => ({ ...prev, [key]: e.target.value }));
  const optionalNumber = (v) => (v === "" ? undefined : Number(v));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono text-base font-bold text-ink-primary">{job.requestId}</p>
          <p className="text-sm text-ink-secondary capitalize">
            {job.serviceType?.replaceAll("_", " ")} · {job.bookingType}
          </p>
        </div>
        <StatusBadge status={status} />
      </div>

      <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3 rounded-lg border border-surface-border bg-surface-subtle p-4 text-sm">
        <div>
          <dt className="text-xs text-ink-muted">Customer</dt>
          <dd className="font-semibold text-ink-primary">{job.customerId?.name || "Customer"}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Phone</dt>
          <dd className="font-semibold text-ink-primary">
            {callable ? (
              <a href={`tel:${phone}`} className="link-arrow">
                <Phone className="w-4 h-4" />
                {phone}
              </a>
            ) : (
              phone || "N/A"
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Equipment</dt>
          <dd className="font-semibold text-ink-primary">
            {job.equipmentId?.brand} {job.equipmentId?.model} {job.equipmentId?.capacity || ""}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Location</dt>
          <dd className="text-ink-primary">{job.address}</dd>
        </div>
        {job.problemDescription && (
          <div className="sm:col-span-2">
            <dt className="text-xs text-ink-muted">Reported problem</dt>
            <dd className="text-ink-primary">{job.problemDescription}</dd>
          </div>
        )}
      </dl>

      <div ref={feedbackRef} className="empty:hidden space-y-3">
        {error && (
          <div role="alert" className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3.5 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
        {message && (
          <div role="status" className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-3.5 text-sm text-emerald-700 dark:text-emerald-300">
            {message}
          </div>
        )}
      </div>

      {status === "Assigned" && (
        <button disabled={busy} onClick={() => act("/inspect", {}, "Inspection started.")} className="btn-primary w-full">
          <Play className="w-4 h-4" />
          Start inspection
        </button>
      )}

      {isRework && <Notice>Sent back for rework: {reworkNote || "see the Manager for details."}</Notice>}

      {status === "In Progress" && (
        <div className="grid sm:grid-cols-2 gap-2">
          <button disabled={busy} onClick={() => setStatus("Waiting for Parts", "Job marked as waiting for parts.")} className="btn-secondary">
            <Truck className="w-4 h-4" />
            Waiting for parts
          </button>
          <button disabled={busy} onClick={() => setStatus("Pending", "Job paused.")} className="btn-secondary">
            <Pause className="w-4 h-4" />
            Pause job
          </button>
        </div>
      )}

      {["Waiting for Parts", "Pending"].includes(status) && (
        <div className="space-y-2">
          <Notice>This job is on hold. Resume it to record parts, upload evidence or submit the report.</Notice>
          <button disabled={busy} onClick={() => setStatus("In Progress", "Work resumed.")} className="btn-primary w-full">
            <Play className="w-4 h-4" />
            Resume work
          </button>
          {status === "Waiting for Parts" && (
            <button disabled={busy} onClick={() => setStatus("Pending", "Job paused.")} className="btn-secondary w-full">
              <Pause className="w-4 h-4" />
              Pause job
            </button>
          )}
        </div>
      )}

      {status === "Inspection Report Submitted" && (
        <Notice>Report submitted. Wait for the Manager to review it and send the quotation.</Notice>
      )}
      {status === "Quote Sent" && <Notice>Quotation sent. Waiting for the customer to accept or decline.</Notice>}
      {status === "Quote Declined" && <Notice>The customer declined the quotation. No repair work is required.</Notice>}
      {["Completed", "Reviewed", "Closed"].includes(status) && (
        <Notice>Work submitted. Final confirmation is handled by the Manager.</Notice>
      )}

      <JobAttachmentsPanel
        bookingId={job._id}
        canEdit={UPLOAD_STATUSES.includes(status)}
        beforeInspectionNotes={job.beforeInspectionNotes || ""}
        finalCondition={job.finalCondition || ""}
        attachments={attachments}
        onRefresh={onChanged}
      />

      {status === "Inspecting" && (
        <Section title="Before-inspection report">
          <Field label="Problem found">
            <textarea rows={2} className="input-field" value={diag.problemFound} onChange={(e) => setDiag({ ...diag, problemFound: e.target.value })} />
          </Field>
          <Field label="Root cause">
            <textarea rows={2} className="input-field" value={diag.rootCause} onChange={(e) => setDiag({ ...diag, rootCause: e.target.value })} />
          </Field>
          <Field label="Estimated labour (BDT)">
            <input type="number" min={0} className="input-field" value={diag.estimatedLabour} onChange={(e) => setDiag({ ...diag, estimatedLabour: e.target.value })} />
          </Field>
          {!hasBefore && <p className="text-sm text-amber-700 dark:text-amber-300">Upload at least one Before Inspection file to submit this report.</p>}
          <p className="text-xs text-ink-muted">Problem and root cause need at least 5 characters each.</p>
          <button
            disabled={busy || !hasBefore || diag.problemFound.trim().length < 5 || diag.rootCause.trim().length < 5 || diag.estimatedLabour === ""}
            onClick={() =>
              act(
                "/diagnosis",
                { problemFound: diag.problemFound, rootCause: diag.rootCause, estimatedLabour: Number(diag.estimatedLabour), recommendedParts: [] },
                "Diagnosis submitted."
              )
            }
            className="btn-primary w-full"
          >
            Submit report to Manager
          </button>
        </Section>
      )}

      {job.diagnosis && (
        <Section title="Submitted inspection report">
          <p className="text-sm text-ink-secondary">Problem: {job.diagnosis.problemFound}</p>
          <p className="text-sm text-ink-secondary">Root cause: {job.diagnosis.rootCause}</p>
          <p className="text-sm text-ink-secondary">Estimated labour: ৳{job.diagnosis.estimatedLabour}</p>
        </Section>
      )}

      {status === "In Progress" && (
        <Section title="Record used parts">
          <select aria-label="Catalog part" value={part.partId} onChange={(e) => setPart({ ...part, partId: e.target.value })} className="input-field">
            <option value="">Select part</option>
            {catalog.map((item) => (
              <option key={item._id} value={item._id}>
                {item.name} · {item.sku || item.oemPartNumber || "No code"}
              </option>
            ))}
          </select>
          <input
            aria-label="Serial or batch number"
            value={part.serialOrBatchNumber}
            onChange={(e) => setPart({ ...part, serialOrBatchNumber: e.target.value })}
            placeholder="Serial / batch number"
            className="input-field"
          />
          <label className="flex items-center gap-2 text-sm text-ink-secondary">
            <input type="checkbox" checked={part.oldPartReturnedToCustomer} onChange={(e) => setPart({ ...part, oldPartReturnedToCustomer: e.target.checked })} />
            Old part returned to customer
          </label>
          <button
            disabled={busy || !part.partId || !part.serialOrBatchNumber.trim()}
            onClick={async () => {
              if (await act("/parts", part, "Used part recorded.")) {
                setPart({ partId: "", serialOrBatchNumber: "", oldPartReturnedToCustomer: false });
              }
            }}
            className="btn-secondary w-full"
          >
            Record used part
          </button>
        </Section>
      )}

      <PartsRequestSection job={job} />

      {status === "In Progress" && (
        <Section title="After-service report">
          <Field label="Work performed (at least 10 characters)">
            <textarea rows={3} className="input-field" value={done.workPerformed} onChange={updateDone("workPerformed")} />
          </Field>
          <Field label="Final equipment condition">
            <textarea rows={2} className="input-field" value={done.finalCondition} onChange={updateDone("finalCondition")} />
          </Field>
          <Field label="Service notes">
            <textarea rows={2} className="input-field" value={done.serviceNotes} onChange={updateDone("serviceNotes")} />
          </Field>
          <div className="grid sm:grid-cols-3 gap-3">
            <Field label="Hour meter">
              <input type="number" min={0} className="input-field" value={done.hourMeterReading} onChange={updateDone("hourMeterReading")} />
            </Field>
            <Field label="Labour units (required)">
              <input type="number" min={0} step={1} required className="input-field" value={done.labourUnits} onChange={updateDone("labourUnits")} />
            </Field>
            <Field label="Service charge (BDT)">
              <input type="number" min={0} className="input-field" value={done.servicingCharge} onChange={updateDone("servicingCharge")} />
            </Field>
          </div>
          {!hasAfter && <p className="text-sm text-amber-700 dark:text-amber-300">Upload at least one After Repair file to submit this report.</p>}
          <button
            disabled={
              busy ||
              !hasAfter ||
              done.workPerformed.trim().length < 10 ||
              done.servicingCharge === "" ||
              !/^\d+$/.test(String(done.labourUnits))
            }
            onClick={() =>
              act(
                "/complete",
                {
                  workPerformed: done.workPerformed.trim(),
                  finalCondition: done.finalCondition.trim(),
                  serviceNotes: done.serviceNotes.trim(),
                  hourMeterReading: optionalNumber(done.hourMeterReading),
                  labourUnits: Number(done.labourUnits),
                  servicingCharge: Number(done.servicingCharge),
                },
                "After-service report submitted to Manager."
              )
            }
            className="btn-primary w-full"
          >
            Submit after-service report
          </button>
        </Section>
      )}

      {report && status !== "In Progress" && (
        <Section title="Submitted after-service report">
          <p className="text-sm text-ink-secondary">{report.workPerformed}</p>
          {report.finalCondition && <p className="text-sm text-ink-secondary">Final condition: {report.finalCondition}</p>}
          <p className="text-sm font-semibold text-ink-primary">
            Earnings: ৳{Number(report.totalEarnings || 0).toLocaleString()} ·{" "}
            {report.paymentRecorded ? "Paid" : report.adminApproved ? "Accepted" : report.approvalStatus === "rejected" ? "Rejected" : "Pending approval"}
          </p>
        </Section>
      )}
    </div>
  );
}
