import logoImg from "../../../Assets/logo.jpg";
import { formatCurrency } from "../../utils/invoiceMapper";

export default function InvoiceDocument({ data, className = "" }) {
  if (!data) return null;

  const { company, customer, meta, lineItems, financials, sidebar, signature } = data;
  const showPaidRow =
    financials.paidAmount > 0 || financials.balanceDue !== financials.totalAmount;

  return (
    <article
      className={`invoice-a4-sheet bg-white text-[#1E293B] w-full max-w-[794px] mx-auto shadow-float print:shadow-none print:max-w-none print:w-[210mm] overflow-hidden print:overflow-visible flex flex-col justify-between ${className}`}
      style={{ fontFamily: "Inter, system-ui, sans-serif" }}
    >
      <div>
        {/* TOP HEADER */}
        <header className="flex flex-col sm:flex-row print:flex-row items-stretch">
          {/* Top-Left Company Logo */}
          <div className="sm:w-[32%] print:w-[32%] px-6 sm:px-8 py-5 sm:py-6 flex items-center gap-3 bg-white">
            <div className="w-12 h-12 rounded-2xl border border-[#E2E8F0] bg-white p-1 flex items-center justify-center shrink-0 shadow-sm print:shadow-none">
              <img
                src={logoImg}
                alt={`${company.name} Logo`}
                className="w-full h-full object-contain rounded-xl"
              />
            </div>
            <div className="min-w-0">
              <p className="font-display font-extrabold text-lg tracking-tight text-[#152F66] leading-tight uppercase">
                {company.name}
              </p>
              <p className="text-[10px] font-medium text-[#64748B] leading-snug mt-0.5">
                {company.tagline}
              </p>
            </div>
          </div>

          {/* Top-Right Navy Decorative Header */}
          <div className="relative flex-1 bg-[#152F66] text-white sm:rounded-bl-[52px] sm:rounded-br-[42px] print:rounded-bl-[52px] print:rounded-br-[42px] min-h-[116px] flex items-center justify-between pl-8 sm:pl-12 pr-0 overflow-hidden">
            <div className="relative z-10 py-6">
              <h1 className="font-display font-extrabold text-3xl sm:text-[38px] tracking-wide uppercase leading-none text-white">
                INVOICE:
              </h1>
            </div>

            {/* Bauhaus Geometric Composition (Top-Right) */}
            <svg
              viewBox="0 0 185 128"
              className="h-[116px] sm:h-[128px] w-auto shrink-0 select-none"
              aria-hidden="true"
            >
              {/* Cyan quarter-circle */}
              <path d="M 48 0 A 38 38 0 0 0 86 38 L 86 0 Z" fill="#5EC2E7" />
              {/* Horizontal striped blue/navy/cyan block */}
              <rect x="86" y="0" width="54" height="16" fill="#2D74C4" />
              <rect x="86" y="16" width="54" height="12" fill="#152F66" />
              <rect x="86" y="28" width="54" height="13" fill="#2D74C4" />
              <rect x="86" y="41" width="54" height="13" fill="#5EC2E7" />
              {/* Cyan vertical rounded pill with two navy dots */}
              <path
                d="M 140 0 H 185 V 36 A 22.5 22.5 0 0 1 140 36 Z"
                fill="#5EC2E7"
              />
              <circle cx="162.5" cy="18" r="3.5" fill="#152F66" />
              <circle cx="162.5" cy="34" r="3.5" fill="#152F66" />
              {/* Lower-right curved royal blue & navy geometric arcs */}
              <path d="M 86 54 H 140 V 128 H 86 Z" fill="#152F66" />
              <path d="M 86 98 A 44 44 0 0 1 130 54 L 130 128 H 86 Z" fill="#2D74C4" />
              <circle cx="114" cy="100" r="14" fill="#152F66" />
              <path
                d="M 140 54 H 185 V 128 H 140 Z"
                fill="#2D74C4"
              />
              <path
                d="M 140 54 A 45 45 0 0 1 185 99 V 54 Z"
                fill="#152F66"
              />
            </svg>
          </div>
        </header>

        {/* COMPANY & CUSTOMER / INVOICE METADATA */}
        <section className="px-6 sm:px-9 pt-5 pb-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B] border-b border-[#F1F5F9] pb-2.5">
            <span>
              <strong className="text-[#152F66]">{company.name}</strong> · {company.address}
            </span>
            <span className="uppercase tracking-wider font-semibold text-[#2D74C4]">
              {meta.invoiceType} Invoice · {meta.status} ({meta.paymentStatus})
            </span>
          </div>

          <div className="flex flex-col sm:flex-row print:flex-row justify-between gap-6 items-start">
            {/* Customer Info */}
            <div className="space-y-2 flex-1 min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-xs font-bold tracking-wider uppercase text-[#2D74C4] shrink-0">
                  INVOICE TO :
                </span>
                <h2 className="font-display font-bold text-xl sm:text-[22px] text-[#1E293B] leading-tight break-words">
                  {customer.name}
                </h2>
              </div>

              <div className="sm:pl-[86px] print:pl-[86px] space-y-1 text-xs text-[#475569]">
                {customer.address && (
                  <p className="flex items-start gap-2">
                    <span
                      className="w-2 h-2 rounded-full bg-[#2D74C4] mt-1 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{customer.address}</span>
                  </p>
                )}
                {customer.phone && (
                  <p className="flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-full bg-[#2D74C4] shrink-0"
                      aria-hidden="true"
                    />
                    <span>{customer.phone}</span>
                  </p>
                )}
                {customer.email && (
                  <p className="flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-full bg-[#2D74C4] shrink-0"
                      aria-hidden="true"
                    />
                    <span>{customer.email}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Invoice Metadata */}
            <div className="text-xs space-y-1.5 sm:min-w-[200px] print:min-w-[200px] shrink-0">
              <div className="flex items-center justify-between sm:justify-start gap-3">
                <span className="font-bold text-[#1E293B] w-24">Invoice No:</span>
                <span className="font-mono text-[#334155]">{meta.invoiceNumber}</span>
              </div>
              <div className="flex items-center justify-between sm:justify-start gap-3">
                <span className="font-bold text-[#1E293B] w-24">Invoice Date:</span>
                <span className="text-[#334155]">{meta.invoiceDate}</span>
              </div>
              <div className="flex items-center justify-between sm:justify-start gap-3">
                <span className="font-bold text-[#1E293B] w-24">Account No:</span>
                <span className="font-mono text-[#334155]">{meta.accountNumber}</span>
              </div>
            </div>
          </div>
        </section>

        {/* TOP BODY DIVIDER */}
        <div className="mx-6 sm:mx-9 border-t-[1.5px] border-[#2D74C4]" />

        {/* INVOICE BODY: LEFT SIDEBAR + MAIN TABLE */}
        <section className="grid grid-cols-1 sm:grid-cols-[205px_minmax(0,1fr)] print:grid-cols-[205px_minmax(0,1fr)] gap-6 py-4 items-stretch">
          {/* Left Rounded Sidebar */}
          <aside className="bg-[#E7E9EE] sm:rounded-r-[36px] print:rounded-r-[36px] px-6 sm:pl-9 sm:pr-5 py-7 space-y-7 text-xs break-inside-avoid">
            <div className="space-y-2">
              <h3 className="font-display font-bold text-[12px] uppercase tracking-wide text-[#152F66] leading-snug">
                PAYMENT
                <br />
                METHOD
              </h3>
              <ul className="space-y-1 text-[11px] text-[#475569] leading-relaxed">
                {sidebar.paymentMethods.map((method, i) => (
                  <li key={i} className="break-words">
                    {method}
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <h3 className="font-display font-bold text-[12px] uppercase tracking-wide text-[#152F66] leading-snug">
                TERMS &amp;
                <br />
                CONDITIONS:
              </h3>
              <div className="space-y-2 text-[11px] text-[#475569] leading-relaxed">
                {sidebar.termsLines.map((line, i) => (
                  <p key={i} className="break-words">
                    {line}
                  </p>
                ))}
              </div>
            </div>
          </aside>

          {/* Right Main Table + Totals */}
          <div className="px-6 sm:pl-2 sm:pr-9 print:pl-2 print:pr-9 flex flex-col justify-between min-w-0">
            <div className="overflow-x-auto print:overflow-visible">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b-[1.5px] border-[#2D74C4]">
                    <th className="py-3 pr-3 font-display font-bold text-[12px] uppercase tracking-wide text-[#152F66]">
                      PRODUCT
                    </th>
                    <th className="py-3 px-2 font-display font-bold text-[12px] uppercase tracking-wide text-[#152F66] text-right whitespace-nowrap">
                      PRICE
                    </th>
                    <th className="py-3 px-2 font-display font-bold text-[12px] uppercase tracking-wide text-[#152F66] text-right whitespace-nowrap">
                      QTY
                    </th>
                    <th className="py-3 pl-2 font-display font-bold text-[12px] uppercase tracking-wide text-[#152F66] text-right whitespace-nowrap">
                      TOTAL
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {lineItems.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-xs text-[#64748B] text-center">
                        No billable line items recorded.
                      </td>
                    </tr>
                  ) : (
                    lineItems.map((item) => (
                      <tr key={item.id} className="break-inside-avoid align-top">
                        <td className="py-3 pr-3">
                          <p className="text-[12.5px] font-medium text-[#1E293B] leading-snug">
                            {item.name}
                          </p>
                          {item.description && (
                            <p className="text-[10.5px] text-[#64748B] mt-0.5 leading-snug">
                              {item.description}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-2 text-[12px] text-[#475569] text-right tabular-nums whitespace-nowrap">
                          {formatCurrency(item.unitPrice)}
                        </td>
                        <td className="py-3 px-2 text-[12px] text-[#475569] text-right tabular-nums whitespace-nowrap">
                          {item.quantity}
                        </td>
                        <td className="py-3 pl-2 text-[12.5px] font-semibold text-[#1E293B] text-right tabular-nums whitespace-nowrap">
                          {formatCurrency(item.total)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Summary Totals */}
            <div className="mt-6 pt-3 border-t border-[#E2E8F0] flex justify-end break-inside-avoid">
              <div className="w-full max-w-[260px] space-y-2 text-xs">
                <div className="flex items-center justify-between gap-4">
                  <span className="font-display font-bold uppercase tracking-wide text-[#1E293B]">
                    SUB TOTAL
                  </span>
                  <span className="tabular-nums font-medium text-[#334155]">
                    {formatCurrency(financials.subtotal)}
                  </span>
                </div>

                {financials.discountAmount > 0 && (
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-display font-bold uppercase tracking-wide text-[#1E293B]">
                      DISCOUNT{financials.discountRate > 0 ? ` (${financials.discountRate}%)` : ""}
                    </span>
                    <span className="tabular-nums font-medium text-emerald-700">
                      -{formatCurrency(financials.discountAmount)}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-4">
                  <span className="font-display font-bold uppercase tracking-wide text-[#1E293B]">
                    TAX{financials.vatRate > 0 ? ` (${financials.vatRate}%)` : ""}
                  </span>
                  <span className="tabular-nums font-medium text-[#334155]">
                    {formatCurrency(financials.vatAmount)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 pt-1.5 border-t border-[#CBD5E1] text-[13.5px]">
                  <span className="font-display font-extrabold uppercase tracking-wide text-[#152F66]">
                    TOTAL
                  </span>
                  <span className="tabular-nums font-extrabold text-[#152F66]">
                    {formatCurrency(financials.totalAmount)}
                  </span>
                </div>

                {showPaidRow && (
                  <>
                    <div className="flex items-center justify-between gap-4 text-[11px] text-[#475569]">
                      <span className="font-semibold uppercase tracking-wide">
                        {financials.visitFeeCredited > 0 &&
                        financials.paidAmount === financials.visitFeeCredited
                          ? "VISIT FEE CREDITED"
                          : "AMOUNT PAID"}
                      </span>
                      <span className="tabular-nums">
                        {formatCurrency(financials.paidAmount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4 text-[12px] font-bold text-[#2D74C4]">
                      <span className="uppercase tracking-wide">BALANCE DUE</span>
                      <span className="tabular-nums">
                        {formatCurrency(financials.balanceDue)}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* BOTTOM BODY DIVIDER */}
        <div className="mx-6 sm:mx-9 border-t-[1.5px] border-[#2D74C4]" />

        {/* AUTHORIZED SIGNATURE SECTION */}
        <section className="px-6 sm:px-12 py-7 flex justify-end break-inside-avoid">
          <div className="text-center min-w-[170px]">
            <p className="text-xs text-[#475569] font-medium">{signature.name}</p>
            <div className="my-1.5 flex justify-center">
              <svg
                viewBox="0 0 150 42"
                className="w-36 h-10 text-[#1E293B]"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M12 28 C18 8, 28 6, 26 24 C24 36, 36 12, 46 20 C52 25, 50 32, 58 24 C66 16, 74 26, 86 21 C98 16, 112 22, 134 17"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M18 16 C28 11, 36 11, 40 16"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div className="border-t border-[#CBD5E1] pt-1.5">
              <p className="text-xs font-display font-bold text-[#1E293B]">
                {signature.title}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* DECORATIVE NAVY & CYAN FOOTER */}
      <footer className="relative bg-[#152F66] text-white min-h-[96px] flex items-center justify-between overflow-hidden break-inside-avoid mt-4">
        {/* Bottom-Left Bauhaus Geometric Cluster */}
        <svg
          viewBox="0 0 175 104"
          className="h-[96px] sm:h-[104px] w-auto shrink-0 select-none"
          aria-hidden="true"
        >
          {/* Upper royal blue quarter-arc */}
          <path d="M 0 0 A 52 52 0 0 1 52 52 H 0 Z" fill="#2D74C4" />
          {/* Inner dark navy arc */}
          <path d="M 52 52 A 52 52 0 0 0 104 0 H 78 A 26 26 0 0 1 52 26 Z" fill="#0E224A" />
          {/* Horizontal striped royal/navy/cyan block */}
          <rect x="52" y="52" width="56" height="14" fill="#2D74C4" />
          <rect x="52" y="66" width="56" height="12" fill="#152F66" />
          <rect x="52" y="78" width="56" height="13" fill="#2D74C4" />
          <rect x="52" y="91" width="56" height="13" fill="#5EC2E7" />
          {/* Cyan pill with 2 navy dots */}
          <path d="M 18 104 V 66 A 17 17 0 0 1 52 66 V 104 Z" fill="#5EC2E7" />
          <circle cx="35" cy="74" r="3.5" fill="#152F66" />
          <circle cx="35" cy="90" r="3.5" fill="#152F66" />
          {/* Cyan quarter circle to the right */}
          <path d="M 108 104 V 62 A 42 42 0 0 1 150 104 Z" fill="#5EC2E7" />
        </svg>

        {/* Center Contact Stack */}
        <div className="relative z-10 flex-1 px-4 sm:px-8 py-4 space-y-1 text-xs sm:text-[12.5px]">
          <p className="font-bold tracking-wide text-white">{company.phone}</p>
          <p className="text-white/90 break-all">{company.email}</p>
          <p className="text-white/90 break-all">{company.website}</p>
        </div>

        {/* Bottom-Right Curved Royal-Blue & Cyan Accent */}
        <div className="relative self-stretch w-24 sm:w-32 shrink-0 flex items-center justify-center">
          <div className="absolute inset-0 bg-[#2D74C4] rounded-tl-[88px]" />
          <div className="relative z-10 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#5EC2E7] translate-x-2 translate-y-2" />
        </div>
      </footer>
    </article>
  );
}
