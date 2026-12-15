import { useEffect, useState } from "react";

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

function buildUrl(path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

function getInitials(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "T";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const SIZE_CLASSES = {
  sm: "w-8 h-8 text-xs",
  md: "w-10 h-10 text-sm",
  lg: "w-14 h-14 text-base",
};

export default function TechnicianAvatar({
  technician,
  size = "md",
  cacheKey = 0,
}) {
  const [objectUrl, setObjectUrl] = useState(null);
  const [loading, setLoading] = useState(false);

  const techId = technician?._id || technician?.id;
  const hasPhoto = Boolean(
    technician?.hasProfilePhoto || technician?.profilePhotoUrl || technician?.profilePhotoKey
  );
  const photoPath =
    technician?.profilePhotoUrl ||
    (hasPhoto && techId ? `/api/bookings/technicians/${techId}/photo` : "");

  useEffect(() => {
    if (!hasPhoto || !photoPath) {
      setObjectUrl(null);
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    let createdUrl = null;
    setLoading(true);

    const sep = photoPath.includes("?") ? "&" : "?";
    const url = buildUrl(cacheKey ? `${photoPath}${sep}v=${cacheKey}` : photoPath);

    fetch(url, { credentials: "include", signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load photo");
        return res.blob();
      })
      .then((blob) => {
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
      })
      .catch((err) => {
        if (err?.name !== "AbortError") {
          setObjectUrl(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [hasPhoto, photoPath, cacheKey]);

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const initials = getInitials(technician?.name);

  if (objectUrl) {
    return (
      <img
        src={objectUrl}
        alt={technician?.name ? `${technician.name} avatar` : "Technician avatar"}
        className={`${sizeClass} rounded-full object-cover border border-surface-border shrink-0 bg-surface-muted`}
      />
    );
  }

  return (
    <div
      aria-label={technician?.name ? `${technician.name} default avatar` : "Default technician avatar"}
      className={`${sizeClass} rounded-full border border-surface-border shrink-0 flex items-center justify-center font-semibold select-none ${
        loading
          ? "bg-surface-subtle text-ink-muted animate-pulse"
          : "bg-brand/10 text-brand"
      }`}
    >
      {initials}
    </div>
  );
}
