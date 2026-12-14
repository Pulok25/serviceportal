import { useState, Suspense, lazy } from "react";
import AppShell from "../../components/shell/AppShell";
import { MANAGER_NAV_GROUPS, MANAGER_JOB_TABS } from "../../config/navGroups";

const ManagerConsole = lazy(() => import("../manager/ManagerConsole").then((m) => ({ default: m.default })));

export default function ManagerPortal() {
  const [activeTab, setActiveTab] = useState("jobs");
  const [jobTab, setJobTab] = useState("");

  // ManagerConsole uses internal state for workspace and tabs
  // We expose these via context or props - for now pass through window or use a ref
  // The ManagerConsole will need to be updated to receive these as props

  return (
    <AppShell
      navGroups={MANAGER_NAV_GROUPS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      title="Manager Console"
      subtitle="Operational management, service jobs, stock, and customer billing"
      roleLabel="AC Manager / Generator Manager"
    >
      <Suspense fallback={<div className="flex h-64 items-center justify-center text-slate-500">Loading Manager console…</div>}>
        <ManagerConsole
          initialWorkspace={activeTab}
          onWorkspaceChange={setActiveTab}
          initialJobTab={jobTab}
          onJobTabChange={setJobTab}
          jobTabs={MANAGER_JOB_TABS}
        />
      </Suspense>
    </AppShell>
  );
}