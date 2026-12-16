export function calculateInvoicePaymentState(totalAmount, visitFeeCredited = 0) {
  const paidAmount = Math.min(totalAmount, visitFeeCredited);
  const balanceDue = Math.max(0, totalAmount - paidAmount);

  return {
    paidAmount,
    balanceDue,
    paymentStatus: balanceDue === 0 ? "Paid" : paidAmount > 0 ? "Partial" : "Unpaid",
  };
}
