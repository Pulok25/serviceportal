import { useState } from "react";
import { Download, ExternalLink, FileText, Image, ImageOff, Play } from "lucide-react";
import { api, clearApiCache } from "../../api/client";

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

function UnavailableMedia() {
  return (
    <div className="flex h-36 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-surface-border bg-surface-subtle px-3 text-center text-xs text-ink-secondary">
      <ImageOff className="w-5 h-5" />
      <span>File could not be loaded. It may be missing from storage.</span>
    </div>
  );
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
  const [broken, setBroken] = useState({});
  const markBroken = (id) => setBroken((prev) => ({ ...prev, [id]: true }));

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
          clearApiCache(); // this upload bypasses api(), so drop stale cached reads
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
    if (!window.confirm("Remove this file? This cannot be undone.")) return;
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
  const canPreview = !canEdit;

  return (
    <div className="rounded-xl border border-surface-border p-4 space-y-3 bg-surface-subtle/50">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-ink-primary">{meta.title}</h4>
        <span className="text-xs text-ink-muted">
          {stageAttachments.length} attachment{stageAttachments.length === 1 ? "" : "s"}
        </span>
      </div>

      {error && (
        <div role="alert" className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {success && (
        <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-700 dark:text-emerald-300">
          {success}
        </div>
      )}

      {canEdit ? (
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-ink-secondary">
            {meta.descriptionLabel}
            <div className="mt-1 flex gap-2">
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={meta.descriptionPlaceholder}
                className="flex-1 px-3 py-2 rounded-xl border border-surface-border text-xs bg-surface-card"
              />
              <button
                type="button"
                disabled={savingNote || !description.trim()}
                onClick={saveDescription}
                className="self-end px-3 py-2 rounded-xl border border-surface-border bg-surface-card text-xs font-semibold hover:bg-surface-subtle disabled:opacity-50"
              >
                {savingNote ? "Saving..." : "Save note"}
              </button>
            </div>
          </label>

          <div className="grid sm:grid-cols-3 gap-2 pt-1">
            <label className="block text-xs font-medium text-ink-secondary bg-surface-card border border-surface-border rounded-xl p-2.5 cursor-pointer hover:bg-surface-subtle">
              <span className="block font-semibold text-ink-primary">Images (multi)</span>
              <span className="block text-xs text-ink-muted">JPG, PNG, WebP · max 10MB</span>
              <input
                type="file"
                multiple
                accept={ACCEPT_BY_KIND.image}
                disabled={uploading}
                onChange={(e) => {
                  handleUpload(e.target.files, "image");
                  e.target.value = "";
                }}
                className="mt-1.5 block w-full text-xs"
              />
            </label>

            <label className="block text-xs font-medium text-ink-secondary bg-surface-card border border-surface-border rounded-xl p-2.5 cursor-pointer hover:bg-surface-subtle">
              <span className="block font-semibold text-ink-primary">Video</span>
              <span className="block text-xs text-ink-muted">MP4, WebM, MOV · max 50MB</span>
              <input
                type="file"
                accept={ACCEPT_BY_KIND.video}
                disabled={uploading}
                onChange={(e) => {
                  handleUpload(e.target.files, "video");
                  e.target.value = "";
                }}
                className="mt-1.5 block w-full text-xs"
              />
            </label>

            <label className="block text-xs font-medium text-ink-secondary bg-surface-card border border-surface-border rounded-xl p-2.5 cursor-pointer hover:bg-surface-subtle">
              <span className="block font-semibold text-ink-primary">PDF / Document</span>
              <span className="block text-xs text-ink-muted">PDF · max 15MB</span>
              <input
                type="file"
                accept={ACCEPT_BY_KIND.document}
                disabled={uploading}
                onChange={(e) => {
                  handleUpload(e.target.files, "document");
                  e.target.value = "";
                }}
                className="mt-1.5 block w-full text-xs"
              />
            </label>
          </div>

          {progress !== null && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-ink-secondary">
                <span>Uploading...</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-2 bg-surface-border rounded-full overflow-hidden">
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
          <p className="text-xs text-ink-secondary bg-surface-card rounded-lg p-2.5 border border-surface-border">
            <span className="font-semibold text-ink-muted">{meta.descriptionLabel}: </span>
            {initialDescription}
          </p>
        )
      )}

      {stageAttachments.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-3 pt-1">
          {stageAttachments.map((att) => {
            const url = `${API_BASE}${att.contentUrl}`;
            const downloadUrl = `${url}${url.includes("?") ? "&" : "?"}download=1`;
            return (
              <div
                key={att.id}
                className="rounded-xl border border-surface-border bg-surface-card p-2.5 space-y-2 min-w-0"
              >
                {broken[att.id] && <UnavailableMedia />}
                {att.category === "image" && !broken[att.id] && (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block rounded-lg overflow-hidden bg-surface-subtle"
                    aria-label={`Open ${att.originalFilename}`}
                  >
                    <img
                      src={url}
                      alt={att.originalFilename}
                      className="w-full h-36 object-cover group-hover:opacity-90 transition-opacity"
                      loading="lazy"
                      onError={() => markBroken(att.id)}
                    />
                  </a>
                )}
                {att.category === "video" && !broken[att.id] && (
                  <div className="relative">
                    <video
                      src={url}
                      controls
                      preload="metadata"
                      onError={() => markBroken(att.id)}
                      className="w-full h-36 rounded-lg bg-black"
                      aria-label={att.originalFilename}
                    />
                    <span className="pointer-events-none absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-xs font-semibold text-white">
                      <Play className="w-3 h-3" />
                      Video
                    </span>
                  </div>
                )}
                {att.category === "document" && (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-36 items-center justify-center gap-2 rounded-lg bg-surface-subtle border border-surface-border text-xs font-semibold text-brand hover:bg-surface-border/60 transition-colors"
                  >
                    <FileText className="w-6 h-6" />
                    <span>Open PDF</span>
                  </a>
                )}

                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2 text-xs text-ink-muted">
                    <span className="truncate" title={att.originalFilename}>
                      {att.originalFilename}
                    </span>
                    <span className="shrink-0">{formatBytes(att.sizeBytes)}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {canPreview && (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-surface-border px-2 py-1 text-xs font-semibold text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                      >
                        {att.category === "image" ? <Image className="w-3 h-3" /> : <ExternalLink className="w-3 h-3" />}
                        Preview
                      </a>
                    )}
                    <a
                      href={downloadUrl}
                      download={att.originalFilename}
                      className="inline-flex items-center gap-1 rounded-lg border border-surface-border px-2 py-1 text-xs font-semibold text-brand hover:bg-brand-soft"
                    >
                      <Download className="w-3 h-3" />
                      Download
                    </a>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleDelete(att.id)}
                        className="text-rose-600 dark:text-rose-400 hover:underline font-semibold shrink-0 text-xs"
                      >
                        Remove
                      </button>
                    )}
                  </div>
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
    <div id="job-evidence" className="space-y-3 border-t border-surface-border pt-4">
      <h3 className="text-sm font-bold text-ink-primary">
        Before &amp; After Inspection Evidence
      </h3>
      <StageSection
        key={`before-${bookingId}`}
        bookingId={bookingId}
        stage="before_inspection"
        canEdit={canEdit}
        initialDescription={beforeInspectionNotes}
        attachments={attachments}
        onRefresh={onRefresh}
      />
      <StageSection
        key={`after-${bookingId}`}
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
