import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  Wrench,
  ClipboardList,
  Users,
  Tags,
  ShoppingCart,
  UserCog,
  History,
  Settings,
  Bell,
  ChevronDown,
  LogOut,
  ExternalLink,
  Menu,
  X,
  Plus,
  Sparkles,
  ArrowRight,
  AlertCircle,
  Image as ImageIcon,
  Search,
  DollarSign,
  TrendingUp,
  Activity,
} from "lucide-react";
import AppShell from "../../components/shell/AppShell";
import AdminConsole from "../admin/AdminConsole";
import { SUPER_ADMIN_NAV_GROUPS } from "../../config/navGroups";

export default function AdminPortal() {
  const [activeTab, setActiveTab] = useState("dashboard");

  // Sync AdminConsole internal tab state with AppShell
  // We use a ref or pass callbacks to AdminConsole to keep it in sync

  const handleSelectTab = (key) => {
    setActiveTab(key);
  };

  // Map navGroups items to AppShell's expected format (with icons as components)
  const navGroups = SUPER_ADMIN_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.map((item) => {
      const iconMap = {
        LayoutDashboard,
        Package,
        Wrench,
        ClipboardList,
        Users,
        Tags,
        ShoppingCart,
        UserCog,
        History,
        Settings,
        Bell,
        ChevronDown,
        LogOut,
        ExternalLink,
        Menu,
        X,
        Plus,
        Sparkles,
        ArrowRight,
        AlertCircle,
        ImageIcon,
        Search,
        DollarSign,
        TrendingUp,
        Activity,
      };
      return {
        ...item,
        icon: iconMap[item.icon] || LayoutDashboard,
        key: item.id,
      };
    }),
  }));

  return (
    <AppShell
      navGroups={navGroups}
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      title="Super Admin"
      subtitle="Complete system administration workspace"
      roleLabel="Super Admin"
      headerActions={null}
    >
      <AdminConsole initialTab={activeTab} onTabChange={setActiveTab} />
    </AppShell>
  );
}