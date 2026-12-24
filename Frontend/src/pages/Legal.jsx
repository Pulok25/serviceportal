import { useEffect, useState } from "react";
import { api } from "../api/client";
import { LEGAL_LAST_UPDATED } from "../config/site";

export default function Legal({ mode = "agreement" }) {
  const [info, setInfo] = useState(null);

  useEffect(() => {
    api("/api/public/info")
      .then((res) => setInfo(res.data))
      .catch(() => {});
  }, []);

  if (mode === "privacy") {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="bg-surface-card rounded-2xl border border-surface-border p-6 sm:p-8 space-y-5">
          <p className="rounded-md border border-surface-border bg-surface-subtle px-4 py-2.5 text-sm font-medium text-ink-primary">
            Sample document for demonstration.
          </p>
          <div className="border-b border-surface-border pb-4">
            <span className="font-mono text-xs text-brand font-semibold">
              Version {info?.privacyVersion || "1.0"}
            </span>
            <h1 className="text-2xl sm:text-3xl font-semibold text-ink-primary mt-1">
              GenacFix Privacy Policy
            </h1>
            <p className="text-xs text-ink-muted mt-1">Last updated: {LEGAL_LAST_UPDATED}</p>
          </div>

          <p className="text-sm text-ink-secondary leading-relaxed">
            We collect only the data we need to book, perform and prove your service, and we show it only to the people who need it.
          </p>

          <div className="overflow-x-auto border border-surface-border rounded-xl">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-surface-canvas text-ink-primary font-semibold border-b border-surface-border">
                <tr>
                  <th className="p-3">Data</th>
                  <th className="p-3">Why we collect it</th>
                  <th className="p-3">Who can see it</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border text-ink-secondary">
                <tr>
                  <td className="p-3 font-medium text-ink-primary">Name, email, mobile number, address</td>
                  <td className="p-3">Create your account, contact you, find the service location</td>
                  <td className="p-3">You, managers of your equipment category, the Super Admin</td>
                </tr>
                <tr>
                  <td className="p-3 font-medium text-ink-primary">Equipment details &amp; service history</td>
                  <td className="p-3">Route your booking, diagnose faults, plan maintenance reminders</td>
                  <td className="p-3">You, managers of that category, the assigned technician</td>
                </tr>
                <tr>
                  <td className="p-3 font-medium text-ink-primary">Booking, diagnosis, quotation, invoice</td>
                  <td className="p-3">Run and prove the job, handle warranty and complaints</td>
                  <td className="p-3">You, the assigned technician, managers of that category</td>
                </tr>
                <tr>
                  <td className="p-3 font-medium text-ink-primary">bKash or Nagad TrxID &amp; sender number</td>
                  <td className="p-3">Verify the visit fee and bills</td>
                  <td className="p-3">You, managers, the Super Admin</td>
                </tr>
                <tr>
                  <td className="p-3 font-medium text-ink-primary">Agreement version, date &amp; IP address</td>
                  <td className="p-3">Record that you accepted this agreement</td>
                  <td className="p-3">The Super Admin</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="space-y-2 text-sm text-ink-secondary">
            <h2 className="font-bold text-ink-primary">How we protect and use your data</h2>
            <ul className="list-disc pl-5 space-y-1.5 text-ink-secondary">
              <li>Your password is stored only in encrypted (hashed) form.</li>
              <li>You stay signed in with a secure session cookie that ends when you log out or after 8 hours.</li>
              <li>A technician sees your phone number only while your job is active.</li>
              <li>We do not sell your data. We share it only with staff handling your job and where required by law.</li>
              <li>
                Service records are kept for 5 years after a job is closed, so warranty and complaints can
                be checked. After that, personal data is deleted.
              </li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  const warranty = info?.labourWarrantyMonths;
  const summary = [
    [
      "Visit fee",
      `${info?.scheduledVisitFee ?? 500} BDT for Scheduled, ${info?.emergencyVisitFee ?? 1000} BDT for Emergency. If you accept our quotation, the visit fee is deducted from your final bill.`,
    ],
    [
      "Refund rule",
      `If you decline the quotation, the visit fee is not refunded. If GenacFix cancels the visit, the visit fee is refunded in full within ${info?.companyCancelRefundDays ?? 7} days.`,
    ],
    [
      "Warranty",
      `Labour warranty is ${warranty?.routine ?? 1} month (Routine servicing), ${warranty?.repair ?? 3} months (Repair), and ${warranty?.installation ?? 6} months (Installation). Warranty applies only to work booked and paid through GenacFix.`,
    ],
    ["Cancellation", "You may cancel for free until a technician is assigned."],
  ];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="bg-surface-card rounded-2xl border border-surface-border p-6 sm:p-8 space-y-5 text-sm text-ink-secondary leading-relaxed">
        <p className="rounded-md border border-surface-border bg-surface-subtle px-4 py-2.5 text-sm font-medium text-ink-primary">
          Sample document for demonstration.
        </p>
        <div className="border-b border-surface-border pb-4">
          <span className="font-mono text-xs text-brand font-semibold">
            Version {info?.agreementVersion || "1.0"}
          </span>
          <h1 className="text-2xl sm:text-3xl font-semibold text-ink-primary mt-1">
            GenacFix Customer Service Agreement
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Parties: Customer and GenacFix. Last updated: {LEGAL_LAST_UPDATED}
          </p>
        </div>

        <dl className="rounded-lg border border-surface-border divide-y divide-surface-border">
          {summary.map(([label, text]) => (
            <div key={label} className="grid sm:grid-cols-4 gap-1 sm:gap-4 px-4 py-3">
              <dt className="font-semibold text-ink-primary">{label}</dt>
              <dd className="sm:col-span-3">{text}</dd>
            </div>
          ))}
        </dl>

        <section className="space-y-2">
          <h2 className="font-bold text-ink-primary text-base">1. Booking and Visit Fee</h2>
          <p>
            A booking is reviewed only after you pay the visit fee ({info?.scheduledVisitFee ?? 500} BDT for Scheduled, {info?.emergencyVisitFee ?? 1000} BDT for Emergency) by bKash or Nagad and a manager verifies the unique TrxID.
          </p>
          <ul className="list-disc pl-5 space-y-1 text-ink-secondary">
            <li>If you accept our quotation, the visit fee is deducted from your final bill.</li>
            <li>If you decline the quotation, the visit fee is not refunded.</li>
            <li>If GenacFix cancels the visit, the visit fee is refunded in full within {info?.companyCancelRefundDays ?? 7} days.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-bold text-ink-primary text-base">2. Inspection, Diagnosis &amp; Quotation</h2>
          <p>
            No repair starts until you accept a written quotation in the portal. If you decline, the technician leaves and you pay only the visit fee.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-bold text-ink-primary text-base">3. Spare Parts &amp; Warranty</h2>
          <p>
            We fit only parts from the GenacFix original parts catalog and record each installed part&apos;s serial or batch number. Labour warranty is {info?.labourWarrantyMonths?.routine ?? 1} month (Routine servicing), {info?.labourWarrantyMonths?.repair ?? 3} months (Repair), and {info?.labourWarrantyMonths?.installation ?? 6} months (Installation). Warranty applies only to work booked and paid through GenacFix.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-bold text-ink-primary text-base">4. Emergency Service &amp; Cancellation</h2>
          <p>
            Emergency hours are {info?.emergencyHours?.start || "10:00"} to {info?.emergencyHours?.end || "18:00"} (Asia/Dhaka). Outside these hours, we offer the earliest scheduled slot. You may cancel for free until a technician is assigned.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-bold text-ink-primary text-base">5. Limitation of Liability</h2>
          <p>
            GenacFix&apos;s liability for any claim arising from a service is limited to the amount
            paid for that service. GenacFix is not liable for indirect or consequential loss,
            including loss of production or equipment damage caused by the customer&apos;s own
            actions or by an unrelated failure of the equipment.
          </p>
        </section>
      </div>
    </div>
  );
}
