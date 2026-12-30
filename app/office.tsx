"use client";
import { productPhoto } from "./photography";
import { useEffect, useRef, useState } from "react";
import { allowed, adminKey, firstAdmin, salesPath } from "./access";
import {
  CalendarDays,
  Bell,
  ChevronDown,
  UserRound,
  Activity,
  ChevronRight,
  Search,
  Store,
  PanelLeft,
  UsersRound,
  ScanLine,
  LayoutDashboard,
  ArrowUpRight,
  Wallet,
  ShoppingBag,
  Clock3,
  Boxes,
  X,
  PackageCheck,
  PackageOpen,
  ArrowRight,
  SlidersHorizontal,
} from "lucide-react";
import { Theme } from "./motion";

const groups = [
  ["Overview", "home", "reports"],
  ["Sales", "orders", "returns", "customers", "payments", "support"],
  [
    "Catalogue",
    "products",
    "categories",
    "bulk",
    "gallery",
    "brands",
    "reviews",
  ],
  ["Operations", "inventory", "purchase", "suppliers", "couriers", "finance"],
  [
    "Enterprise",
    "accounts",
    "valuation",
    "procurement",
    "traceability",
    "documents",
    "approvals",
    "automation",
  ],
  ["Business controls", "variants", "taxes", "zones", "reconciliation"],
  ["Storefront", "coupon", "cms", "marketing", "campaigns"],
  [
    "Administration",
    "staff",
    "notifications",
    "activity",
    "settings",
    "backups",
  ],
];
function SearchMenu({ links, shop }: any) {
  const ref = useRef<HTMLDialogElement>(null);
  const [q, search] = useState("");
  const items = links.filter((l: any) =>
    l[1].toLowerCase().includes(q.trim().toLowerCase()),
  );
  if (q.trim() && shop.user.role === "Admin") {
    const matches = (v: string) =>
      v.toLowerCase().includes(q.trim().toLowerCase());
    for (const p of shop.products
      .filter((p: any) => matches([p.name, p.id, p.barcode].join(" ")))
      .slice(0, 5))
      items.push([
        "p" + p.id,
        p.name + " · " + p.id,
        Boxes,
        "/admin/product?id=" + encodeURIComponent(p.id),
      ]);
    for (const o of shop.orders
      .filter((o: any) => matches(o.id + " " + o.customer.name))
      .slice(0, 5))
      items.push([
        "o" + o.id,
        o.id + " · " + o.customer.name,
        ShoppingBag,
        "/admin/orders?invoice=" + encodeURIComponent(o.id),
      ]);
    for (const c of shop.customers
      .filter(
        (c: any) =>
          !["Admin", "Sales"].includes(c.role) &&
          matches(c.name + " " + c.code),
      )
      .slice(0, 5))
      items.push([
        "c" + c.id,
        c.name + " · " + c.code,
        UserRound,
        "/admin/customers?customer=" + encodeURIComponent(c.code),
      ]);
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        ref.current?.showModal();
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  return (
    <>
      <button
        className="officeSearch"
        aria-label="Search workspace"
        onClick={() => ref.current?.showModal()}
      >
        <Search />
        <span>Search workspace</span>
        <kbd>Ctrl K</kbd>
      </button>
      <dialog
        ref={ref}
        className="officeDialog"
        onClose={() => search("")}
        onClick={(e) => {
          if (e.currentTarget === e.target) ref.current?.close();
        }}
      >
        <div>
          <div className="officeRow">
            <Search />
            <input
              type="text"
              autoFocus
              aria-label="Search workspace records"
              placeholder={
                shop.user.role === "Admin"
                  ? "Pages, products, orders or customers"
                  : "Find a page"
              }
              value={q}
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && items.length)
                  location.assign(items[0][3]);
              }}
            />
            <button
              aria-label="Close search"
              onClick={() => ref.current?.close()}
            >
              <X />
            </button>
          </div>
          {items.map(([key, name, I, href]: any) => (
            <a key={key} href={href}>
              <I />
              {name}
              <ChevronRight />
            </a>
          ))}
          {!items.length && <p>No matches found</p>}
        </div>
      </dialog>
    </>
  );
}
export function Office({
  links,
  user,
  page,
  pos,
  Menu,
  Logo,
  SignOut,
  shop,
  children,
}: any) {
  const active = page === "product" ? "products" : page;
  const [folded, fold] = useState<string[]>([]);
  useEffect(() => {
    try {
      fold(
        JSON.parse(localStorage.officeGroups || "[]").filter(
          (n: string) => !groups.find((g) => g[0] === n)?.includes(active),
        ),
      );
    } catch {}
  }, [active]);
  const [collapsed, collapse] = useState(false);
  useEffect(() => collapse(localStorage.getItem("officeMini") === "1"), []);
  useEffect(() => {
    const item = document.querySelector<HTMLElement>(
      '.side nav a[aria-current="page"]',
    );
    const nav = item?.closest("nav");
    if (nav && item && nav.scrollHeight > nav.clientHeight) {
      const bounds = nav.getBoundingClientRect(),
        link = item.getBoundingClientRect();
      if (link.bottom > bounds.bottom || link.top < bounds.top)
        nav.scrollTop += link.top - bounds.top - nav.clientHeight / 2;
    }
  }, [active]);
  const base = pos ? "/pos" : "/admin";
  const pages = links
    .filter(([key]: any) => allowed(user, pos ? key : adminKey(key)))
    .map(([k, n, i]: any) => [k, n, i, base + (k === "home" ? "" : "/" + k)]);
  const section = pos
    ? [["Sales terminal", ...pages.map((l: any) => l[0])]]
    : groups;
  const other = pos ? firstAdmin(user) : salesPath(user);
  const otherName = pos ? "Administration" : "Sales terminal";
  const commands = [
    ...pages,
    ...(other
      ? [["switch", otherName, pos ? LayoutDashboard : ScanLine, other]]
      : []),
    ["store", "Storefront", Store, "/"],
  ];
  const [date, setDate] = useState("");
  useEffect(() => {
    setDate(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Colombo",
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date()),
    );
  }, []);
  const label =
    user.role === "Admin"
      ? "Administrator"
      : user.profile.roleName || "Salesman";
  return (
    <div
      className={
        "portal desk office " + (pos ? "pos " : "") + (collapsed ? "mini" : "")
      }
    >
      <Menu label={pos ? "Sales terminal" : "Administration"} desk>
        <div className="officeBrand">
          <Logo />
        </div>
        <nav aria-label="Workspace">
          {section.map(([name, ...keys]) => {
            const list = keys
              .map((k) => pages.find((l: any) => l[0] === k))
              .filter(Boolean);
            return list.length ? (
              <section key={name}>
                <h4>
                  <button
                    aria-expanded={collapsed || !folded.includes(name)}
                    onClick={() => {
                      const next = folded.includes(name)
                        ? folded.filter((n) => n !== name)
                        : [...folded, name];
                      fold(next);
                      localStorage.officeGroups = JSON.stringify(next);
                    }}
                  >
                    {name}
                    <ChevronDown size={14} />
                  </button>
                </h4>
                {(collapsed || !folded.includes(name)) &&
                  list.map(([key, title, I, href]: any) => (
                    <a
                      key={key}
                      href={href}
                      title={title}
                      aria-label={title}
                      aria-current={key === active ? "page" : undefined}
                    >
                      <I />
                      <span>{title}</span>
                    </a>
                  ))}
              </section>
            ) : null;
          })}
        </nav>
        <div className="officeUser">
          <span>{user.name.slice(0, 1)}</span>
          <div>
            <b>{user.name}</b>
            <small>{label}</small>
          </div>
          <SignOut />
        </div>
      </Menu>
      <div className="officeMain">
        <div className="officeBar">
          <button
            className="officeCollapse"
            title="Toggle sidebar"
            aria-label="Toggle sidebar"
            onClick={() => {
              localStorage.setItem("officeMini", collapsed ? "0" : "1");
              collapse(!collapsed);
            }}
          >
            <PanelLeft />
          </button>
          <SearchMenu links={commands} shop={shop} />
          <span className="officeDate">
            <CalendarDays />
            {date}
          </span>
          {user.role === "Admin" && !pos && (
            <a
              href="/admin/staff"
              title="Staff & roles"
              aria-label="Manage staff and roles"
            >
              <UsersRound />
            </a>
          )}
          <a href="/" aria-label="Storefront" title="Storefront">
            <Store />
          </a>
          <Theme />
          {!pos && <OfficeTools shop={shop} SignOut={SignOut} label={label} />}
          {other && (
            <a className="officeSwitch" href={other}>
              {pos ? <LayoutDashboard /> : <ScanLine />}
              {otherName}
            </a>
          )}
        </div>
        <div className="officeContent">
          <div className="officeHeading">
            <h1>
              {page === "product"
                ? "Product details"
                : pages.find((l: any) => l[0] === page)?.[1]}
            </h1>
            {!pos && page === "home" && allowed(user, "products") && (
              <a className="solid" href="/admin/product">
                Add product <ArrowUpRight />
              </a>
            )}
          </div>
          {!pos && <Submenu {...{ page, user }} />}
          {children}
        </div>
      </div>
    </div>
  );
}
const money = (n: number) =>
  "Rs. " + n.toLocaleString("en-US", { maximumFractionDigits: 2 });
const day = (value: any) =>
  new Date(+new Date(value) + 19800000).toISOString().slice(0, 10);
export function Overview({ orders, low, user, shop }: any) {
  const [days, period] = useState(7),
    [channel, choose] = useState("All"),
    [today, setToday] = useState("");
  useEffect(() => setToday(day(Date.now())), []);
  if (!today) return <div className="skeleton" aria-label="Loading sales" />;
  const dates = Array.from({ length: days }, (_, i) =>
    new Date(Date.parse(today) - (days - 1 - i) * 86400000)
      .toISOString()
      .slice(0, 10),
  );
  const selected = orders.filter(
    (o: any) =>
      day(o.created) >= dates[0] &&
      day(o.created) <= today &&
      (channel === "All" || o.channel === channel),
  );
  const paid = selected.filter((o: any) => o.paid && o.status !== "Cancelled");
  const sum = (rows: any[]) => rows.reduce((n, o) => n + Number(o.total), 0);
  const priorStart = day(Date.parse(dates[0]) - days * 86400000);
  const prior = orders.filter(
    (o: any) =>
      day(o.created) >= priorStart &&
      day(o.created) < dates[0] &&
      (channel === "All" || o.channel === channel),
  );
  const previousPaid = sum(
    prior.filter((o: any) => o.paid && o.status !== "Cancelled"),
  );
  const change = (value: number, prev: number) =>
    prev
      ? (value - prev >= 0 ? "+" : "") +
        Math.round(((value - prev) * 100) / prev) +
        "% vs prior period"
      : value
        ? "New this period"
        : "No activity";
  const active = selected.filter((o: any) => o.status !== "Cancelled");
  const series = dates.map((d) => {
    const placed = active.filter((o: any) => day(o.created) === d);
    return {
      paid: sum(placed.filter((o: any) => o.paid)),
      due: sum(placed.filter((o: any) => !o.paid)),
    };
  });
  const peak = Math.max(...series.map(({ paid, due }) => paid + due), 2);
  const pending = orders.filter((o: any) => o.status === "Payment pending");
  const queue = [
    [
      "Payment slips to review",
      pending.filter((o: any) => o.info.slip).length,
      Clock3,
    ],
    [
      "Awaiting confirmation",
      orders.filter((o: any) => o.status === "Placed").length,
      ShoppingBag,
    ],
    [
      "Picking and packing",
      orders.filter((o: any) => ["Confirmed", "Picking"].includes(o.status))
        .length,
      Boxes,
    ],
    [
      "Ready to dispatch",
      orders.filter((o: any) => o.status === "Packed").length,
      PackageCheck,
    ],
  ] as const;
  const orderPage =
    user.role === "Admin"
      ? "/admin/orders"
      : allowed(user, "orders")
        ? "/pos/orders"
        : null;
  return (
    <div className="board">
      <div className="boardActions">
        <div className="workBar">
          {orderPage && (
            <a href={orderPage}>
              View orders <ArrowUpRight />
            </a>
          )}
          {allowed(user, "coupon") && (
            <a href="/admin/coupon">
              Create coupon <ArrowUpRight />
            </a>
          )}
          {allowed(user, "inventory") && (
            <a href="/admin/inventory">
              Manage stock <ArrowUpRight />
            </a>
          )}
        </div>
        <div className="officeRow boardTools">
          <div className="segments">
            {[1, 7, 30].map((n) => (
              <button
                key={n}
                aria-pressed={n === days}
                onClick={() => period(n)}
              >
                {n === 1 ? "Today" : n + " days"}
              </button>
            ))}
          </div>
          <label>
            <SlidersHorizontal />
            <select
              aria-label="Sales channel"
              value={channel}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="All">All channels</option>
              <option value="Web">Online</option>
              <option>POS</option>
            </select>
          </label>
        </div>
      </div>
      <div className="metrics">
        {(
          [
            [Wallet, "Paid sales", money(sum(paid))],
            [ShoppingBag, "Orders", selected.length],
            [
              Clock3,
              "Awaiting payment",
              selected.filter((o: any) => o.status === "Payment pending")
                .length,
            ],
            [Boxes, "Low stock now", low.length],
          ] as const
        ).map(([I, label, value]) => (
          <div key={label}>
            {((label === "Low stock now" && allowed(user, "inventory")) ||
              (label === "Paid sales" && allowed(user, "salesReport")) ||
              (["Orders", "Awaiting payment"].includes(label) &&
                orderPage)) && (
              <a
                className="metricLink"
                aria-label={"View " + label}
                href={
                  label === "Low stock now"
                    ? "/admin/inventory"
                    : label === "Paid sales"
                      ? "/admin/reports"
                      : orderPage +
                        (label === "Awaiting payment"
                          ? "?status=Payment%20pending"
                          : "")
                }
              />
            )}
            <I />
            <span>{label}</span>
            <strong>{value}</strong>
            <small className="metricDetail">
              {label === "Paid sales"
                ? change(sum(paid), previousPaid)
                : label === "Orders"
                  ? change(selected.length, prior.length)
                  : label === "Low stock now"
                    ? "Below stock threshold"
                    : "Requires payment"}
            </small>
          </div>
        ))}
      </div>
      {user.role === "Admin" && (
        <div className="accountStrip">
          <a href="/admin/customers">
            <UsersRound />
            Total users <b>{shop.customers.length}</b>
          </a>
          <span title="Unique users with unexpired sessions">
            <Activity />
            Signed-in users <b>{shop.onlineUsers}</b>
          </span>
          <a href="/admin/customers?pending=1">
            <Clock3 />
            Pending applications{" "}
            <b>
              {shop.customers.filter((c: any) => c.role === "Pending").length}
            </b>
          </a>
        </div>
      )}
      <div className="boardGrid">
        <section className="panel salesGraph">
          <h3>Order value by day</h3>
          <p className="chartLegend">
            <span>Paid</span>
            <span>Unpaid</span> LKR
          </p>
          <div className="chartFrame">
            {[1, 0.5, 0].map((n) => (
              <div
                className="axisLine"
                style={{ bottom: n * 100 + "%" }}
                key={n}
              >
                <span>
                  {Intl.NumberFormat("en", { notation: "compact" }).format(
                    n * peak,
                  )}
                </span>
              </div>
            ))}
            <div className="barGroup">
              {series.map(({ paid, due }, i) => (
                <div
                  key={dates[i]}
                  className={
                    series.length === 1
                      ? ""
                      : i / series.length < 0.4
                        ? "barStart"
                        : i / series.length >= 0.55
                          ? "barEnd"
                          : ""
                  }
                  tabIndex={0}
                  aria-label={
                    dates[i] +
                    ", paid " +
                    money(paid) +
                    ", unpaid " +
                    money(due)
                  }
                >
                  <i style={{ height: ((paid + due) / peak) * 100 + "%" }}>
                    <em
                      style={{ height: (paid / (paid + due || 1)) * 100 + "%" }}
                    />
                  </i>
                  <span>
                    {dates[i]}
                    <br />
                    Paid {money(paid)}
                    <br />
                    Unpaid {money(due)}
                  </span>
                  {(days < 10 || i % 5 === 0) && (
                    <small>
                      {dates[i].slice(8)}/{dates[i].slice(5, 7)}
                    </small>
                  )}
                </div>
              ))}
            </div>
            {active.length === 0 && (
              <span className="graphEmpty">No orders for this period</span>
            )}
          </div>
          <div className="channelTotals">
            {["Web", "POS"].map((c) => (
              <span key={c}>
                {c === "Web" ? "Online" : "In store"}{" "}
                <b>{money(sum(active.filter((o: any) => o.channel === c)))}</b>
              </span>
            ))}
          </div>
        </section>
        <section className="panel boardQueue">
          <h3>Fulfilment</h3>
          <p>Open orders across all channels</p>
          {queue.map(([name, count, I]) => (
            <div key={name}>
              <I />
              {I === Clock3 && orderPage ? (
                <a href={orderPage + "?review=slips"}>{name}</a>
              ) : (
                name
              )}
              <b>{count}</b>
            </div>
          ))}
          {orderPage && (
            <a href={orderPage}>
              View orders <ArrowRight />
            </a>
          )}
        </section>
      </div>
      <div className="boardGrid">
        <section className="panel latestSales">
          <h3>Recent orders</h3>
          {selected.slice(0, 6).map((o: any) => (
            <div className="latestOrder" key={o.id}>
              <b>
                {user.role === "Admin" ? (
                  <a href={"/invoice/" + o.id}>{o.id}</a>
                ) : (
                  o.id
                )}
              </b>
              <span>{o.channel}</span>
              <mark>{o.status}</mark>
              <strong>{money(+o.total)}</strong>
            </div>
          ))}
          {!selected.length && (
            <div className="boardBlank">
              <PackageOpen />
              No orders for this period
            </div>
          )}
        </section>
        <section className="panel stockWatch">
          <h3>Stock alerts</h3>
          {low.slice(0, 5).map((p: any) => (
            <div key={p.id}>
              <img src={productPhoto(p)} alt="" />
              <span>
                {p.name}
                <small>{p.id}</small>
              </span>
              <b>{p.stock} left</b>
            </div>
          ))}
          {!low.length && <p>All products are above their thresholds.</p>}
          {allowed(user, "inventory") && (
            <a href="/admin/inventory">
              Manage inventory <ArrowRight />
            </a>
          )}
        </section>
      </div>
    </div>
  );
}
function Submenu({ page, user }: any) {
  const groups: Record<string, string[][]> = {
    products: [
      ["Products", "products"],
      ["New product", "product"],
      ["Variant stock", "variants"],
      ["Gallery", "gallery"],
      ["Categories", "categories"],
      ["Brands", "brands"],
      ["Import & export", "bulk"],
    ],
    inventory: [
      ["Inventory", "inventory"],
      ["Purchases", "purchase"],
      ["Suppliers", "suppliers"],
      ["Import stock", "bulk"],
    ],
    orders: [
      ["All orders", "orders"],
      ["New", "orders", "?status=Placed"],
      ["Pending payment", "orders", "?status=Payment%20pending"],
      ["Ready to ship", "orders", "?status=Packed"],
      ["Shipped", "orders", "?status=Shipped"],
      ["Returns", "returns"],
    ],
    customers: [
      ["Customers", "customers"],
      ["Support inbox", "support"],
      ["Accounts", "finance"],
    ],
    payments: [
      ["Transactions", "payments"],
      ["Reconciliation", "reconciliation"],
      ["Tax rates", "taxes"],
      ["Collections", "finance"],
      ["Bank accounts", "settings", "#banks"],
      ["Payment methods", "settings", "#methods"],
    ],
    couriers: [
      ["Courier partners", "couriers"],
      ["Shipping zones", "zones"],
      ["Shipping methods", "settings", "#methods"],
      ["Dispatch", "orders", "?status=Packed"],
    ],
    cms: [
      ["Website CMS", "cms"],
      ["Store campaign", "marketing"],
      ["Email campaigns", "campaigns"],
      ["Promotions", "coupon"],
      ["Reviews", "reviews"],
    ],
    automation: [
      ["Automation", "automation"],
      ["Backups", "backups"],
      ["Email campaigns", "campaigns"],
      ["Reconciliation", "reconciliation"],
    ],
    staff: [
      ["Staff & roles", "staff"],
      ["Activity log", "activity"],
      ["Notifications", "notifications"],
    ],
    reports: [
      ["Sales reports", "reports"],
      ["Transactions", "payments"],
      ["Inventory", "inventory"],
      ["Returns", "returns"],
    ],
  };
  const group =
    (
      {
        backups: "automation",
        product: "products",
        variants: "products",
        zones: "couriers",
        taxes: "payments",
        reconciliation: "payments",
        campaigns: "cms",
        gallery: "products",
        bulk: "products",
        categories: "products",
        brands: "products",
        returns: "orders",
        purchase: "inventory",
        suppliers: "inventory",
        finance: "payments",
        marketing: "cms",
        coupon: "cms",
        reviews: "cms",
        support: "customers",
        activity: "staff",
        notifications: "staff",
      } as Record<string, string>
    )[page] || page;
  const list = groups[group]?.filter(([, key]) => allowed(user, adminKey(key)));
  if (!list || list.length < 2) return null;
  return (
    <div className="officeSub">
      {list.map(([name, key, params]) => (
        <a
          key={name}
          aria-current={key === page && !params ? "page" : undefined}
          href={"/admin/" + key + (params || "")}
        >
          {name}
        </a>
      ))}
    </div>
  );
}

function OfficeTools({ shop, SignOut, label }: any) {
  const { user, orders, customers } = shop;
  const [menu, open] = useState(""),
    ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (event: Event) => {
      if (!ref.current?.contains(event.target as Node)) open("");
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        ref.current
          ?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')
          ?.focus();
        open("");
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("focusin", close);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("focusin", close);
      document.removeEventListener("keydown", key);
    };
  }, []);
  const notices =
    user.role === "Admin"
      ? [
          [
            orders.filter((o: any) => o.status === "Placed").length,
            "New orders",
            "/admin/orders?status=Placed",
          ],
          [
            orders.filter(
              (o: any) => o.status === "Payment pending" && o.info.slip,
            ).length,
            "Slips to verify",
            "/admin/orders?review=slips",
          ],
          [
            orders.filter((o: any) => o.status === "Packed").length,
            "Ready for dispatch",
            "/admin/orders?status=Packed",
          ],
          [
            customers.filter((c: any) => c.role === "Pending").length,
            "Trade applications",
            "/admin/customers?pending=1",
          ],
        ].filter(([count]) => count)
      : [];
  return (
    <div className="officeTools" ref={ref}>
      {allowed(user, "notifications") && (
        <button
          aria-label="Notification center"
          aria-expanded={menu === "alerts"}
          onClick={() => open(menu === "alerts" ? "" : "alerts")}
        >
          <Bell />
          {notices.length > 0 && <i />}
        </button>
      )}
      <button
        aria-label="Account menu"
        className="adminAvatar"
        aria-expanded={menu === "profile"}
        onClick={() => open(menu === "profile" ? "" : "profile")}
      >
        {user.name.slice(0, 1)}
      </button>
      {menu && (
        <div className="officeFlyout">
          {menu === "profile" ? (
            <>
              <b>{user.name}</b>
              <small>
                {label} · {user.email}
              </small>
              {allowed(user, "settings") && (
                <a href="/admin/settings">
                  <SlidersHorizontal />
                  Settings
                </a>
              )}
              {user.role === "Admin" && (
                <a href="/admin/staff">
                  <UsersRound />
                  Staff & roles
                </a>
              )}
              <SignOut />
            </>
          ) : (
            <>
              <b>Notifications</b>
              {notices.map(([count, title, url]) => (
                <a key={title} href={String(url)}>
                  {title}
                  <strong>{count}</strong>
                </a>
              ))}
              {!notices.length && <p>No pending alerts</p>}
              <a href="/admin/notifications">
                View notifications <ArrowRight />
              </a>
            </>
          )}
        </div>
      )}
    </div>
  );
}
