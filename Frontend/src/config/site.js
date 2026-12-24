// Public contact link used by every WhatsApp button on the website.
const WHATSAPP_BASE = "https://wa.me/8801600929449";

export function whatsappLink(message) {
  return message ? `${WHATSAPP_BASE}?text=${encodeURIComponent(message)}` : WHATSAPP_BASE;
}

// Date the current legal documents were published. Update when their text changes.
export const LEGAL_LAST_UPDATED = "24 December 2026";
