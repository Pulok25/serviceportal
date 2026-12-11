const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

function buildApiUrl(path) {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE}${normalizedPath}`;
}

export async function api(path, { method = "GET", body, headers = {}, signal } = {}) {
  const isFormData = body instanceof FormData;
  const res = await fetch(buildApiUrl(path), {
    method,
    credentials: "include",
    signal,
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...headers,
    },
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detailText =
      Array.isArray(data.details) && data.details.length
        ? data.details.map((d) => (d.path ? `${d.path}: ${d.message}` : d.message)).join("; ")
        : "";
    const message = detailText
      ? `${data.message || "Validation failed"}: ${detailText}`
      : data.message || `Request failed (HTTP ${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    err.details = data.details || [];
    throw err;
  }
  return data;
}
