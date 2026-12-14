export const CUSTOMER_NAV_GROUPS = [
  {
    label: "Dashboard",
    items: [
      { id: "overview", label: "Overview", icon: "Home" },
      { id: "equipment", label: "My Equipment", icon: "Cpu" },
      { id: "book", label: "Book Service", icon: "PlusCircle" },
      { id: "requests", label: "My Bookings", icon: "ClipboardList" },
      { id: "quotes", label: "Quotes / Invoices / AMC", icon: "FileText" },
    ],
  },
];

export const TECHNICIAN_NAV_GROUPS = [
  {
    label: "Jobs",
    items: [
      { id: "jobs", label: "All Jobs", icon: "Wrench" },
    ],
  },
];

export const MANAGER_NAV_GROUPS = [
  {
    label: "Workspaces",
    items: [
      { id: "jobs", label: "Service Jobs", icon: "Wrench" },
      { id: "inventory", label: "Products & Stock", icon: "Package" },
      { id: "procurement", label: "Parts Requests", icon: "ShoppingCart" },
      { id: "operations", label: "Customers / Quotes / AMC / Reports", icon: "Users" },
    ],
  },
];

export const OWNER_NAV_GROUPS = [
  {
    label: "Executive Dashboard",
    items: [
      { id: "financial", label: "Financial Summary", icon: "DollarSign" },
      { id: "operational", label: "Operational KPIs", icon: "BarChart2" },
      { id: "jobs", label: "Service Jobs", icon: "Wrench" },
      { id: "invoices", label: "Invoices", icon: "FileText" },
    ],
  },
];

export const SUPER_ADMIN_NAV_GROUPS = [
  {
    label: "Main",
    items: [
      { id: "dashboard", label: "Dashboard", icon: "LayoutDashboard" },
      { id: "products", label: "Products", icon: "Package" },
      { id: "services", label: "Services", icon: "Wrench" },
      { id: "orders", label: "Orders", icon: "ClipboardList" },
      { id: "customers", label: "Customers", icon: "Users" },
      { id: "categories", label: "Categories", icon: "Tags" },
    ],
  },
  {
    label: "Operations",
    items: [
      { id: "procurement", label: "Procurement", icon: "ShoppingCart" },
      { id: "staff", label: "Staff", icon: "UserCog" },
    ],
  },
  {
    label: "System",
    items: [
      { id: "audit", label: "Audit Log", icon: "History" },
      { id: "settings", label: "Settings", icon: "Settings" },
    ],
  },
];

// Sub-tabs for Manager's Service Jobs workspace
export const MANAGER_JOB_TABS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "assigned", label: "Assigned" },
  { id: "in_progress", label: "In Progress" },
  { id: "on_hold", label: "On Hold" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

// Sub-tabs for Technician job detail view (handled internally in TechConsole)
export const TECHNICIAN_JOB_TABS = [
  { id: "details", label: "Details" },
  { id: "diagnosis", label: "Diagnosis" },
  { id: "parts", label: "Parts" },
  { id: "completion", label: "Completion" },
];