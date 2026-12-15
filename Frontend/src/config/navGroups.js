export const CUSTOMER_NAV_GROUPS = [
  {
    label: "Dashboard",
    items: [
      { id: "overview", to: "/dashboard", end: true, label: "Overview", icon: "Home" },
      { id: "equipment", to: "/dashboard/equipment", label: "My Equipment", icon: "Cpu" },
      { id: "book", to: "/dashboard/book", label: "Book Service", icon: "PlusCircle" },
      { id: "requests", to: "/dashboard/requests", label: "My Bookings", icon: "ClipboardList" },
      { id: "quotes", to: "/dashboard/business", label: "Quotes / Invoices / AMC", icon: "FileText" },
      { id: "account", to: "/dashboard/account", label: "Account / Support", icon: "Settings" },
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
  { id: "Pending", label: "Pending" },
  { id: "Assigned", label: "Assigned" },
  { id: "In Progress", label: "In Progress" },
  { id: "Waiting for Parts", label: "On Hold" },
  { id: "Completed", label: "Completed" },
  { id: "Cancelled", label: "Cancelled" },
];

// Sub-tabs for Technician job detail view (handled internally in TechConsole)
export const TECHNICIAN_JOB_TABS = [
  { id: "details", label: "Details" },
  { id: "diagnosis", label: "Diagnosis" },
  { id: "parts", label: "Parts" },
  { id: "completion", label: "Completion" },
];