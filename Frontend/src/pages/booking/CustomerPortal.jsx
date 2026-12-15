import { useEffect, useState, Suspense, lazy } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import AppShell from "../../components/shell/AppShell";
import { CUSTOMER_NAV_GROUPS } from "../../config/navGroups";

const CustomerOverview = lazy(() => import("./CustomerOverview"));
const EquipmentPage = lazy(() => import("./EquipmentPage"));
const BookService = lazy(() => import("./BookService"));
const BookingList = lazy(() => import("./BookingList"));
const BookingDetail = lazy(() => import("./BookingDetail"));
const CustomerBusinessPage = lazy(() => import("./CustomerBusinessPage"));
const CustomerAccount = lazy(() => import("./CustomerAccount"));

function RouteFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand border-t-transparent" />
    </div>
  );
}

export default function CustomerPortal() {
  const [activeTab, setActiveTab] = useState("overview");
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });

    const activeItem = CUSTOMER_NAV_GROUPS.flatMap((group) => group.items).find(
      (item) => item.to === location.pathname || (!item.end && location.pathname.startsWith(`${item.to}/`))
    );
    if (activeItem) setActiveTab(activeItem.id);
  }, [location.pathname]);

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
          <Route index element={<CustomerOverview />} />
          <Route path="equipment" element={<EquipmentPage />} />
          <Route path="book" element={<BookService />} />
          <Route path="requests" element={<BookingList />} />
          <Route path="requests/:id" element={<BookingDetail />} />
          <Route path="business" element={<CustomerBusinessPage />} />
          <Route path="account" element={<CustomerAccount />} />
          <Route path="*" element={<Navigate to=".." replace />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}