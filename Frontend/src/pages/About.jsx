import { SectionHeader } from "../components/ui";

export default function About() {
  return (
    <div className="container-page section-y">
      <SectionHeader
        as="h1"
        title="About GenacFix"
        description="GenacFix is an AC and generator repair and maintenance service for Dhaka. This website is a demonstration."
      />

      <div className="grid md:grid-cols-2 gap-x-12 gap-y-6 border-t border-surface-border pt-8 text-base text-ink-secondary leading-relaxed">
        <div className="space-y-4">
          <p>
            The service covers installation, routine servicing, inspection and repair of air
            conditioners and generators in homes, offices and commercial facilities.
          </p>
          <p>
            A customer registers the equipment, then books a scheduled or emergency visit. A
            technician inspects the unit on site and submits a written diagnosis report.
          </p>
        </div>
        <div className="space-y-4">
          <p>
            AC jobs and generator jobs are handled separately, each by its own manager and
            technicians. The manager prepares the quotation, and the customer accepts or declines it
            in the portal.
          </p>
          <p>
            Installed parts are recorded by serial or batch number. Reports, quotations, invoices and
            warranty dates are kept in the customer&apos;s portal for each unit.
          </p>
        </div>
      </div>
    </div>
  );
}
