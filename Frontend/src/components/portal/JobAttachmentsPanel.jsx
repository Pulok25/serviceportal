import { useState } from "react";
import { api } from "../../api/client";

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

const STAGE_META = {
  before_inspection: {
    title: "Before Inspection",
    descriptionLabel: "Initial condition description",
    descriptionPlaceholder: "Describe equipment condition before inspection...",
  },
  after_repair: {
    title: "After Inspection / Repair",
    descriptionLabel: "Final condition",
    descriptionPlaceholder: "Describe equipment final condition after repair...",
  },
};

const ACCEPT_BY_KIND = {
  image: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
  video: "video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov",
  document: "application/pdf,.pdf",
};

const MAX_BYTES = {
  image: 10 * 1024 * 1024,
  video: 50 * 1024 * 1024,
  document: 15 * 1024 * 1024,
};

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function StageSection({
  bookingId,
  stage,
  canEdit,
  initialDescription,
  attachments,
  onRefresh,
}) {
  const meta = STAGE_META[stage];
  const [description, setDescription] = useState(initialDescription || "");
  const [progress, setProgress] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function handleUpload(fileList, kind) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    setError("");
    setSuccess("");

    const maxBytes = MAX_BYTES[kind];
    for (const file of files) {
      if (file.size > maxBytes) {
        setError(
          `${file.name} exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB ${kind} limit.`
        );
        return;
      }
    }

    const formData = new FormData();
    formData.append("stage", stage);
    if (description.trim()) {
      formData.append("description", description.trim());
    }
    for (const file of files) {
      formData.append("files", file);
    }

    setUploading(true);
    setProgress(0);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE}/api/bookings/${bookingId}/attachments`);
    xhr.withCredentials = true;

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        setProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };

    xhr.onload = async () => {
      setUploading(false);
      setProgress(null);
      try {
        const data = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300) {
          setSuccess(`Uploaded ${files.length} ${kind} file(s) to ${meta.title}.`);
          if (onRefresh) await onRefresh();
        } else {
          setError(data.message || `Upload failed (${xhr.status})`);
        }
      } catch {
        setError(`Upload failed (${xhr.status})`);
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      setProgress(null);
      setError("Network error while uploading file(s).");
    };

    xhr.send(formData);
  }

  async function saveDescription() {
    if (!description.trim()) return;
    setSavingNote(true);
    setError("");
    setSuccess("");
    try {
      await api(`/api/bookings/${bookingId}/stage-notes`, {
        method: "PATCH",
        body: { stage, description: description.trim() },
      });
      setSuccess(`${meta.descriptionLabel} saved.`);
      if (onRefresh) await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingNote(false);
    }
  }

  async function handleDelete(attId) {
    setError("");
    setSuccess("");
    try {
      await api(`/api/bookings/${bookingId}/attachments/${attId}`, {
        method: "DELETE",
      });
      setSuccess("Attachment deleted.");
      if (onRefresh) await onRefresh();
    } catch (err) {
      setError(err.message);
    }
  }

  const stageAttachments = (attachments || []).filter((a) => a.stage === stage);

  return (
    <div className="rounded-xl border border-surface-border p-4 space-y-3 bg-slate-50/50">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-brand-navy">{meta.title}</h4>
        <span className="text-xs text-slate-500">
          {stageAttachments.length} attachment{stageAttachments.length === 1 ? "" : "s"}
        </span>
      </div>

      {error && (
        <div role="alert" className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
          {success}
        </div>
      )}

      {canEdit ? (
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-600">
            {meta.descriptionLabel}
            <div className="mt-1 flex gap-2">
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={meta.descriptionPlaceholder}
                className="flex-1 px-3 py-2 rounded-xl border border-surface-border text-xs bg-white"
              />
              <button
                type="button"
                disabled={savingNote || !description.trim()}
                onClick={saveDescription}
                className="self-end px-3 py-2 rounded-xl border border-surface-border bg-white text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
              >
                {savingNote ? "Saving..." : "Save note"}
              </button>
            </div>
          </label>

          <div className="grid sm:grid-cols-3 gap-2 pt-1">
            <label className="block text-xs font-medium text-slate-600 bg-white border border-surface-border rounded-xl p-2.5 cursor-pointer hover:bg-slate-50">
              <span className="block font-semibold text-brand-navy">Images (multi)</span>
              <span className="block text-[11px] text-slate-400">JPG, PNG, WebP · max 10MB</span>
              <input
                type="file"
                multiple
                accept={ACCEPT_BY_KIND.image}
                disabled={uploading}
                onChange={(e) => {
                  handleUpload(e.target.files, "image");
                  e.target.value = "";
                }}
                className="mt-1.5 block w-full text-[11px]"
              />
            </label>

            <label className="block text-xs font-medium text-slate-600 bg-white border border-surface-border rounded-xl p-2.5 cursor-pointer hover:bg-slate-50">
              <span className="block font-semibold text-brand-navy">Video</span>
              <span className="block text-[11px] text-slate-400">MP4, WebM, MOV · max 50MB</span>
              <input
                type="file"
                accept={ACCEPT_BY_KIND.video}
                disabled={uploading}
                onChange={(e) => {
                  handleUpload(e.target.files, "video");
                  e.target.value = "";
                }}
                className="mt-1.5 block w-full text-[11px]"
              />
            </label>

            <label className="block text-xs font-medium text-slate-600 bg-white border border-surface-border rounded-xl p-2.5 cursor-pointer hover:bg-slate-50">
              <span className="block font-semibold text-brand-navy">PDF / Document</span>
              <span className="block text-[11px] text-slate-400">PDF · max 15MB</span>
              <input
                type="file"
                accept={ACCEPT_BY_KIND.document}
                disabled={uploading}
                onChange={(e) => {
                  handleUpload(e.target.files, "document");
                  e.target.value = "";
                }}
                className="mt-1.5 block w-full text-[11px]"
              />
            </label>
          </div>

          {progress !== null && (
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-600">
                <span>Uploading...</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        initialDescription && (
          <p className="text-xs text-slate-700 bg-white rounded-lg p-2.5 border border-surface-border">
            <span className="font-semibold text-slate-500">{meta.descriptionLabel}: </span>
            {initialDescription}
          </p>
        )
      )}

      {stageAttachments.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-3 pt-1">
          {stageAttachments.map((att) => {
            const url = `${API_BASE}${att.contentUrl}`;
            return (
              <div
                key={att.id}
                className="rounded-xl border border-surface-border bg-white p-2.5 space-y-2"
              >
                {att.category === "image" && (
                  <img
                    src={url}
                    alt={att.originalFilename}
                    className="w-full h-36 object-cover rounded-lg bg-slate-100"
                    loading="lazy"
                  />
                )}
                {att.category === "video" && (
                  <video
                    src={url}
                    controls
                    preload="metadata"
                    className="w-full h-36 rounded-lg bg-black"
                  />
                )}
                {att.category === "document" && (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-surface-border text-xs font-semibold text-brand hover:underline"
                  >
                    <span>PDF Document</span>
                    <span>Open</span>
                  </a>
                )}

                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="truncate" title={att.originalFilename}>
                    {att.originalFilename} ({formatBytes(att.sizeBytes)})
                  </span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => handleDelete(att.id)}
                      className="text-rose-600 hover:underline font-semibold shrink-0"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function JobAttachmentsPanel({
  bookingId,
  canEdit = false,
  beforeInspectionNotes = "",
  finalCondition = "",
  attachments = [],
  onRefresh,
}) {
  return (
    <div className="space-y-3 border-t border-surface-border pt-4">
      <h3 className="text-sm font-bold text-brand-navy">
        Before &amp; After Inspection Evidence
      </h3>
      <StageSection
        bookingId={bookingId}
        stage="before_inspection"
        canEdit={canEdit}
        initialDescription={beforeInspectionNotes}
        attachments={attachments}
        onRefresh={onRefresh}
      />
      <StageSection
        bookingId={bookingId}
        stage="after_repair"
        canEdit={canEdit}
        initialDescription={finalCondition}
        attachments={attachments}
        onRefresh={onRefresh}
      />
    </div>
  );
}
