import { useState, Suspense, lazy } from "react";
import AppShell from "../../components/shell/AppShell";
import { OWNER_NAV_GROUPS } from "../../config/navGroups";

const OwnerConsole = lazy(() => import("../owner/OwnerConsole").then((m) => ({ default: m.default })));

export default function OwnerPortal() {
  const [activeTab, setActiveTab] = useState("financial");

  return (
    <AppShell
      navGroups={OWNER_NAV_GROUPS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      title="Owner Executive Overview"
      subtitle="Business-wide financial & operational visibility across AC and Generator services"
      roleLabel="Owner"
    >
      <Suspense fallback={<div className="flex h-64 items-center justify-center text-slate-500">Loading Owner console…</div>}>
        <OwnerConsole initialTab={activeTab} onTabChange={setActiveTab} />
      </Suspense>
    </AppShell>
  );
}