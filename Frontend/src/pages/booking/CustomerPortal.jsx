import { useState, Suspense, lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import AppShell from "../../components/shell/AppShell";
import { CUSTOMER_NAV_GROUPS } from "../../config/navGroups";

const CustomerOverview = lazy(() => import("./CustomerOverview"));
const EquipmentPage = lazy(() => import("./EquipmentPage"));
const BookService = lazy(() => import("./BookService"));
const BookingList = lazy(() => import("./BookingList"));
const BookingDetail = lazy(() => import("./BookingDetail"));
const CustomerBusinessPage = lazy(() => import("./CustomerBusinessPage"));

function RouteFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand border-t-transparent" />
    </div>
  );
}

export default function CustomerPortal() {
  const [activeTab, setActiveTab] = useState("overview");

  const navGroups = CUSTOMER_NAV_GROUPS;

  return (
    <AppShell
      navGroups={navGroups}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      title="Customer Portal"
      subtitle="Manage your ACs and generators, track active repairs, and approve quotations"
      roleLabel="Customer Portal"
    >
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/dashboard" element={<CustomerOverview />} />
          <Route path="/dashboard/equipment" element={<EquipmentPage />} />
          <Route path="/dashboard/book" element={<BookService />} />
          <Route path="/dashboard/requests" element={<BookingList />} />
          <Route path="/dashboard/requests/:id" element={<BookingDetail />} />
          <Route path="/dashboard/business" element={<CustomerBusinessPage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}