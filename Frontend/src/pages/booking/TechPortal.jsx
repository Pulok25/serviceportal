import { useState, Suspense, lazy } from "react";
import AppShell from "../../components/shell/AppShell";
import { TECHNICIAN_NAV_GROUPS } from "../../config/navGroups";

const TechConsole = lazy(() => import("../tech/TechConsole").then((m) => ({ default: m.default })));

export default function TechPortal() {
  const [activeTab, setActiveTab] = useState("jobs");

  return (
    <AppShell
      navGroups={TECHNICIAN_NAV_GROUPS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      title="Technician Workspace"
      subtitle="Manage your assigned service jobs"
      roleLabel="Technician Workspace"
    >
      <Suspense fallback={<div className="flex h-64 items-center justify-center text-slate-500">Loading Technician workspace…</div>}>
        <TechConsole />
      </Suspense>
    </AppShell>
  );
}