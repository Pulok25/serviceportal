import { useState } from "react";
import AdminConsole from "../admin/AdminConsole";

export default function AdminPortal() {
  const [activeTab, setActiveTab] = useState("dashboard");

  return (
    <AdminConsole initialTab={activeTab} onTabChange={setActiveTab} />
  );
}