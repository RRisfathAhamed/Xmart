export const salesGrants = {
  home: "Create POS bills",
  new: "Create retail customers",
  orders: "Manage website orders",
  slips: "Upload payment slips",
  tracking: "Assign tracking and print labels",
  cancel: "Cancel orders",
  reports: "View own sales reports",
  drawer: "Operate cash drawer",
  collections: "Record customer payments",
};
export const adminGrants = {
  dashboard: "Sales overview",
  accounts: "Financial statements and manual journals",
  valuation: "Inventory costs and valuation",
  procurement: "Purchase requests, invoices and credits",
  traceability: "Serial and batch register",
  documents: "Quotations and delivery notes",
  approvals: "Approve purchase, refund, discount and stock requests",

  taxes: "Manage tax rates",
  zones: "Manage shipping zones",
  reconciliation: "Reconcile payments",
  campaigns: "Manage newsletter campaigns",
  categories: "Categories & subcategories",
  reviews: "Moderate reviews",
  cms: "Publish website content",
  marketing: "Campaigns & newsletter list",
  notifications: "System alerts & dispatch template",
  payments: "Payment transactions",
  products: "Products & pricing",
  brands: "Manage brands",
  gallery: "Image gallery",
  bulk: "Import products & stock",
  inventory: "Inventory, transfers & ledger",
  purchase: "Receive purchases",
  suppliers: "Supplier accounts",
  couriers: "Courier services",
  returns: "Inspect returns & refunds",
  customers: "Customer approvals & credit",
  support: "Support inbox",
  finance: "Finance & collections",
  coupon: "Promotions",
  salesReport: "All sales reports",
  activity: "Audit log",
  settings: "Store, payment & pricing settings",
};
export const grants = { ...salesGrants, ...adminGrants };
export const defaultSales = Object.keys(salesGrants).filter(
  (k) => k !== "collections",
);
export function allowed(user: any, key: string): boolean {
  if (!user || user.profile?.disabled) return false;
  if (user.role === "Admin") return true;
  if (user.role !== "Sales" || !Object.hasOwn(grants, key)) return false;
  const permissions = user.profile?.permissions ?? defaultSales;
  return Array.isArray(permissions) && permissions.includes(key);
}
export function adminKey(page: string) {
  if (page === "home") return "dashboard";
  if (page === "variants") return "products";
  if (page === "product") return "products";
  if (page === "reports") return "salesReport";
  return Object.hasOwn(adminGrants, page) &&
    page !== "dashboard" &&
    page !== "salesReport"
    ? page
    : "adminOnly";
}
export function firstAdmin(user: any) {
  const k = Object.keys(adminGrants).find((k) => allowed(user, k));
  return k === "dashboard"
    ? "/admin"
    : k
      ? "/admin/" + (k === "salesReport" ? "reports" : k)
      : undefined;
}
export function firstDesk(user: any) {
  return ["home", "orders", "reports", "new", "drawer", "collections"].find(
    (k) => allowed(user, k),
  );
}
export function salesPath(user: any) {
  const key = firstDesk(user);
  return key === "home" ? "/pos" : key ? "/pos/" + key : undefined;
}
export function checkGrants(keys: string[]) {
  const user = { role: "Sales", profile: { permissions: keys } };
  if (!firstDesk(user) && !firstAdmin(user))
    throw Error("Choose at least one workspace");
  if (
    keys.some((k) => ["tracking", "cancel", "slips"].includes(k)) &&
    !keys.includes("orders")
  )
    throw Error(
      "Enable website orders to use slips, tracking or cancellations",
    );
}
export function warrantyInfo(line: any, delivered: Date, now = Date.now()) {
  const start = +delivered,
    base = start + line.warranty * 86400000,
    expiry = new Date(base);
  if (line.extraMonths) {
    const day = expiry.getUTCDate();
    expiry.setUTCDate(1);
    expiry.setUTCMonth(expiry.getUTCMonth() + Math.min(3, line.extraMonths));
    const last = new Date(
      Date.UTC(expiry.getUTCFullYear(), expiry.getUTCMonth() + 1, 0),
    );
    expiry.setUTCDate(Math.min(day, last.getUTCDate()));
  }
  const end = line.extraMonths
    ? +expiry
    : base + Number(line.extraDays || 0) * 86400000;
  return {
    base,
    end,
    active: now <= end,
    extended: now > base && now <= end,
    rate: now > base ? Number(line.deduction || 0) : 0,
  };
}
