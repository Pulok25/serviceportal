// Display wording for values stored by the API. The stored values must not change.
const STATUS_LABELS = {
  Approved: "Accepted",
  "Approved Revisit": "Revisit accepted",
  "Approved Refund": "Refund accepted",
};

const PAYMENT_STATUS_LABELS = {
  unpaid: "Unpaid",
  pending_verification: "Pending check",
  verified: "Confirmed",
  rejected: "Rejected",
};

export const statusLabel = (status) => STATUS_LABELS[status] || status;
export const paymentStatusLabel = (status) => PAYMENT_STATUS_LABELS[status] || status;
export const paymentMethodLabel = (method) =>
  ({ bKash: "Mobile wallet", BankTransfer: "Bank Transfer" })[method] || method;

export const DEMO_PAYMENT_NOTE =
  "Demo only: do not send money. The live service takes this fee by bKash or Nagad. Enter a sample TrxID and number below.";
