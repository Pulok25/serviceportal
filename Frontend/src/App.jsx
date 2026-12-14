import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import Layout from "./components/Layout";
import DashboardLayout from "./components/DashboardLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";

const Services = lazy(() => import("./pages/Services"));
const Products = lazy(() => import("./pages/Products"));
const Emergency = lazy(() => import("./pages/Emergency"));
const About = lazy(() => import("./pages/About"));
const Legal = lazy(() => import("./pages/Legal"));
const SetupSuperAdmin = lazy(() => import("./pages/SetupSuperAdmin"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const ManagerConsole = lazy(() => import("./pages/manager/ManagerConsole"));
const TechConsole = lazy(() => import("./pages/tech/TechConsole"));
const OwnerConsole = lazy(() => import("./pages/owner/OwnerConsole"));
const AdminConsole = lazy(() => import("./pages/admin/AdminConsole"));
const CustomerOverview = lazy(() => import("./pages/booking/CustomerOverview"));
const EquipmentPage = lazy(() => import("./pages/booking/EquipmentPage"));
const BookService = lazy(() => import("./pages/booking/BookService"));
const BookingList = lazy(() => import("./pages/booking/BookingList"));
const BookingDetail = lazy(() => import("./pages/booking/BookingDetail"));
const CustomerBusinessPage = lazy(() => import("./pages/booking/CustomerBusinessPage"));

function RouteFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand border-t-transparent" />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Public & Auth routes wrapped in Public Layout */}
              <Route element={<Layout />}>
                <Route path="/" element={<Home />} />
                <Route path="/services" element={<Services />} />
                <Route path="/products" element={<Products />} />
                <Route path="/emergency" element={<Emergency />} />
                <Route path="/about" element={<About />} />
                <Route path="/legal/agreement" element={<Legal mode="agreement" />} />
                <Route path="/legal/privacy" element={<Legal mode="privacy" />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/setup" element={<SetupSuperAdmin />} />
              </Route>

              {/* Customer Portal */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute allowedRoles={["customer"]}>
                    <DashboardLayout>
                      <CustomerOverview />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard/equipment"
                element={
                  <ProtectedRoute allowedRoles={["customer"]}>
                    <DashboardLayout>
                      <EquipmentPage />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard/book"
                element={
                  <ProtectedRoute allowedRoles={["customer"]}>
                    <DashboardLayout>
                      <BookService />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard/requests"
                element={
                  <ProtectedRoute allowedRoles={["customer"]}>
                    <DashboardLayout>
                      <BookingList />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard/requests/:id"
                element={
                  <ProtectedRoute allowedRoles={["customer"]}>
                    <DashboardLayout>
                      <BookingDetail />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard/business"
                element={
                  <ProtectedRoute allowedRoles={["customer"]}>
                    <DashboardLayout>
                      <CustomerBusinessPage />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              />

              {/* Technician, Manager, and Super Admin portals */}
              <Route
                path="/tech/*"
                element={
                  <ProtectedRoute allowedRoles={["technician"]}>
                    <TechConsole />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/manager/*"
                element={
                  <ProtectedRoute allowedRoles={["ac_manager", "generator_manager"]}>
                    <ManagerConsole />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/owner/*"
                element={
                  <ProtectedRoute allowedRoles={["owner"]}>
                    <OwnerConsole />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/*"
                element={
                  <ProtectedRoute allowedRoles={["super_admin"]}>
                    <AdminConsole />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
