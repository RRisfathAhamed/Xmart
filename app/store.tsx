"use client";
import {
  blankAddress,
  fullAddress,
  deliveryAddresses,
  validateBook,
  type DeliveryAddress,
} from "./address-book";
import { frameStyle } from "./category-frame";
import { categoryPhoto, productPhoto } from "./photography";
import { artworkAspect, bannerSettings, type Carousel } from "./banners";
import { Tools, Summary, Reports, CatalogTable } from "./workspace";
import {
  LayoutGrid,
  List,
  ChevronLeft,
  ChevronRight as NextSlide,
  Pause,
  Play,
  FolderTree,
  Globe,
  Megaphone,
  BellRing,
} from "lucide-react";
import dynamic from "next/dynamic";
const ProductEditor = dynamic(() => import("./product-editor"));
const MediaLibrary = dynamic(() => import("./media-library/library"));
import { A5Invoice } from "./a5";
import { allowed, firstAdmin, salesGrants, adminGrants } from "./access";
import { DownloadPDF, DispatchBatch } from "./documents";
import { Office, Overview } from "./office";
import { fly, Parcel, Theme, useWheelMotion } from "./motion";
import { Receipt, ReviewQueue } from "./transfer";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef, createContext, useContext } from "react";
import {
  Search,
  UserRound,
  ShoppingCart,
  Heart,
  ChevronDown,
  ArrowRight,
  ShieldCheck,
  Truck,
  Store as Shop,
  Headset,
  Package,
  Mail,
  BadgeCheck,
  Menu,
  X,
  House,
  Share2,
  Camera,
  Smartphone,
  Battery,
  Cpu,
  Minus,
  Plus,
  Zap,
  RefreshCw,
  Trash2,
  Check,
  MapPin,
  Settings,
  ClipboardList,
  LogOut,
  Tag,
  Coins,
  Pencil,
  Star,
  Eye,
  Lock,
  Boxes,
  ChartColumn,
  Users,
  Printer,
  ImageIcon,
  ArrowLeft,
  ReceiptText,
  CalendarDays,
  ChevronRight,
} from "lucide-react";
import { Finder, Discussion } from "./market-tools";
import { action } from "./action";
import {
  Bell,
  Scale,
  SlidersHorizontal,
  Maximize2,
  Upload,
  RotateCcw,
  MessageCircle,
  ArrowUpRight,
  CreditCard,
  Clock3,
} from "lucide-react";
const colour = (p: any) =>
  [p.details, p.name]
    .join(" ")
    .match(
      /Desert Titanium|White Titanium|Black|White|Pink|Blue|Gold|Silver|Green|Purple|Grey/i,
    )?.[0] || "";
const storage = (p: any) =>
  (p.details + " " + p.name).match(/\d+\s?(GB|TB)/i)?.[0] || "";
const family = (p: any) =>
  p.name.replace(
    /\s+(Black|White|Pink|Blue|Gold|Silver|Green|Purple|Grey|\d+GB)$/i,
    "",
  );
const Context = createContext<any>({});
const useShop = () => useContext(Context);
const cats = [
  "Mobile Phones",
  "Phone Cases",
  "Tempered Glasses",
  "Phone Displays",
  "Chargers & Cables",
  "Power Banks",
  "Headphones",
  "Wearables",
  "Phone Stands",
  "Batteries",
];
const brands = [
  "Apple",
  "Samsung",
  "Baseus",
  "Anker",
  "Remax",
  "JBL",
  "Crown LCD",
  "UGREEN",
];
import { districts, districtRate } from "./commerce";
const Enterprise = dynamic(() => import("./enterprise"));
const CommerceUI = dynamic(() => import("./commerce-ui"));
const money = (v: any) =>
  "Rs. " +
  Number(v).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const date = (v: string) =>
  new Date(v).toLocaleDateString("en-GB", { timeZone: "Asia/Colombo" });
const enc = encodeURIComponent;
const url = (p: any) => "/product/" + p.id;
const go = (link: string) => location.assign(link);
function Logo() {
  const { config } = useShop();
  return (
    <a href="/" className="logo">
      {config.name === "Xmart" ? <Brand /> : config.name}
    </a>
  );
}
function match(p: any, q: string) {
  const value = [
    p.id,
    p.name,
    p.brand,
    p.details,
    p.category,
    p.barcode,
    p.category === cats[2]
      ? "screen protectors"
      : p.category === cats[7]
        ? "smartwatches"
        : p.category === cats[6]
          ? "audio headphones"
          : "",
  ]
    .join(" ")
    .toLowerCase();
  return q
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((w) =>
      ["lcd", "oled", "display", "screen"].includes(w)
        ? /lcd|oled|display|screen/.test(value)
        : value.includes(w) ||
          (w.length > 3 &&
            value
              .split(" ")
              .some(
                (v) =>
                  v.length === w.length &&
                  [...v].filter((a, i) => a !== w[i]).length === 1,
              )),
    );
}
export default function Store({ data }: any) {
  useScenes(data.path);
  useWheelMotion(data.path);
  const { path, user, config, large } = data;
  const [extras, setExtras] = useState<any[]>([]);
  const products = [...data.products, ...extras];
  function remember(items: any[]) {
    if (!large) return;
    setExtras((prev) =>
      Array.from(
        new Map([...prev, ...items].map((x) => [x.id, x])).values(),
      ).filter((x) => !data.products.some((p: any) => p.id === x.id)),
    );
  }
  const [toast, setToast] = useState(""),
    [cart, setCart] = useState<any>({}),
    [wish, setWish] = useState<string[]>([]),
    [ready, setReady] = useState(false);
  const router = useRouter();
  useEffect(() => {
    if (
      ![
        "/",
        "/shop",
        "/deals",
        "/search",
        "/admin",
        "/admin/orders",
        "/pos/orders",
        "/account/orders",
        "/pos",
      ].includes(path) &&
      !user &&
      !path.startsWith("/product/")
    )
      return;
    // One stream per origin, including browsers that report background tabs as visible.
    const bus =
      typeof BroadcastChannel !== "undefined" && navigator.locks
        ? new BroadcastChannel("xmart-revision")
        : null;
    let release: (() => void) | undefined;
    let stream: EventSource | undefined;
    let request: AbortController | undefined;
    const stop = () => {
      request?.abort();
      stream?.close();
      release?.();
      release = undefined;
    };
    const sync = (returning = false) => {
      stop();
      if (document.visibilityState !== "visible") return;
      if (returning) router.refresh();
      const controller = new AbortController();
      request = controller;
      const listen = () => {
        if (controller.signal.aborted) return;
        stream = new EventSource("/live");
        stream.onmessage = () => {
          bus?.postMessage("refresh");
          router.refresh();
        };
      };
      if (bus) {
        void navigator.locks
          .request("xmart-live", { signal: controller.signal }, async () => {
            if (controller.signal.aborted) return;
            listen();
            await new Promise<void>((resolve) => {
              release = resolve;
            });
          })
          .catch(() => {
            if (!controller.signal.aborted) listen();
          });
      } else listen();
    };
    if (bus)
      bus.onmessage = () => {
        if (document.visibilityState === "visible") router.refresh();
      };
    const visibility = () => sync(true);
    sync();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      stop();
      bus?.close();
    };
  }, [router, path]);
  const timer = useRef<any>(null);
  const pos = path.startsWith("/pos"),
    key = pos ? "pos-cart-" + user?.id : "cart-" + (user?.id || "guest");
  useEffect(() => {
    const coverage = JSON.parse(localStorage.getItem(key + "-cover") || "{}");
    const saved = JSON.parse(localStorage.getItem(key) || "{}");
    if (user && !pos && !path.startsWith("/admin")) {
      const guest = JSON.parse(localStorage.getItem("cart-guest") || "{}");
      for (const id in guest) saved[id] = (saved[id] || 0) + guest[id];
      Object.assign(
        coverage,
        JSON.parse(localStorage.getItem("cart-guest-cover") || "{}"),
      );
      localStorage.removeItem("cart-guest-cover");
      localStorage.removeItem("cart-guest");
    }
    localStorage.setItem(key, JSON.stringify(saved));
    storeCoverage(coverage);
    setCart(saved);
    setWish([
      ...new Set<string>([
        ...(user?.profile.wishlist || []),
        ...JSON.parse(localStorage.getItem("wish") || "[]"),
      ]),
    ]);
    if (!large) setReady(true);
    else {
      const ids = Array.from(
        new Set<string>([
          ...Object.keys(saved),
          ...(user?.profile.wishlist || []),
          ...["viewed", "compare", "wish"].flatMap((k) =>
            JSON.parse(localStorage.getItem(k) || "[]"),
          ),
        ]),
      ).filter((id) => !products.some((p) => p.id === id));
      if (!ids.length) setReady(true);
      else
        fetch("/catalog?" + new URLSearchParams(ids.map((id) => ["id", id])))
          .then((r) => r.json())
          .then((d) => remember(d.items))
          .catch(() =>
            say("Unable to load your saved products. Please reload."),
          )
          .finally(() => setReady(true));
    }
  }, []);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            if (entry.boundingClientRect.top > window.innerHeight - 64)
              entry.target.classList.add("appear");
            observer.unobserve(entry.target);
          }
        }),
      { rootMargin: "0px 0px 48px 0px" },
    );
    document
      .querySelectorAll(".cards article,.promos,.kit,.brands")
      .forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [path]);
  useEffect(() => {
    const sync = () => setCart(JSON.parse(localStorage.getItem(key) || "{}"));
    const update = (e: StorageEvent) => {
      if (e.key === key) sync();
      if (e.key === key + "-cover")
        setExtensions(JSON.parse(e.newValue || "{}"));
    };
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) {
        sync();
        setExtensions(JSON.parse(localStorage.getItem(key + "-cover") || "{}"));
      }
    };
    window.addEventListener("storage", update);
    window.addEventListener("pageshow", restore);
    const flash = sessionStorage.getItem("flash");
    if (flash) {
      sessionStorage.removeItem("flash");
      say(flash);
    }
    return () => {
      window.removeEventListener("storage", update);
      window.removeEventListener("pageshow", restore);
    };
  }, [key]);
  function say(t: string) {
    setToast(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 3000);
  }
  const [extensions, setExtensions] = useState<Record<string, boolean>>({});
  function storeCoverage(next: Record<string, boolean>) {
    setExtensions(next);
    localStorage.setItem(key + "-cover", JSON.stringify(next));
  }
  function cover(id: string, yes: boolean) {
    storeCoverage({
      ...JSON.parse(localStorage.getItem(key + "-cover") || "{}"),
      [id]: yes,
    });
  }
  const byCode = new Map<string, any>(products.map((p) => [p.id, p]));
  function room(p: any, basket = cart) {
    if (!p || p.active === false) return 0;
    const used = p.group
      ? Object.keys(basket).reduce(
          (sum, id) =>
            sum + (byCode.get(id)?.group === p.group ? basket[id] : 0),
          0,
        )
      : basket[p.id] || 0;
    return Math.max(0, (p.stock ?? 0) - used);
  }
  function change(items: any, buy = false, insured?: boolean) {
    const options = JSON.parse(localStorage.getItem(key + "-cover") || "{}");
    const c = JSON.parse(localStorage.getItem(key) || "{}");
    for (const id in items) {
      const product = byCode.get(id);
      if (
        items[id] > 0 &&
        (!Number.isSafeInteger(items[id]) || items[id] > room(product, c))
      ) {
        say(
          (product?.name || id) + " · " + room(product, c) + " more available",
        );
        return false;
      }
      c[id] = (c[id] || 0) + items[id];
      if (insured !== undefined) options[id] = insured;
      if (c[id] <= 0) {
        delete c[id];
        delete options[id];
      }
    }
    storeCoverage(options);
    setCart(c);
    localStorage.setItem(key, JSON.stringify(c));
    if (user && !pos && !["Sales", "Admin"].includes(user.role))
      void action("cartActivity", { items: Object.keys(c).length }).catch(
        () => {},
      );
    if (buy) go("/checkout");
    else if (
      !pos &&
      path != "/cart" &&
      Object.values<number>(items).some((n) => n > 0)
    ) {
      if (!bag) {
        fly(items, products);
      }
    }
    return true;
  }
  function save(id: string) {
    const list = wish.includes(id)
      ? wish.filter((i) => i !== id)
      : [...wish, id];
    setWish(list);
    if (user) {
      localStorage.removeItem("wish");
      action("profile", { wishlist: list });
    } else localStorage.setItem("wish", JSON.stringify(list));
    say(list.includes(id) ? "Saved to wishlist" : "Removed from wishlist");
  }
  const [compare, setCompare] = useState<string[]>([]);
  useEffect(
    () =>
      setCompare(
        JSON.parse(localStorage.getItem("compare") || "[]").filter(
          (id: string) => large || products.some((p: any) => p.id === id),
        ),
      ),
    [],
  );
  function compareItem(id: string) {
    if (compare.length >= 3 && !compare.includes(id))
      return say("Choose up to three products");
    const list = compare.includes(id)
      ? compare.filter((x) => x !== id)
      : [...compare, id];
    setCompare(list);
    localStorage.setItem("compare", JSON.stringify(list));
  }
  const count = Object.keys(cart).filter((id) => cart[id] > 0).length;
  const [bag, openBag] = useState(false);
  const feed = useFeed({ ...data, products, wish, ready }, say);
  const admin = path.startsWith("/admin"),
    desk = admin || pos;
  return (
    <Context.Provider
      value={{
        ...data,
        products,
        remember,
        room,
        cart,
        count,
        openBag,
        feed,
        wish,
        ready,
        change,
        save,
        say,
        keyName: key,
        extensions,
        cover,
        compare,
        compareItem,
        pos,
      }}
    >
      <div
        style={
          {
            "--orange":
              config.accent?.toLowerCase() === "#ff5200"
                ? "#F45A0A"
                : config.accent,
          } as any
        }
      >
        {!desk && (
          <>
            <a href="#main" className="skip">
              Skip to content
            </a>
            {path === "/" && (
              <div className="marketNotice">
                <Truck size={16} /> Islandwide delivery <span>·</span> Pickup in
                Colombo{" "}
                <a href="/stores">
                  Store locations <NextSlide size={13} />
                </a>
              </div>
            )}
            <Header />
            {bag && <MiniCart />}
          </>
        )}
        <main
          id="main"
          data-route={path}
          className={desk ? "operations" : "retail market"}
        >
          {desk ? (
            (admin && firstAdmin(user)) ||
            (pos && ["Admin", "Sales"].includes(user?.role)) ? (
              <Desk />
            ) : (
              <Login area={pos ? "pos" : "admin"} />
            )
          ) : path === "/unsubscribe" ? (
            <section className="panel stack">
              {data.query.done ? (
                <h2>You’ve unsubscribed from marketing emails.</h2>
              ) : (
                <Form
                  kind="unsubscribe"
                  extra={{ token: data.query.token }}
                  submit="Unsubscribe"
                  done={() => go("/unsubscribe?done=1")}
                >
                  <h2 className="wide">Stop marketing emails from XMART?</h2>
                </Form>
              )}
            </section>
          ) : path === "/notifications" ? (
            <div className="wrap">
              <Feed />
            </div>
          ) : path === "/compare" ? (
            <Comparison />
          ) : path === "/blog" ? (
            <div className="wrap info">
              <h1>Blog</h1>
              {data.content
                .filter((x: any) => x.key?.startsWith("blog-"))
                .map((x: any) => (
                  <article key={x.key}>
                    <h2>{x.title}</h2>
                    {x.image && (
                      <img style={{ maxWidth: "100%" }} src={x.image} alt="" />
                    )}
                    <p style={{ whiteSpace: "pre-wrap" }}>{x.copy}</p>
                  </article>
                ))}
            </div>
          ) : pages[path] ? (
            <Information />
          ) : path === "/forgot-password" ? (
            <Recovery />
          ) : path === "/" ? (
            <Home />
          ) : path.startsWith("/product/") ? (
            <Product />
          ) : path === "/login" ? (
            <Login />
          ) : path.endsWith("/register") ? (
            <Register />
          ) : path.startsWith("/account") ? (
            <Account />
          ) : path === "/cart" || path === "/checkout" ? (
            <Checkout />
          ) : path.startsWith("/invoice/") ? (
            <Invoice />
          ) : path === "/support" || path === "/warranty" ? (
            <Support />
          ) : (
            <Catalog />
          )}
        </main>
        {!desk && (
          <>
            <Footer />
            <BottomNav />
          </>
        )}
        {toast && (
          <div role="status" className="toast">
            <Check />
            {toast}
            <button
              aria-label="Dismiss notification"
              onClick={() => setToast("")}
            >
              <X size={16} />
            </button>
          </div>
        )}
      </div>
    </Context.Provider>
  );
}
function Header() {
  const { products, path, cart, user, change, wish, compare, content } =
    useShop();
  const navigation = content
    .find((x: any) => x.key === "navigation")
    ?.copy.split("\n")
    .map((s: string) => s.trim().split("|")) as string[][] | undefined;
  const [open, toggle] = useState(""),
    [q, type] = useState("");
  const [popular, topSearches] = useState<string[]>([]);
  const [recent, recents] = useState<string[]>([]);
  useEffect(() => {
    const items = JSON.parse(localStorage.getItem("queries") || "[]"),
      q = new URLSearchParams(location.search).get("q")?.trim();
    const latest = q
      ? [q, ...items.filter((s: string) => s !== q)].slice(0, 5)
      : items;
    localStorage.setItem("queries", JSON.stringify(latest));
    recents(latest);
    const counts = JSON.parse(localStorage.getItem("popular-searches") || "{}");
    if (q && q.length < 60 && !Object.hasOwn(Object.prototype, q))
      counts[q] = Number(counts[q] || 0) + 1;
    localStorage.setItem("popular-searches", JSON.stringify(counts));
    topSearches(
      Object.keys(counts)
        .filter((k) => counts[k] > 1)
        .sort((a, b) => counts[b] - counts[a])
        .slice(0, 3),
    );
  }, []);
  const { large, remember } = useShop();
  const [suggestions, update] = useState<any[]>([]);
  useEffect(() => {
    if (!q) return;
    update([]);
    const abort = new AbortController();
    const id = setTimeout(
      () =>
        fetch("/catalog?q=" + enc(q), { signal: abort.signal })
          .then((r) => r.json())
          .then((d) => {
            update(d.items);
            remember(d.items);
          })
          .catch(() => {}),
      140,
    );
    return () => {
      clearTimeout(id);
      abort.abort();
    };
  }, [q, large]);
  const found =
    q && suggestions.length
      ? suggestions
      : products.filter((p: any) => match(p, q));
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        toggle("search");
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  const menu = (s: string) => toggle(s === open ? "" : s);
  useEffect(() => {
    const close = (e: any) => {
      if (!e.composedPath().includes(document.querySelector("header")))
        toggle("");
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  const { count, openBag, feed, query } = useShop();
  useEffect(() => {
    const h = document.querySelector("header")!;
    function compact() {
      if (scrollY > 84) h.classList.add("compact");
      else if (scrollY < 32) h.classList.remove("compact");
    }
    compact();
    window.addEventListener("scroll", compact, { passive: true });
    return () => window.removeEventListener("scroll", compact);
  }, []);
  return (
    <header
      data-home={path === "/" ? "" : undefined}
      className={open === "search" ? "searching" : ""}
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle("");
      }}
    >
      <div className="wrap between top">
        <button
          className="mobile"
          aria-expanded={open === "nav"}
          aria-label="Menu"
          onClick={() => menu("nav")}
        >
          {open === "nav" ? <X /> : <Menu />}
        </button>
        <Logo />
        {open === "search" ? (
          <form
            role="search"
            className="search"
            action="/search"
            onKeyDown={(e) => {
              if (["ArrowDown", "ArrowUp"].includes(e.key)) {
                const choices = Array.from(
                  e.currentTarget.querySelectorAll<HTMLElement>(
                    "input,.suggestions a",
                  ),
                );
                e.preventDefault();
                choices[
                  (choices.indexOf(document.activeElement as HTMLElement) +
                    (e.key === "ArrowDown" ? 1 : -1) +
                    choices.length) %
                    choices.length
                ]?.focus();
              }
            }}
          >
            <Search />
            <input
              name="q"
              aria-label="Search products"
              placeholder="Search for phones, accessories…"
              autoFocus
              value={q}
              onChange={(e) => type(e.target.value)}
            />
            <button type="button" aria-label="Close" onClick={() => toggle("")}>
              <X />
            </button>
            <div className="pop suggestions">
              <div>
                {!q && recent.length > 0 && (
                  <>
                    <div className="between">
                      <strong>Recent searches</strong>
                      <button
                        type="button"
                        onClick={() => {
                          recents([]);
                          localStorage.removeItem("queries");
                          localStorage.removeItem("popular-searches");
                          topSearches([]);
                        }}
                      >
                        Clear
                      </button>
                    </div>
                    {recent.map((s) => (
                      <a key={s} href={"/search?q=" + enc(s)}>
                        <Clock3 size={15} />
                        {s}
                      </a>
                    ))}
                  </>
                )}
                {!q && popular.length > 0 && (
                  <>
                    <strong>Popular on this device</strong>
                    {popular.map((s) => (
                      <a key={s} href={"/search?q=" + enc(s)}>
                        <Search size={16} />
                        {s}
                      </a>
                    ))}
                  </>
                )}
                <strong>{q ? "Suggestions" : "Explore categories"}</strong>
                {!found.length && <p>Try another model or brand.</p>}
                {(!q || !found.length) &&
                  cats.slice(0, 5).map((c) => (
                    <a key={c} href={"/shop?category=" + enc(c)}>
                      {c}
                    </a>
                  ))}
                {q &&
                  found.slice(0, 6).map((p: any) => (
                    <a key={p.id} href={"/search?q=" + enc(p.name)}>
                      <Search size={16} />
                      {p.name}
                    </a>
                  ))}
                {q &&
                  ["brand", "category"].map((key) =>
                    Array.from(
                      new Set<string>(
                        found.map((p: any) => p[key]).filter(Boolean),
                      ),
                    )
                      .slice(0, 2)
                      .map((x) => (
                        <a key={key + x} href={"/shop?" + key + "=" + enc(x)}>
                          {key === "brand" ? "Brand" : "Category"} · {x}
                        </a>
                      )),
                  )}
              </div>
              <div>
                <strong>
                  {q && found.length
                    ? "Matching products"
                    : "Featured products"}
                </strong>
                {(q && found.length
                  ? found
                  : [...products].sort(
                      (a: any, b: any) =>
                        Number(b.featured) - Number(a.featured) ||
                        b.rank - a.rank,
                    )
                )
                  .slice(0, 3)
                  .map((p: any) => (
                    <div key={p.id} className="between">
                      <a href={url(p)}>
                        <img src={productPhoto(p)} />
                        <span>
                          {p.name}
                          <small>From {money(p.price)}</small>
                        </span>
                      </a>
                      <button
                        disabled={!p.stock}
                        aria-label="Add to cart"
                        type="button"
                        className="solid"
                        onClick={() => change({ [p.id]: 1 })}
                      >
                        <ShoppingCart />
                      </button>
                    </div>
                  ))}
              </div>
              <button className="pale">
                {q
                  ? "View all results for “" + q + "”"
                  : "Browse the collection"}
                <ArrowRight />
              </button>
            </div>
          </form>
        ) : (
          <nav className={open === "nav" ? "shown" : ""}>
            <button
              className="smallOnly dismissPanel"
              aria-label="Close menu"
              onClick={() => toggle("")}
            >
              <X />
            </button>
            {(
              navigation || [
                ["Home", "/"],
                ["Mobile Phones", "/shop?category=Mobile%20Phones"],
                ["Accessories", ""],
                ["Deals", "/deals"],
                [
                  "Wholesale",
                  user ? "/account/wholesale" : "/wholesale/register",
                ],
                ["Support", "/support"],
              ]
            ).map(([s, href]) =>
              href ? (
                <a
                  key={s}
                  href={href}
                  className={
                    path === href ||
                    (s === "Mobile Phones" && query.category === cats[0])
                      ? "active"
                      : ""
                  }
                >
                  {s}
                </a>
              ) : (
                <button
                  key={s}
                  aria-expanded={open === "cats"}
                  onClick={() => menu("cats")}
                >
                  {s}
                  <ChevronDown size={14} />
                </button>
              ),
            )}
            <button
              type="button"
              className="smallOnly"
              onClick={() => {
                toggle("");
                openBag(true);
              }}
            >
              Quick cart view
            </button>
            <a className="smallOnly" href="/shop">
              Shop all
            </a>
            <button className="smallOnly" onClick={() => menu("alerts")}>
              Notifications ({feed.unread})
            </button>
          </nav>
        )}
        <div className="icons">
          <Theme />
          <button
            className="searchTrigger"
            aria-label="Search"
            aria-expanded={open === "search"}
            onClick={() => menu("search")}
          >
            <Search />
            <span>Search</span>
          </button>
          <button
            className="alertsTrigger"
            aria-label="Notifications"
            aria-expanded={open === "alerts"}
            onClick={() => menu("alerts")}
          >
            <Bell />
            {feed.unread > 0 && <i />}
          </button>
          <a aria-label="My account" href={user ? "/account" : "/login"}>
            <UserRound />
          </a>
          <a aria-label="Saved products" href="/wishlist">
            <Heart />
            {wish.length > 0 && <b>{wish.length}</b>}
          </a>
          {compare.length > 0 && (
            <a aria-label="Comparison" href="/compare">
              <Scale />
              <b>{compare.length}</b>
            </a>
          )}
          <a
            aria-label="Cart"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                openBag(true);
              }
            }}
            href="/cart"
          >
            <ShoppingCart />
            {count > 0 && <b key={count}>{count}</b>}
          </a>
        </div>
        {open === "alerts" && <Feed compact close={() => toggle("")} />}
        {open === "cats" && (
          <div className="pop menuCats">
            <div className="between">
              <h3>Shop by category</h3>
              <button aria-label="Close categories" onClick={() => toggle("")}>
                <X />
              </button>
            </div>
            <Categories />
            <a href="/categories">
              All categories <ArrowRight />
            </a>
            <a href="/shop">
              Shop all <ArrowRight />
            </a>
          </div>
        )}
      </div>
    </header>
  );
}
function Categories({ all = false }) {
  const { products, filterData, content } = useShop();
  const meta = new Map<string, any>(
    content
      .filter((x: any) => x.kind === "categories")
      .map((x: any) => [x.name, x]),
  );
  const names = Array.from(
    new Set<string>([
      ...cats,
      ...(filterData?.categories || []),
      ...products.map((p: any) => p.category),
      ...meta.keys(),
    ]),
  );
  return (
    <div className="categories">
      {names
        .filter((c) => meta.get(c)?.active !== false)
        .sort(
          (a, b) =>
            (meta.get(a)?.position ?? names.indexOf(a) + 1) -
            (meta.get(b)?.position ?? names.indexOf(b) + 1),
        )
        .slice(0, all ? undefined : 9)
        .map((c) => {
          const i = cats.indexOf(c),
            m = meta.get(c);
          return (
            <a key={c} title={m?.description} href={"/shop?category=" + enc(c)}>
              <div className="categoryFrame">
                <img
                  alt=""
                  decoding="async"
                  style={frameStyle(m?.frame)}
                  src={
                    m?.image ||
                    categoryPhoto(c) ||
                    (i >= 0
                      ? "/c" + i + ".webp"
                      : products.find((p: any) => p.category === c)?.image ||
                        "/missing.svg")
                  }
                />
              </div>
              <span>
                {m?.parent && all ? m.parent + " / " : ""}
                {c}
              </span>
            </a>
          );
        })}
    </div>
  );
}
type Campaign = Carousel["banners"][number];
function HeroVisual({
  campaign,
  mobile,
  active,
  first,
}: {
  campaign: Campaign;
  mobile: boolean;
  active: boolean;
  first: boolean;
}) {
  const frame = campaign.frame;
  const phone = !frame && campaign.image === "/hero.webp";
  const responsive =
    campaign.image.startsWith("/campaign-") &&
    campaign.image.endsWith("-600.webp");
  const [state, loaded] = useState<"loading" | "ready" | "fallback">("loading");
  return (
    <div
      className="xmFrame"
      data-phone={phone}
      data-active={active}
      data-loading={!!campaign.image && state === "loading"}
    >
      {!phone ? (
        <div
          className={frame ? "xmCrop" : "xmUncropped"}
          style={
            frame
              ? {
                  aspectRatio: mobile
                    ? artworkAspect.mobile
                    : artworkAspect.desktop,
                  width:
                    "min(100cqw, " +
                    100 *
                      (mobile ? artworkAspect.mobile : artworkAspect.desktop) +
                    "cqh)",
                }
              : undefined
          }
        >
          <img
            style={frameStyle(frame)}
            alt=""
            fetchPriority={first ? "high" : active ? "auto" : "low"}
            decoding="async"
            src={state === "fallback" ? "/missing.svg" : campaign.image}
            srcSet={
              state === "fallback" || !responsive
                ? undefined
                : campaign.image +
                  " 600w, " +
                  campaign.image.replace("-600.", "-1200.") +
                  " 1200w"
            }
            sizes="(max-width:760px) 88vw, (max-width:1100px) 45vw, 560px"
            onLoad={() => loaded((s) => (s === "fallback" ? s : "ready"))}
            onError={() => loaded("fallback")}
          />
        </div>
      ) : (
        <svg viewBox="129 46 444 313" preserveAspectRatio="xMidYMax meet">
          <defs>
            <clipPath id="xmProductCut">
              <path d="M132 360V101Q131 70 151 60L166 53Q179 46 196 51L342 103Q372 113 378 150L507 105Q522 101 532 106L548 114Q568 124 568 158L570 360Z" />
            </clipPath>
          </defs>
          <image
            href="/hero.webp"
            width="761"
            height="360"
            clipPath="url(#xmProductCut)"
            onLoad={() => loaded("ready")}
          />
        </svg>
      )}
    </div>
  );
}
function StoreHero({ lead, config }: any) {
  const settings = bannerSettings(lead, config);
  if (!settings.banners.length) return null;
  return <CampaignSlider key={JSON.stringify(settings)} {...settings} />;
}
function CampaignSlider({ banners: campaigns, seconds, autoplay }: Carousel) {
  const total = campaigns.length;
  const root = useRef<HTMLElement>(null);
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const element = root.current;
    if (!element || !campaigns.some((b) => b.mobileImage)) return;
    const observer = new ResizeObserver(([entry]) =>
      setMobile(entry.contentRect.width <= 730),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [campaigns]);
  const [{ slide, direction }, go] = useState({ slide: 0, direction: 1 });
  const [paused, pause] = useState<boolean | null>(null);
  const [hover, hold] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const hero = campaigns[slide];
  function move(delta: number) {
    pause(true);
    if (delta)
      go((current) => ({
        slide: (current.slide + delta + total) % total,
        direction: Math.sign(delta),
      }));
  }
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => pause(!autoplay || media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    if (total < 2 || paused !== false || hover) return;
    let timer: number;
    const schedule = () => {
      clearTimeout(timer);
      if (!document.hidden)
        timer = window.setTimeout(
          () =>
            go((current) => ({
              slide: (current.slide + 1) % total,
              direction: 1,
            })),
          seconds * 1000,
        );
    };
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [paused, hover, slide, total, seconds]);
  return (
    <section
      ref={root}
      className="hero xmHero"
      aria-label="Featured promotions"
      aria-roledescription="carousel"
      data-slide={slide}
      data-direction={direction}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") hold(true);
      }}
      onPointerLeave={() => hold(false)}
      onFocus={(e) => {
        if (
          e.target.matches(":focus-visible") &&
          !e.currentTarget.contains(e.relatedTarget)
        )
          pause(true);
      }}
      onKeyDown={(e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const delta = (
          {
            ArrowLeft: -1,
            ArrowRight: 1,
            Home: -slide,
            End: total - 1 - slide,
          } as Record<string, number>
        )[e.key];
        if (typeof delta === "number") {
          e.preventDefault();
          move(delta);
        }
      }}
      onTouchStart={(e) => {
        const t = e.touches[0];
        touch.current =
          e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
      }}
      onTouchCancel={() => (touch.current = null)}
      onTouchEnd={(e) => {
        const start = touch.current;
        touch.current = null;
        if (!start) return;
        const t = e.changedTouches[0],
          dx = t.clientX - start.x,
          dy = t.clientY - start.y;
        if (Math.abs(dx) > 42 && Math.abs(dx) > 1.5 * Math.abs(dy))
          move(dx < 0 ? 1 : -1);
      }}
    >
      <svg
        className="xmWaves"
        viewBox="0 0 1000 400"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="xmBand" x1=".4" y1=".1" x2=".6" y2=".96">
            <stop stopColor="#ffedda" />
            <stop offset=".39" stopColor="#ffab60" />
            <stop offset=".68" stopColor="#dc5100" />
            <stop offset="1" stopColor="#ffaf6b" />
          </linearGradient>
          <linearGradient id="xmEdge">
            <stop stopColor="currentColor" stopOpacity="0" />
            <stop offset=".22" stopColor="currentColor" />
            <stop offset=".5" stopColor="#ff8a24" />
            <stop offset=".83" stopColor="currentColor" />
            <stop offset="1" stopColor="#ff7412" stopOpacity=".25" />
          </linearGradient>
          <path
            id="xmArc"
            d="M-15 360 C240 160 218 104 385 230 S715 295 838 100 Q945 -65 1040 -35"
          />
        </defs>
        <path
          className="xmBand"
          fill="url(#xmBand)"
          d="M-15 360 C240 160 218 104 385 230 S715 295 838 100 Q945 -65 1040 -35 L1040 45 Q700 510 390 318 C218 210 240 250 -15 450Z"
        />
        <g fill="none" stroke="url(#xmEdge)" strokeWidth="2">
          <use className="xmAura" href="#xmArc" />
          <use href="#xmArc" />
          <use href="#xmArc" transform="translate(26 90)" opacity=".4" />
          <path opacity=".4" d="M62 290 Q310 40 320 -42" />
        </g>
      </svg>
      <div className="xmStage">
        <div className="xmText">
          <div
            className="xmMessages"
            aria-live={paused ? "polite" : "off"}
            aria-atomic="true"
          >
            {campaigns.map((c, i) => (
              <div
                key={c.id}
                className="xmMessage"
                aria-hidden={slide !== i}
                data-active={slide === i}
              >
                <small>{c.label.toUpperCase()}</small>
                <h1>
                  {c.accent
                    ? c.headline.slice(0, -c.accent.length)
                    : c.headline}
                  {c.accent && <span>{c.accent}</span>}
                </h1>
                <p>{c.copy}</p>
              </div>
            ))}
          </div>
          <div className="xmActions">
            <a className="xmShop" href={hero?.link || "/shop"}>
              Shop Now <ArrowRight />
            </a>
            <div className="xmTrust">
              <span>
                <ShieldCheck />
                100% Genuine
                <br />
                Products
              </span>
              <span>
                <svg
                  viewBox="0 0 42 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.1"
                  aria-hidden="true"
                >
                  <path d="M8 2h20l-3 17h-7M10 19H6l1-4M26 5h8l6 8-1 6h-3M29 19h-5M33 7l4 6h-6l1-6zM3 5h14M1 9h12M5 13h11" />
                  <circle cx="14" cy="19" r="3.4" />
                  <circle cx="32.5" cy="19" r="3.4" />
                </svg>
                Fast Delivery
                <br />
                Across Colombo
              </span>
              <span>
                <Shop />
                Islandwide
                <br />
                Shipping
              </span>
            </div>
          </div>
        </div>
      </div>
      <div className="xmVisual" aria-hidden="true">
        {campaigns.map((c, i) => (
          <HeroVisual
            key={c.id + (mobile && c.mobileImage ? ":mobile" : ":desktop")}
            mobile={mobile && !!c.mobileImage}
            campaign={
              mobile && c.mobileImage
                ? { ...c, image: c.mobileImage, frame: c.mobileFrame }
                : c
            }
            active={slide === i}
            first={i === 0}
          />
        ))}
      </div>
      {total > 1 && (
        <div className="xmControls" role="group" aria-label="Promotions">
          <button aria-label="Previous promotion" onClick={() => move(-1)}>
            <ChevronLeft size={17} />
          </button>
          {campaigns.map((c, i) => (
            <button
              aria-label={"Show promotion " + (i + 1)}
              title={c.label}
              aria-pressed={i === slide}
              key={i}
              onClick={() => {
                move(i - slide);
              }}
            />
          ))}
          <button aria-label="Next promotion" onClick={() => move(1)}>
            <NextSlide size={17} />
          </button>
          <button
            aria-label={paused ? "Play promotions" : "Pause promotions"}
            onClick={() => pause(!paused)}
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </button>
        </div>
      )}
    </section>
  );
}
function Home() {
  const { remember } = useShop();
  const { products, config, content } = useShop(),
    lead = content.find((x: any) => x.key === "hero"),
    promo = content.find((x: any) => x.key === "promo"),
    titles =
      content.find((x: any) => x.key === "sections")?.copy.split("\n") || [];
  return (
    <>
      {" "}
      <StoreHero lead={lead} config={config} />
      <div className="wrap">
        {promo && (
          <a className="storePromo" href={promo.link || "/deals"}>
            {promo.image && <img src={promo.image} alt="" />}
            <span>
              <b>{promo.title}</b>
              {promo.copy}
            </span>
            <ArrowRight />
          </a>
        )}
        <Heading
          title="Shop by Category"
          link="/categories"
          text="View All Categories"
        />
        <Categories />
        <Finder remember={remember} Card={Card} />
        <Section
          title={titles[0] || "Featured smartphones"}
          items={products.filter((p: any) => p.category === cats[0])}
          link="/shop?category=Mobile%20Phones"
        />
        <CollectionShelf titles={titles} />
        <div className="promos">
          {["Audio", "Accessories"].map((s, i) => (
            <a key={s} href={"/shop?category=" + enc(cats[i ? 4 : 6])}>
              <small>{i ? "SMART ACCESSORIES" : "AUDIO ESSENTIALS"}</small>
              <h2>
                {i ? (
                  <>
                    Power Up
                    <br />
                    Your Devices
                  </>
                ) : (
                  <>
                    Premium Audio
                    <br />
                    for Everyday
                  </>
                )}
              </h2>
              <span className="solid">
                Shop {s} <ArrowRight />
              </span>
            </a>
          ))}
        </div>
        <Section
          title="Premium accessories"
          items={products
            .filter((p: any) => cats.slice(4, 9).includes(p.category))
            .sort(
              (a: any, b: any) =>
                b.rank - a.rank || b.created.localeCompare(a.created),
            )}
          link="/shop?view=accessories"
        />
        <Heading title="Shop by brand" link="/brands" />
        <Brands />
        <PersonalShelf />
        <Discovery />
      </div>
    </>
  );
}
function CollectionShelf({ titles }: any) {
  const { products } = useShop();
  const groups = [
    {
      name: "Trending this month",
      link: "/shop?view=trending",
      items: products
        .filter((p: any) => p.recentUnits)
        .sort((a: any, b: any) => b.recentUnits - a.recentUnits),
    },
    {
      name: titles[1] || "Best sellers",
      link: "/shop?view=best",
      items: products
        .filter((p: any) => p.rank)
        .sort((a: any, b: any) => b.rank - a.rank),
    },
    {
      name: titles[2] || "New arrivals",
      link: "/shop?view=new",
      items: [...products].sort((a, b) => b.created.localeCompare(a.created)),
    },
    {
      name: titles[3] || "Special offers",
      link: "/deals",
      items: products.filter((p: any) => p.deal),
    },
  ].filter((g) => g.name !== "-" && g.items.length);
  const [active, choose] = useState("");
  const current = groups.find((g) => g.link === active) || groups[0];
  if (!current) return null;
  return (
    <section className="collectionShelf">
      <div className="heading between">
        <div className="collectionTabs">
          {groups.map((g) => (
            <button
              key={g.link}
              aria-pressed={current === g}
              onClick={() => choose(g.link)}
            >
              {g.name}
            </button>
          ))}
        </div>
        <a href={current.link}>
          View all <ArrowRight />
        </a>
      </div>
      <div className="cards" key={current.link}>
        {current.items.slice(0, 4).map((p: any) => (
          <Card p={p} key={p.id} />
        ))}
      </div>
    </section>
  );
}
function PersonalShelf() {
  const { products, wish } = useShop();
  const [ids, store] = useState<string[]>([]);
  useEffect(
    () => store(JSON.parse(localStorage.getItem("viewed") || "[]")),
    [],
  );
  const recent = ids
    .map((id) => products.find((p: any) => p.id === id))
    .filter(Boolean);
  const favorites = products.filter((p: any) => wish.includes(p.id));
  const interest = [...recent, ...favorites];
  if (!interest.length) return null;
  const score = (p: any) =>
    interest.reduce(
      (s: number, x: any) =>
        s + Number(p.brand === x.brand) + 3 * Number(p.category === x.category),
      0,
    );
  const picks = products
    .filter((p: any) => p.stock && !interest.includes(p) && score(p) > 0)
    .sort((a: any, b: any) => score(b) - score(a) || b.rank - a.rank);
  return (
    <>
      {picks.length > 0 && (
        <Section title="Based on your browsing" items={picks} link={null} />
      )}
      {recent.length > 0 && (
        <section>
          <div className="heading between">
            <h2>Recently viewed</h2>
            <button
              onClick={() => {
                localStorage.removeItem("viewed");
                store([]);
              }}
            >
              Clear history
            </button>
          </div>
          <div className="recentRail">
            {recent.map((p) => (
              <a href={url(p)} key={p.id}>
                <img loading="lazy" alt="" src={productPhoto(p)} />
                <span>
                  {p.name}
                  <b>{money(p.price)}</b>
                </span>
              </a>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
function Brands() {
  const { filterData, path, products, brandRecords } = useShop();
  const logos = new Map<string, string>(
    brandRecords.map((b: any) => [b.name, b.logo]),
  );
  const names =
    path === "/brands"
      ? [
          ...new Set<string>([
            ...logos.keys(),
            ...(filterData?.brands || products.map((p: any) => p.brand)),
          ]),
        ]
      : [...logos.keys()].slice(0, 8);
  return (
    <div className="brands">
      {names.map((s) => (
        <a href={"/shop?brand=" + enc(s)} key={s}>
          {logos.has(s) ? (
            <img width="125" height="45" src={logos.get(s)} alt={s} />
          ) : (
            s
          )}
        </a>
      ))}
    </div>
  );
}
function Heading({ title, link, text = "View All" }: any) {
  return (
    <div className="heading between">
      <h2>{title}</h2>
      {link && (
        <a href={link}>
          {text}
          <ArrowRight />
        </a>
      )}
    </div>
  );
}
function Section({ title, items, link = "/shop" }: any) {
  if (title === "-") return null;
  if (!items.length) return null;
  return (
    <>
      <Heading title={title} link={link} />
      <div className="cards">
        {items.slice(0, 4).map((p: any) => (
          <Card p={p} key={p.id} />
        ))}
      </div>
    </>
  );
}
function rating(p: any) {
  return p.reviews.length
    ? (
        p.reviews.reduce((a: number, r: any) => a + r.stars, 0) /
        p.reviews.length
      ).toFixed(1)
    : "";
}
function Fav({ p }: any) {
  const { wish, save } = useShop();
  return (
    <button
      className="fav"
      aria-label="Wishlist"
      aria-pressed={wish.includes(p.id)}
      onClick={() => save(p.id)}
    >
      <Heart fill={wish.includes(p.id) ? "currentColor" : "none"} />
    </button>
  );
}
function Savings({ p }: any) {
  const off = Math.floor((1 - p.price / p.retailReference) * 100);
  return p.price < p.retailReference ? (
    <div className="tradeSaving">
      <del>{money(p.retailReference)}</del>
      {off > 0 && <span>{off}% below retail</span>}
    </div>
  ) : null;
}
function Card({ p }: any) {
  const quick = useRef<HTMLDialogElement>(null);
  const [preview, show] = useState(false);
  useEffect(() => {
    if (preview) quick.current?.showModal();
  }, [preview]);
  const { change, path, save, compare, compareItem, room } = useShop();
  const [units, setUnits] = useState(1);
  const amount = Math.min(units, Math.max(1, room(p)));
  return (
    <article className="shopTile">
      <button
        className="peekButton"
        aria-label={"Quick view " + p.name}
        onClick={() => show(true)}
      >
        <Eye size={17} />
      </button>
      {preview && (
        <dialog
          className="peek productPreview"
          ref={quick}
          aria-label={p.name}
          onClose={() => {
            show(false);
            setUnits(1);
          }}
          onClick={(e) => {
            if (e.target === quick.current) quick.current.close();
          }}
        >
          <div className="previewInner">
            <button
              className="closePreview"
              aria-label="Close preview"
              onClick={() => quick.current?.close()}
            >
              <X />
            </button>
            <div className="previewMedia">
              <img src={productPhoto(p, true)} alt={p.name} />
            </div>
            <div className="previewInfo">
              <small>
                {p.brand} · {p.category}
              </small>
              <h2>{p.name}</h2>
              <StockLabel stock={p.stock} />
              <p>{p.details}</p>
              <strong>{money(p.price)}</strong>
              <div className="previewWarranty">
                <ShieldCheck size={17} />
                {p.warranty}-day warranty
              </div>
              <div className="previewActions">
                <Counter max={room(p)} value={amount} onChange={setUnits} />
                <button
                  className="solid"
                  disabled={!room(p)}
                  onClick={() => {
                    if (change({ [p.id]: amount })) quick.current?.close();
                  }}
                >
                  <ShoppingCart size={17} />
                  {room(p) ? "Add to Cart" : p.stock ? "Cart full" : "Sold out"}
                </button>
              </div>
              <a href={url(p)}>
                View full details <ArrowRight size={16} />
              </a>
            </div>
          </div>
        </dialog>
      )}
      <a href={url(p)}>
        <div className="picture">
          <img loading="lazy" src={productPhoto(p)} alt={p.name} />
          {p.photos?.length > 1 && (
            <img
              className="alternate"
              src={p.photos[1]}
              alt=""
              loading="lazy"
            />
          )}
          {p.deal ? <b>OFFER</b> : p.featured ? <b>FEATURED</b> : null}
        </div>
        <div className="brandLine">{p.brand}</div>
        <div className="between">
          <strong>{p.name}</strong>
          {rating(p) && (
            <small>
              ⭐ {rating(p)} ({p.reviews.length})
            </small>
          )}
        </div>
        <p>{p.details}</p>
        <Savings p={p} />
        <div className="priceStock">
          <b>{money(p.price)}</b>
          <StockLabel stock={p.stock} />
        </div>
      </a>
      <div className="row">
        <button
          className="add"
          disabled={!room(p)}
          onClick={() => change({ [p.id]: 1 })}
        >
          <ShoppingCart size={17} />
          {!p.stock ? "Unavailable" : room(p) ? "Add to Cart" : "Cart full"}
        </button>
        <Fav p={p} />
      </div>
      {[
        "/shop",
        "/search",
        "/deals",
        "/wishlist",
        "/account/wishlist",
      ].includes(path) && (
        <div className="compareLine">
          <button
            aria-pressed={compare.includes(p.id)}
            onClick={() => compareItem(p.id)}
          >
            <Scale size={16} />
            {compare.includes(p.id) ? "Selected" : "Compare"}
          </button>
          {path.endsWith("wishlist") && (
            <button
              disabled={!p.stock}
              onClick={() => {
                if (change({ [p.id]: 1 })) save(p.id);
              }}
            >
              Move to cart
            </button>
          )}
        </div>
      )}
    </article>
  );
}
function Crumb({ children }: any) {
  return (
    <div className="crumb">
      <a href="/">
        <House size={18} />
      </a>
      <ChevronRight size={13} />
      {children}
    </div>
  );
}
function Catalog() {
  const { query, path, products, wish, initial, filterData, remember } =
    useShop();
  const [listView, mode] = useState(false);
  useEffect(() => mode(localStorage.getItem("marketLayout") === "list"), []);
  const [remote, results] = useState(initial),
    [fetching, wait] = useState(false),
    [issue, problem] = useState(false);
  const ceiling =
    filterData?.maximum || Math.max(1000, ...products.map((p: any) => p.price));
  const [filters, set] = useState<string[]>(
      [query.category, query.brand].filter(Boolean),
    ),
    [sort, order] = useState(
      ["best", "trending"].includes(query.view)
        ? "Best sellers"
        : query.view === "new"
          ? "Newest"
          : "Relevance",
    ),
    [max, limit] = useState(ceiling),
    [page, show] = useState(1),
    [size, setSize] = useState(20);
  const [min, setMin] = useState(0),
    [filtersOpen, showFilters] = useState(false);
  const [expand, expandGroups] = useState(false);
  useEffect(() => expandGroups(innerWidth > 790), []);
  useEffect(() => {
    if (!filtersOpen) return;
    const el = document.querySelector<HTMLElement>(".filterOpen");
    el?.focus();
    function close(e: KeyboardEvent) {
      if (e.key === "Escape") showFilters(false);
    }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [filtersOpen]);
  const groups = [
    [
      "Category",
      ...(filterData?.categories ||
        new Set(products.map((p: any) => p.category))),
    ],
    [
      "Brand",
      ...(filterData?.brands || new Set(products.map((p: any) => p.brand))),
    ],
    [
      "Storage",
      ...(filterData?.capacities ||
        new Set(products.map(storage).filter(Boolean))),
    ],
    [
      "Colour",
      ...(filterData?.shades || new Set(products.map(colour).filter(Boolean))),
    ],
    ["Size & capacity", ...(filterData?.sizes || [])],
    ["Availability", "In stock", "Out of stock"],
    ...(path === "/deals" ? [] : [["Promotions", "Offers only"]]),
    ["Rating", "4 stars & up", "3 stars & up"],
  ];
  useEffect(() => {
    if (!initial) return;
    const params = new URLSearchParams();
    for (const key of ["q", "view", "type"])
      if (query[key]) params.set(key, query[key]);
    if (path === "/deals" || filters.includes("Offers only"))
      params.set("deals", "1");
    params.set("sort", sort);
    params.set("min", String(min));
    params.set("max", String(max));
    params.set("limit", String(size));
    params.set("offset", String((page - 1) * size));
    for (const [i, key] of [
      "category",
      "brand",
      "capacity",
      "shade",
      "size",
    ].entries())
      for (const x of filters)
        if (groups[i].slice(1).includes(x)) params.append(key, x);
    if (filters.includes("In stock") !== filters.includes("Out of stock"))
      params.set("stock", filters.includes("In stock") ? "yes" : "no");
    if (filters.includes("3 stars & up")) params.set("rating", "3");
    else if (filters.includes("4 stars & up")) params.set("rating", "4");
    const controller = new AbortController();
    const timer = setTimeout(() => {
      wait(true);
      problem(false);
      fetch("/catalog?" + params, { signal: controller.signal })
        .then((r) => {
          if (!r.ok) throw Error();
          return r.json();
        })
        .then((d) => {
          if (!controller.signal.aborted) {
            results(d);
            remember(d.items);
            wait(false);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            problem(true);
            wait(false);
          }
        });
    }, 100);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filters, sort, min, max, page, size]);
  const found = remote
    ? remote.items
    : products
        .filter(
          (p: any) =>
            match(p, query.q || "") &&
            (query.type !== "chargers" || /charger|adapter/i.test(p.name)) &&
            (query.type !== "cables" ||
              /cable/i.test(p.name + " " + p.details)) &&
            p.price >= min &&
            p.price <= max &&
            (query.view !== "accessories" || p.category !== cats[0]) &&
            (query.view !== "best" || p.rank) &&
            (path != "/deals" || p.deal) &&
            (path != "/wishlist" || wish.includes(p.id)) &&
            (query.view !== "featured" || p.featured) &&
            groups.every(([_, ...options]: any) => {
              const chosen = options.filter((o: string) => filters.includes(o));
              return (
                !chosen.length ||
                chosen.some((o: string) =>
                  [
                    p.brand,
                    p.category,
                    storage(p),
                    colour(p),
                    p.stock ? "In stock" : "Out of stock",
                    p.deal ? "Offers only" : "",
                    Number(rating(p)) >= 4 ? "4 stars & up" : "",
                    Number(rating(p)) >= 3 ? "3 stars & up" : "",
                  ].includes(o),
                )
              );
            }),
        )
        .sort((a: any, b: any) =>
          sort === "Best sellers"
            ? b.rank - a.rank
            : sort === "Lowest price"
              ? a.price - b.price
              : sort === "Highest price"
                ? b.price - a.price
                : sort === "Newest"
                  ? b.created.localeCompare(a.created)
                  : query.q
                    ? Number(b.category === "Mobile Phones") -
                      Number(a.category === "Mobile Phones")
                    : 0,
        );
  const totalResults = remote?.total ?? found.length;
  const title =
    path === "/deals"
      ? "Special offers"
      : path === "/wishlist"
        ? "Wishlist"
        : query.q
          ? "Search Results"
          : query.view === "new"
            ? "New arrivals"
            : (query.type === "chargers"
                ? "Chargers & adapters"
                : query.type === "cables"
                  ? "Cables"
                  : "") ||
              filters.find(
                (x: string) =>
                  cats.includes(x) ||
                  brands.includes(x) ||
                  filterData?.categories.includes(x) ||
                  filterData?.brands.includes(x),
              ) ||
              (
                {
                  accessories: "Accessories",
                  best: "Best sellers",
                  trending: "Trending this month",
                } as any
              )[query.view] ||
              "Shop";
  if (["/categories", "/brands"].includes(path))
    return (
      <div className="wrap">
        <Heading
          title={path === "/categories" ? "All categories" : "Shop by brand"}
        />
        {path === "/categories" ? <Categories all /> : <Brands />}
        {path === "/categories" && (
          <div className="infoLinks">
            <a href="/shop?type=chargers">Chargers & adapters</a>
            <a href="/shop?type=cables">Cables</a>
            <a href="/shop?view=accessories">All accessories</a>
          </div>
        )}
        <Section
          title="Featured products"
          items={products.filter((p: any) => p.featured)}
        />
      </div>
    );
  return (
    <div className="wrap marketplaceListing">
      <Crumb>{title}</Crumb>
      {path === "/search" && <Finder remember={remember} Card={Card} />}
      <div className="catalogTitle">
        <div>
          <h1>
            {title}
            {query.q && (
              <>
                {" "}
                for <em>“{query.q}”</em>
              </>
            )}
          </h1>
          {!query.q && (
            <p className="categoryHint">
              {path === "/wishlist"
                ? "Saved for later, with current pricing and availability."
                : path === "/deals"
                  ? "Explore current offers across the store."
                  : title === cats[0]
                    ? "Compare models by brand, colour and storage."
                    : "Explore phones, replacement parts and everyday accessories."}
            </p>
          )}
        </div>
        {found[0] && <img alt="" src={productPhoto(found[0])} />}
      </div>
      {path !== "/wishlist" && (
        <div className="shopShortcuts">
          {(filterData?.categories || cats)
            .filter(
              (c: string) =>
                !c.includes(" / ") ||
                filters.some((x) => c.startsWith(x + " / ")),
            )
            .slice(0, 14)
            .map((c: string) => (
              <button
                key={c}
                aria-pressed={filters.includes(c)}
                onClick={() => {
                  show(1);
                  set(
                    filters.includes(c)
                      ? filters.filter((x) => x !== c)
                      : [...filters.filter((x) => !groups[0].includes(x)), c],
                  );
                }}
              >
                {c.split(" / ").pop()}
              </button>
            ))}
        </div>
      )}
      <div className="between sort">
        <button
          className="filterSwitch"
          onClick={() => showFilters(!filtersOpen)}
        >
          <SlidersHorizontal size={16} />
          Filters {filters.length || ""}
        </button>
        <span aria-live="polite">
          {fetching ? "Updating…" : totalResults + " products"}
        </span>
        <select
          className="pageSize"
          aria-label="Products per page"
          value={size}
          onChange={(e) => {
            show(1);
            setSize(+e.target.value);
          }}
        >
          {[20, 50, 100].map((n) => (
            <option key={n} value={n}>
              {n} per page
            </option>
          ))}
        </select>
        <select
          aria-label="Sort products"
          value={sort}
          onChange={(e) => {
            show(1);
            order(e.target.value);
          }}
        >
          {[
            "Relevance",
            "Lowest price",
            "Highest price",
            "Newest",
            "Best sellers",
          ].map((s) => (
            <option value={s} key={s}>
              {s === "Relevance" ? "Recommended" : s}
            </option>
          ))}
        </select>
        <div className="layoutSwitch">
          {[LayoutGrid, List].map((I, i) => (
            <button
              key={i}
              aria-label={i ? "List view" : "Grid view"}
              aria-pressed={listView === !!i}
              onClick={() => {
                mode(!!i);
                localStorage.setItem("marketLayout", i ? "list" : "grid");
              }}
            >
              <I size={17} />
            </button>
          ))}
        </div>
      </div>
      <div className="browseTools">
        <div className="filterTags">
          {[
            ...filters,
            ...(min > 0 || max < ceiling ? ["Price range"] : []),
          ].map((x) => (
            <button
              key={x}
              onClick={() => {
                show(1);
                if (x === "Price range") {
                  limit(ceiling);
                  setMin(0);
                } else set(filters.filter((f) => f !== x));
              }}
            >
              {x === "Price range" ? money(min) + " – " + money(max) : x}
              <X size={14} />
            </button>
          ))}
          {(filters.length > 0 || min > 0 || max < ceiling) && (
            <button
              onClick={() => {
                show(1);
                set([]);
                limit(ceiling);
                setMin(0);
              }}
            >
              Clear all
            </button>
          )}
        </div>
      </div>
      <div className={"catalog " + (path === "/search" ? "results" : "")}>
        <aside
          tabIndex={-1}
          className={"panel " + (filtersOpen ? "filterOpen" : "")}
        >
          <div className="between">
            <h3>Filters</h3>
            <button
              className="filterClose"
              aria-label="Close filters"
              onClick={() => showFilters(false)}
            >
              <X />
            </button>
            <button
              onClick={() => {
                set([]);
                setMin(0);
                show(1);
                limit(ceiling);
              }}
            >
              Reset
            </button>
          </div>
          {groups
            .filter((group) => group.length > 1)
            .map(([name, ...list]: any) => (
              <details
                name="catalog-filter"
                key={name}
                open={expand && name === groups[0][0]}
              >
                <summary>{name}</summary>
                {list.map((s: string) => (
                  <label key={s}>
                    <input
                      type="checkbox"
                      checked={filters.includes(s)}
                      onChange={(e) => {
                        show(1);
                        set(
                          e.target.checked
                            ? [...filters, s]
                            : filters.filter((x) => x !== s),
                        );
                      }}
                    />
                    {s}
                  </label>
                ))}
              </details>
            ))}
          <div className="priceFields">
            <label>
              From Rs.
              <input
                type="number"
                min={0}
                max={max}
                value={min}
                onChange={(e) => {
                  show(1);
                  setMin(+e.target.value);
                }}
              />
            </label>
            <label>
              To Rs.
              <input
                type="number"
                value={max}
                min={min}
                onChange={(e) => {
                  show(1);
                  limit(+e.target.value);
                }}
              />
            </label>
          </div>
          <input
            aria-label="Maximum price"
            type="range"
            max={ceiling}
            value={max}
            onChange={(e) => {
              show(1);
              limit(+e.target.value);
            }}
          />
          {filtersOpen && (
            <button
              className="solid applyFilters"
              onClick={() => showFilters(false)}
            >
              Show {totalResults} products
            </button>
          )}
        </aside>
        <div>
          <CompareBar />
          {issue && (
            <p role="alert">
              Could not update results.{" "}
              <button onClick={() => set([...filters])}>Retry</button>
            </p>
          )}
          <div
            aria-busy={fetching}
            className={"cards" + (listView ? " listResults" : "")}
          >
            {(remote ? found : found.slice((page - 1) * size, page * size)).map(
              (p: any) => (
                <Card p={p} key={p.id} />
              ),
            )}
          </div>
          {!found.length && (
            <>
              <Empty
                text={
                  path === "/wishlist"
                    ? "Your wishlist is empty"
                    : "No matches. Try another brand or clear filters."
                }
              />
              <Categories />
            </>
          )}
          {totalResults > size && (
            <div className="between pager">
              <button
                className="outline"
                disabled={fetching || page === 1}
                onClick={() => {
                  show(page - 1);
                  window.scrollTo(0, 0);
                }}
              >
                Previous
              </button>
              {page} / {Math.ceil(totalResults / size)}
              <button
                className="outline"
                disabled={fetching || page * size >= totalResults}
                onClick={() => {
                  show(page + 1);
                  window.scrollTo(0, 0);
                }}
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
function Empty({ text = "No matching products" }: any) {
  return (
    <div className="empty">
      <Package size={36} />
      <h3>{text}</h3>
      <a href="/shop">
        Browse products <ArrowRight />
      </a>
    </div>
  );
}
function Counter({ value, onChange, max, editable = false, name }: any) {
  const [draft, setDraft] = useState<string | null>(null);
  const skip = useRef(false);
  function commit() {
    const n = Number(draft);
    if (
      !skip.current &&
      draft !== null &&
      Number.isSafeInteger(n) &&
      n >= 1 &&
      n !== value
    )
      onChange(Math.min(max, n));
    skip.current = false;
    setDraft(null);
  }
  return (
    <div className="counter">
      <button
        aria-label="Decrease"
        disabled={value === 1}
        onClick={() => onChange(value - 1)}
      >
        <Minus />
      </button>
      {editable ? (
        <input
          type="text"
          inputMode="numeric"
          aria-label={"Quantity for " + name}
          title={"Available up to " + max}
          value={draft ?? String(value)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            if (/^\d{0,6}$/.test(e.target.value)) setDraft(e.target.value);
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (["Enter", "Escape"].includes(e.key)) {
              e.preventDefault();
              skip.current = e.key === "Escape";
              e.currentTarget.blur();
            }
          }}
        />
      ) : (
        <b key={value}>{value}</b>
      )}
      <button
        aria-label="Increase"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus />
      </button>
    </div>
  );
}
function Product() {
  const { products, path, change, say, user, config, room } = useShop();
  const p = products.find((x: any) => url(x) === path);
  const [tab, select] = useState(0),
    [selectedQty, count] = useState(1),
    [img, set] = useState(0),
    [bundle, choose] = useState<string[]>(["case", "adapter", "cable"]);
  const [pinned, pin] = useState(false);
  const { extensions, wish, save } = useShop();
  const [choice, chooseCover] = useState<boolean | null>(null);
  const insured = p?.allowExtension === true && (choice ?? !!extensions[p?.id]);
  useEffect(() => {
    const el = document.querySelector(".purchaseAnchor");
    if (!el) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      pin(el.getBoundingClientRect().bottom <= 65);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const resize = new ResizeObserver(schedule);
    resize.observe(document.body);
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      resize.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
  const zoom = useRef<HTMLDialogElement>(null),
    [history, seen] = useState<string[]>([]);
  useEffect(() => {
    if (!p) return;
    const old = JSON.parse(localStorage.getItem("viewed") || "[]").filter(
      (id: string) => id !== p.id,
    );
    seen(old);
    localStorage.setItem("viewed", JSON.stringify([p.id, ...old].slice(0, 9)));
    if (location.hash === "#reviews") {
      select(3);
      document.getElementById("tabs")?.scrollIntoView();
    }
  }, [path]);
  if (!p) return <Empty />;
  const n = Math.min(selectedQty, Math.max(1, room(p)));
  const phone = p.id === "iphone",
    images = [
      ...new Set<string>([
        productPhoto(p, true),
        ...p.photos.filter((src: string) => src !== p.image),
        ...(phone ? ["/side.webp", "/overview.webp"] : []),
      ]),
    ];
  const options = products.filter((x: any) =>
    p.plan?.variantGroup
      ? x.plan?.variantGroup === p.plan.variantGroup
      : !x.plan?.variantGroup &&
        family(x) === family(p) &&
        x.brand === p.brand &&
        x.category === p.category &&
        (colour(x) || storage(x)),
  );
  const label = (x: any) =>
    x.plan?.variations ||
    [colour(x), storage(x)].filter(Boolean).join(" · ") ||
    x.name;
  const variants = options.filter(
    (x: any) =>
      x.id === p.id ||
      p.plan?.variantGroup ||
      (label(x) !== label(p) &&
        x.id === options.find((o: any) => label(o) === label(x))?.id),
  );
  const specs = phone
    ? [
        "A18 Pro chip with next-gen performance",
        "Pro camera system (48MP) with 5× optical zoom",
        "6.9″ Super Retina XDR display",
        "Up to 33 hours of video playback",
        "Durable titanium design",
      ]
    : [
        p.brand,
        p.category,
        p.details,
        p.warranty + " days of warranty",
        p.stock ? "In stock" : "Out of stock",
      ];
  const extras = products.filter((x: any) =>
    ["case", "adapter", "cable"].includes(x.id),
  );
  return (
    <div className="wrap">
      <Crumb>
        <a href={"/shop?category=" + enc(p.category)}>{p.category}</a> ›{" "}
        {p.brand} › {p.name}
      </Crumb>
      <div className="product">
        <div className="gallery">
          <div>
            {images.map((s, i) => (
              <button
                key={i}
                aria-label={"View image " + (i + 1)}
                aria-pressed={img === i}
                className={img === i ? "selected" : ""}
                onClick={() => set(i)}
              >
                <img src={s} alt="" />
              </button>
            ))}
          </div>
          <button
            className="big"
            onTouchStart={(e) =>
              (e.currentTarget.dataset.x = String(e.touches[0].clientX))
            }
            onTouchEnd={(e) => {
              const dx =
                e.changedTouches[0].clientX - Number(e.currentTarget.dataset.x);
              if (Math.abs(dx) > 45)
                set((img + (dx < 0 ? 1 : -1) + images.length) % images.length);
            }}
            onPointerMove={(e) => {
              if (e.pointerType === "mouse") {
                const r = e.currentTarget.getBoundingClientRect();
                e.currentTarget.style.setProperty(
                  "--focus",
                  ((e.clientX - r.left) * 100) / r.width +
                    "% " +
                    ((e.clientY - r.top) * 100) / r.height +
                    "%",
                );
              }
            }}
            aria-label="Enlarge photo"
            onClick={() => zoom.current?.showModal()}
          >
            <img key={img} src={images[img]} alt={p.name} />
            <Maximize2 />
          </button>
          <dialog
            className="zoom"
            ref={zoom}
            aria-label={p.name}
            onClick={(e) => {
              if (e.target === zoom.current) zoom.current.close();
            }}
          >
            <button aria-label="Close" onClick={() => zoom.current?.close()}>
              <X />
            </button>
            <img alt={p.name} src={images[img]} />
          </dialog>
        </div>
        <div className="productInfo">
          <div className="between">
            <span className="row">
              <StockLabel stock={p.stock} />
              {p.deal && <mark>Special offer</mark>}
              <small>{p.warranty}-day warranty</small>
            </span>
            <span className="row">
              <Fav p={p} />
              <button
                aria-label="Share"
                onClick={() =>
                  navigator.clipboard
                    .writeText(location.href)
                    .then(() => say("Link copied"))
                }
              >
                <Share2 size={17} />
              </button>
            </span>
          </div>
          <a className="productBrand" href={"/shop?brand=" + enc(p.brand)}>
            {p.brand} <NextSlide size={14} />
          </a>
          <h1>{p.name}</h1>
          <p>{p.details}</p>
          {variants.length > 1 && (
            <div className="variants" aria-label="Product options">
              {variants.map((x: any) => (
                <a
                  key={x.id}
                  aria-current={p.id === x.id ? "page" : undefined}
                  className={x.id === p.id ? "selected" : ""}
                  href={url(x)}
                >
                  {label(x)}
                  {options.filter((o: any) => label(o) === label(x)).length >
                    1 && p.plan?.variantGroup
                    ? " · " + x.id
                    : ""}
                  {!x.stock ? " · Out of stock" : ""}
                </a>
              ))}
            </div>
          )}
          <div className="row">
            <span className="stars">
              {"★".repeat(Math.round(+rating(p)))}
              {"☆".repeat(5 - Math.round(+rating(p)))}
            </span>
            {rating(p)} ({p.reviews.length} Reviews){" "}
            <button
              onClick={() => {
                select(3);
                document.getElementById("tabs")?.scrollIntoView();
              }}
            >
              Write a review
            </button>
          </div>
          {!insured && <Savings p={p} />}
          <div className="detailPrice">
            {money(insured ? covered(p.price) : p.price)}
          </div>
          {!p.stock && (
            <button className="outline" onClick={() => save(p.id)}>
              <Bell />
              {wish.includes(p.id)
                ? "Watching for restock · Remove"
                : "Notify me when available"}
            </button>
          )}
          {p.allowExtension && (
            <label className="coverage">
              <input
                type="checkbox"
                checked={insured}
                onChange={(e) => chooseCover(e.target.checked)}
              />
              <ShieldCheck />
              <span>
                <b>Extend warranty by 3 months</b>
                <small>
                  +30% per unit · {money(covered(p.price) - p.price)}. Extended
                  claims carry a {config.extendedDeduction}% deduction.
                  {!!p.plan?.extraDays && " Replaces the included extension."}
                </small>
              </span>
            </label>
          )}
          {phone && <h3>Key features</h3>}
          {phone &&
            specs.map((s: string, i: number) => {
              const I = [Cpu, Camera, Smartphone, Battery, ShieldCheck][i];
              return (
                <div className="spec" key={i}>
                  <I />
                  {s}
                </div>
              );
            })}
          <div className="trust">
            {[ShieldCheck, RefreshCw, ShieldCheck].map((I, i) => (
              <span key={i}>
                <I />
                {
                  ["100% Genuine Products", "7-Day Returns", "Secure Payments"][
                    i
                  ]
                }
              </span>
            ))}
          </div>
          {!insured && !!p.plan?.extraDays && (
            <p className="policyNote">
              Includes {p.plan.extraDays} extra warranty days after day{" "}
              {p.warranty}. Extended claims carry a {config.extendedDeduction}%
              deduction.
            </p>
          )}
          {!!p.plan?.volumeQty && (
            <p>
              From {p.plan.volumeQty} units ·{" "}
              {money(Math.min(p.price, p.plan.volumePrice))} each
            </p>
          )}
          <p className="eta">
            <Truck size={18} />
            Pickup in Colombo or islandwide delivery in 1–3 days
          </p>
          {p.stock > 0 && !room(p) && (
            <a className="trackParcel" href="/cart">
              All available units are in your cart →
            </a>
          )}
          <div className="purchaseAnchor">
            <div className={pinned ? "buy docked" : "buy"}>
              <strong className="dockTitle">
                {p.name} · {money(insured ? covered(p.price) : p.price)}
              </strong>
              <Counter value={n} max={room(p)} onChange={count} />
              <button
                className="solid"
                disabled={!room(p)}
                onClick={() => change({ [p.id]: n }, false, insured)}
              >
                <ShoppingCart /> Add to Cart
              </button>
              <button
                className="outline"
                disabled={!room(p)}
                onClick={() => change({ [p.id]: n }, true, insured)}
              >
                <Zap /> Buy Now
              </button>
            </div>
          </div>
        </div>
      </div>
      <Discussion key={p.id} product={p.id} user={user} />
      <div className="serviceLinks">
        <a href="/support">
          <Truck size={17} />
          Delivery & pickup
        </a>
        <a href="/account/returns">
          <RefreshCw size={17} />
          Returns
        </a>
        <a href={"/contact?product=" + enc(p.id)}>
          <Headset size={17} />
          Ask about this product
        </a>
      </div>
      <div className="tabs" id="tabs">
        {[
          "Overview",
          "Specification",
          "In the Box",
          "Reviews (" + p.reviews.length + ")",
        ].map((s, i) => (
          <button
            key={s}
            className={tab === i ? "active" : ""}
            onClick={() => select(i)}
          >
            {s}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <div className="overview">
          <div>
            <h2>About this product</h2>
            <p>
              {phone
                ? "The iPhone 16 Pro Max delivers a powerful new leap in performance, camera innovation, and battery life. With the A18 Pro chip, a stunning 6.9-inch Super Retina XDR display, and a premium titanium design, it’s built for what’s next."
                : p.plan?.description || p.details}
            </p>
            {!phone && (
              <dl className="productFacts">
                {[
                  ["Brand", p.brand],
                  ["Product code", p.id],
                  ["Category", p.category],
                  ["Model", p.plan?.model],
                  ["Condition", p.plan?.condition],
                  ["Warranty", p.warranty + " days"],
                ]
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
              </dl>
            )}
          </div>
          {phone && <img src="/overview.webp" />}
        </div>
      ) : tab === 1 ? (
        <div className="panel">
          {specs.map((s: string) => (
            <p key={s}>{s}</p>
          ))}
          <p>
            {[
              p.plan?.description,
              p.plan?.specs,
              p.plan?.variations,
              p.plan?.dimensions,
              p.plan?.weight ? p.plan.weight + " g" : "",
              p.plan?.model,
              p.plan?.condition,
              p.plan?.manufacturer,
              p.plan?.origin,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <b>Warranty · {p.warranty} days</b>
        </div>
      ) : tab === 2 ? (
        <p>
          1 × {p.name}
          {phone ? " · USB-C charging cable · Documentation" : ""}
        </p>
      ) : (
        <div className="panel">
          {p.reviews.map((r: any, i: number) => (
            <p key={i}>
              {r.customer.name} · {r.stars}/5 · {r.text}
              {r.reply && (
                <>
                  <br />
                  <b>Store reply</b> {r.reply}
                </>
              )}
            </p>
          ))}
          {user ? (
            <Form kind="review" extra={{ id: p.id }} submit="Save review">
              <Field name="stars" options={["5", "4", "3", "2", "1"]} />
              <Field name="text" label="Your review" />
            </Form>
          ) : (
            <a href="/login">Sign in to review</a>
          )}
        </div>
      )}
      {phone && (
        <>
          <Heading title="Frequently Bought Together" />
          <div className="bundle" id="bundle">
            {[p, ...extras].map((x) => (
              <label key={x.id} className="panel row">
                <img src={productPhoto(x)} />
                <span>
                  {x !== p && (
                    <input
                      type="checkbox"
                      checked={bundle.includes(x.id)}
                      onChange={(e) =>
                        choose(
                          e.target.checked
                            ? [...bundle, x.id]
                            : bundle.filter((i) => i !== x.id),
                        )
                      }
                    />
                  )}{" "}
                  {x.name}
                  <b>{money(x.price)}</b>
                </span>
              </label>
            ))}
            <div>
              Bundle Price
              <h3>
                {money(
                  p.price +
                    extras.reduce(
                      (a: number, x: any) =>
                        a + (bundle.includes(x.id) ? x.price : 0),
                      0,
                    ),
                )}
              </h3>
              <button
                className="solid"
                onClick={() =>
                  change(
                    Object.fromEntries([p.id, ...bundle].map((id) => [id, 1])),
                  )
                }
              >
                Add Bundle to Cart
              </button>
            </div>
          </div>
        </>
      )}
      <Section
        title="Related products"
        link={"/shop?category=" + enc(p.category)}
        items={products.filter(
          (x: any) => x.category === p.category && x.id !== p.id,
        )}
      />
      <Section
        title="Recently viewed"
        items={history
          .map((id) => products.find((x: any) => x.id === id))
          .filter(Boolean)}
      />
    </div>
  );
}
function Footer() {
  const [expanded, open] = useState("");

  const { config, say, path, content } = useShop();
  return (
    <footer>
      {path === "/" && (
        <div className="wash">
          <div className="wrap">
            <div className="reasons">
              <div>
                <h2>Why Shop with</h2>
                <Logo />
              </div>
              {[BadgeCheck, Truck, Package, ShieldCheck, Headset].map(
                (I, i) => (
                  <div key={i}>
                    <I />
                    <b>
                      {
                        [
                          "100% Genuine Products",
                          "Fast Delivery Service",
                          "Islandwide Shipping",
                          "Secure Payments",
                          "Trusted Support",
                        ][i]
                      }
                    </b>
                    <small>
                      {
                        [
                          "Official products with warranty",
                          "Receive your order within 1–3 days",
                          "We deliver everywhere in Sri Lanka",
                          "Multiple safe payment options",
                          "Friendly, local customer support",
                        ][i]
                      }
                    </small>
                  </div>
                ),
              )}
            </div>
            <form
              className="newsletter"
              onSubmit={async (e) => {
                e.preventDefault();
                const el = e.currentTarget;
                const r = await action("subscribe", { email: el.email.value });
                say(r.error || "You’re subscribed");
                el.reset();
              }}
            >
              <Mail />
              <div>
                <h2>Stay Updated</h2>Get the latest deals, new arrivals, and
                exclusive offers.
              </div>
              <div>
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="Enter your email address"
                />
                <button>
                  Subscribe <ArrowRight />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <div className="wrap">
        <div className="links">
          <div>
            <Logo />
            <p>
              {content.find((x: any) => x.key === "footer")?.copy ||
                "Your trusted destination for mobile phones and accessories in Colombo. Genuine products, great prices, and reliable service."}
            </p>
            {content.some((x: any) => x.key?.startsWith("blog-")) && (
              <a href="/blog">Blog</a>
            )}
          </div>
          {[
            ["Shop", "Mobile Phones", "Accessories", "Deals", "New Arrivals"],
            [
              "Help & Support",
              "Contact Us",
              "Track Your Order",
              "Returns & Exchanges",
              "Warranty",
              "FAQs",
            ],
            [
              "About",
              "About Xmart",
              "Wholesale",
              "Terms & Conditions",
              "Privacy Policy",
            ],
          ].map(([s, ...list], i) => (
            <div key={s}>
              <button
                className="footerToggle"
                aria-expanded={expanded === s}
                onClick={() => open(expanded === s ? "" : s)}
              >
                {s}
                <ChevronDown size={16} />
              </button>
              <b className="footerLabel">{s}</b>
              {list.map((l, j) => (
                <a
                  key={l}
                  href={
                    i === 0
                      ? [
                          "/shop?category=Mobile%20Phones",
                          "/categories",
                          "/deals",
                          "/shop?view=new",
                        ][j]
                      : i === 1
                        ? [
                            "/contact",
                            "/account/orders",
                            "/account/returns",
                            "/warranty",
                            "/faq",
                          ][j]
                        : [
                            "/about",
                            "/wholesale/register",
                            "/terms",
                            "/privacy",
                          ][j]
                  }
                >
                  {l}
                </a>
              ))}
            </div>
          ))}
          <div>
            <b>Visit our branches</b>
            <BranchList />
            <a href={"tel:" + config.phone}>{config.phone}</a>
            <a href={"mailto:" + config.email}>{config.email}</a>
          </div>
        </div>
        <InfoLinks footer />
        <div className="copyright between">
          © All Rights Reserved. Designed & Developed By Risfath Ahamed
          <a href="/photography/credits.html">Photo credits</a>
          <span>Cash · COD · Bank Transfer</span>
        </div>
      </div>
    </footer>
  );
}
function Field({
  name,
  label,
  options,
  type = "text",
  optional = false,
  value,
  wide,
  ...props
}: any) {
  const [issue, validate] = useState("");
  const [shown, toggle] = useState(false),
    [input, set] = useState(value || "");
  const common = {
    name,
    required: !optional,
    "aria-invalid": issue ? true : undefined,
    onInvalid: (e: any) => validate(e.currentTarget.validationMessage),
    onInputCapture: (e: any) => {
      if (issue) validate(e.currentTarget.validationMessage);
    },
    defaultValue: value,
    ...(name === "nic"
      ? {
          pattern: "[0-9]{9}[VvXx]|[0-9]{12}",
          title: "9 digits and V or X, or 12 digits",
        }
      : {}),
    ...props,
  };
  return (
    <label className={"field " + (wide ? "wide" : "")}>
      {label || name.replace(/^./, (s: string) => s.toUpperCase())}
      {!optional && <em> *</em>}
      {options ? (
        <select {...common}>
          <option value="">Select {label || name}</option>
          {options.map((o: any) => (
            <option key={o.id ?? o} value={o.id ?? o}>
              {o.name ?? o}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...common}
          type={shown ? "text" : type}
          minLength={type === "password" ? 10 : undefined}
          onInput={(e) => set(e.currentTarget.value)}
        />
      )}
      {type === "password" && (
        <button
          type="button"
          aria-label="Show password"
          onClick={() => toggle(!shown)}
        >
          <Eye size={17} />
        </button>
      )}
      {issue && (
        <small role="alert" className="error">
          {issue}
        </small>
      )}
      {type === "tel" && <small>{Math.max(0, input.length - 3)}/9</small>}
    </label>
  );
}
function Form({
  kind,
  extra,
  children,
  submit,
  done,
  step = 0,
  lastStep = 3,
  advance,
}: any) {
  const [err, error] = useState(""),
    [busy, set] = useState(false);
  return (
    <form
      className="fields"
      noValidate={!!advance}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        if (advance) {
          const form = e.currentTarget;
          const current = form.querySelector("fieldset:not([hidden])")!;
          const invalid = current.querySelector<HTMLInputElement>(
            "input:invalid,select:invalid",
          );
          error("");
          if (invalid) {
            if (invalid.type === "file") {
              error("Upload a BR certificate before continuing.");
              current
                .querySelector<HTMLButtonElement>(".upload button")
                ?.focus();
            } else invalid.reportValidity();
            return;
          }
          if (step < lastStep) {
            advance(step + 1);
            return;
          }
          if (
            form.elements.namedItem("password") &&
            (form.elements.namedItem("password") as HTMLInputElement).value !==
              (form.elements.namedItem("confirm") as HTMLInputElement).value
          ) {
            error("The passwords don’t match.");
            return;
          }
        }
        set(true);
        error("");
        const fd = new FormData(e.currentTarget),
          d: any = Object.fromEntries(fd),
          upload = new FormData();
        if (d.file) {
          upload.set("file", d.file);
          delete d.file;
        }
        try {
          const r = await action(kind, { ...d, ...extra }, upload);
          if (r.error) error(r.error);
          else if (done) {
            if (advance && lastStep === 3)
              sessionStorage.setItem(
                "flash",
                "Wholesale application submitted",
              );
            else if (kind === "profile")
              sessionStorage.setItem("flash", "Profile saved");
            done(r);
          } else {
            if (r.message) sessionStorage.setItem("flash", r.message);
            location.reload();
          }
        } catch {
          error("Unable to save. Check the connection and file size.");
        } finally {
          set(false);
        }
      }}
    >
      {children}
      {err && (
        <p role="alert" className="error wide">
          {err}
        </p>
      )}
      {advance && step > 0 && (
        <button
          type="button"
          className="outline"
          disabled={busy}
          onClick={() => {
            error("");
            advance(step - 1);
          }}
        >
          <ArrowLeft /> Back
        </button>
      )}
      <button
        disabled={busy}
        className={advance && step > 0 ? "solid" : "solid wide"}
      >
        {busy ? "Please wait…" : submit}
        <ArrowRight />
      </button>
    </form>
  );
}
function Login({ area = "" }) {
  const { query } = useShop();
  const [challenge, request] = useState(false);
  return (
    <div className={area ? "auth" : "auth customerAuth"}>
      <div className="panel">
        {area ? (
          <>
            <Logo />
            <Theme />
          </>
        ) : (
          <div className="authMark">
            <UserRound />
          </div>
        )}
        <h1>
          {area
            ? area === "pos"
              ? "Sales terminal"
              : "Administration"
            : "Welcome back"}
        </h1>
        <p>
          {area
            ? "Sign in with your staff account."
            : query.next === "/checkout"
              ? "Your bag is saved. Sign in to choose delivery and payment."
              : "Track your orders, manage returns and find your saved products."}
        </p>
        <Form
          kind="login"
          extra={{ area }}
          submit={challenge ? "Verify and sign in" : "Sign In"}
          done={(r: any) =>
            r.challenge
              ? request(true)
              : go(
                  r.landing ??
                    (area
                      ? "/" +
                        area +
                        (area === "pos" && r.workspace && r.workspace !== "home"
                          ? "/" + r.workspace
                          : "")
                      : typeof query.next === "string" &&
                          /^\/(checkout|warranty(?:\?id=[\w-]+)?|invoice\/[\w-]+)$/.test(
                            query.next,
                          )
                        ? query.next
                        : "/account"),
                )
          }
        >
          <Field wide name="email" label="Email or mobile number" />
          <Field wide name="password" type="password" />
          {challenge && (
            <Field
              wide
              name="otp"
              label="Code sent to your email"
              autoComplete="one-time-code"
            />
          )}
        </Form>
        {!area && (
          <>
            <a href="/forgot-password">Forgot password?</a>
            <a href="/register">Create your retail account</a>
            <a href="/wholesale/register">Apply for a wholesale account</a>
          </>
        )}
      </div>
    </div>
  );
}
const phoneProps = {
  type: "tel",
  pattern: "[+]94[0-9]{9}",
  value: "+94",
  maxLength: 12,
};
function Recap() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const form = ref.current!.closest("form")!;
    const fd = new FormData(form);
    ref.current!.textContent = ["business", "br", "email", "city", "interests"]
      .map((k) => fd.get(k))
      .filter(Boolean)
      .join(" · ");
  }, []);
  return <div className="wide recap" ref={ref} />;
}
function Register() {
  const { path, user } = useShop(),
    wh = path.includes("wholesale"),
    upgrade = wh && user;
  const [same, set] = useState(true);
  const [step, setStep] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  function advance(n: number) {
    setStep(n);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "start" });
    });
  }
  const steps = [
    "Business information",
    "Contact person",
    "Registration document",
    upgrade ? "Review application" : "Account security",
  ];
  return (
    <div className={wh ? "registration trade" : "registration"}>
      <div className="wrap split">
        <div className="pitch">
          <Crumb>{wh ? "Wholesale" : "Retail"} › Register</Crumb>
          <mark>{wh ? "WHOLESALE PARTNERSHIP" : "XMART COLOMBO"}</mark>
          <h1>
            {wh ? "Partner with" : "Welcome to"}
            <br />
            <em>XMART Colombo</em>
          </h1>
          <p>
            {wh
              ? "Register your business and get access to exclusive wholesale pricing, bulk orders, and dedicated support."
              : "Save your favourites, manage delivery addresses and track your orders."}
          </p>
          {[Tag, Package, ShieldCheck, Headset].map((I, i) => (
            <div className="perk" key={i}>
              <I />
              <b>
                {
                  [
                    wh ? "Wholesale Pricing" : "Special Offers",
                    wh ? "Bulk Discounts" : "Order Tracking",
                    "Genuine Products",
                    "Dedicated Support",
                  ][i]
                }
              </b>
            </div>
          ))}
          <div className="panel">
            <h3>{wh ? "How approval works" : "How it works"}</h3>
            <div className="between">
              {[ClipboardList, ShieldCheck, BadgeCheck, ShoppingCart].map(
                (I, i) => (
                  <div key={i}>
                    <I />
                    {
                      (wh
                        ? [
                            "Register",
                            "We Review",
                            "Get Approved",
                            "Start Ordering",
                          ]
                        : ["Register", "Sign In", "Shop", "Checkout"])[i]
                    }
                  </div>
                ),
              )}
            </div>
            {wh && (
              <p>
                We review your registration. Sign in after approval to see trade
                prices and statements. Credit terms require a separate check.
                <br />
                <b>How trade pricing works</b>
                <br />
                Trade prices apply from the first unit. Volume discounts appear
                on eligible orders.
              </p>
            )}
          </div>
        </div>
        <div className="panel">
          {wh ? (
            upgrade && user.role !== "Retail" ? (
              <h2>Wholesale account</h2>
            ) : (
              <div className="progressTrade">
                <div className="between">
                  <strong>Apply for a wholesale account</strong>
                  <small>Step {step + 1} of 4</small>
                </div>
                <div className="trackTrade">
                  {steps.map((s, i) => (
                    <span key={s} data-filled={step >= i} />
                  ))}
                </div>
                <h2 ref={heading} tabIndex={-1}>
                  {steps[step]}
                </h2>
                <p>
                  {
                    [
                      "Tell us about your business and where it operates.",
                      upgrade
                        ? "Confirm your existing account details."
                        : "Who should we contact about this application?",
                      "Upload your BR certificate. We never share your details.",
                      upgrade
                        ? "Check your details before submitting."
                        : "Create a password for your wholesale account.",
                    ][step]
                  }
                </p>
              </div>
            )
          ) : (
            <>
              <div className="progressTrade">
                <div className="between">
                  <strong>Create your retail account</strong>
                  <small>Step {step + 1} of 3</small>
                </div>
                <div className="trackTrade">
                  {[0, 1, 2].map((i) => (
                    <span key={i} data-filled={i <= step} />
                  ))}
                </div>
                <h2 ref={heading} tabIndex={-1}>
                  {["Personal", "Delivery", "Security"][step]}
                </h2>
              </div>
              <p>We never share your details.</p>
            </>
          )}
          {upgrade && user.role !== "Retail" ? (
            <a href="/account/wholesale">
              Account status ·{" "}
              {user.role === "Pending" ? "Awaiting approval" : user.role}
            </a>
          ) : (
            <Form
              kind={upgrade ? "upgrade" : "register"}
              step={step}
              advance={advance}
              lastStep={wh ? 3 : 2}
              submit={
                wh
                  ? step < 3
                    ? "Continue"
                    : "Submit Wholesale Application"
                  : step < 2
                    ? "Continue"
                    : "Create account"
              }
              done={() =>
                go(
                  localStorage.getItem("cart-guest") &&
                    localStorage.getItem("cart-guest") !== "{}"
                    ? "/checkout"
                    : "/account",
                )
              }
            >
              {wh && (
                <>
                  <fieldset hidden={step !== 0}>
                    <Field name="business" label="Business name" />
                    <Field
                      name="type"
                      label="Business type"
                      options={[
                        "Retailer",
                        "Distributor",
                        "Repair shop",
                        "Other",
                      ]}
                    />
                    <Field name="br" label="Business registration no." />
                    <Field name="tax" label="VAT / TIN (optional)" optional />
                    <Field name="address" wide label="Business address" />
                    <Field name="city" />
                    <Field name="district" options={districts} />
                  </fieldset>
                </>
              )}
              <fieldset hidden={step !== (wh ? 1 : 0)}>
                {upgrade ? (
                  <div className="wide panel">
                    <b>{user.name}</b>
                    <p>
                      {user.email} · {user.phone}
                    </p>
                    <a href="/account/edit" target="_blank">
                      Edit profile in a new tab
                    </a>
                  </div>
                ) : (
                  <>
                    <Field name="first" label="First name" />
                    <Field name="last" label="Last name" />
                    <Field
                      name="nic"
                      label={wh ? "NIC" : "NIC (optional)"}
                      optional={!wh}
                    />
                    <Field name="email" type="email" />
                    <Field name="phone" {...phoneProps} />
                    <Field name="whatsapp" {...phoneProps} />
                  </>
                )}
              </fieldset>
              <fieldset hidden={step !== (wh ? 2 : 1)}>
                {wh ? (
                  <Certificate />
                ) : (
                  <>
                    <Field
                      name="address"
                      wide
                      label="House number, street and landmark"
                    />
                    <Field name="city" />
                    <Field name="district" options={districts} />
                  </>
                )}
                {!wh && (
                  <>
                    <Field
                      name="postal"
                      label="Postal code (optional)"
                      optional
                      pattern="[0-9]{5}"
                    />
                    <label className="wide">
                      <input
                        type="checkbox"
                        checked={same}
                        onChange={() => set(!same)}
                      />{" "}
                      My billing address is the same as my delivery address
                    </label>
                    {!same && (
                      <Field wide name="billing" label="Residential address" />
                    )}
                  </>
                )}
                {wh && (
                  <>
                    <Field
                      name="interests"
                      label="Interested product categories"
                      options={[...cats, "All categories"]}
                    />
                    <Field
                      optional
                      name="volume"
                      label="Estimated monthly units"
                      type="number"
                      min="1"
                    />
                  </>
                )}
              </fieldset>
              <fieldset hidden={step !== (wh ? 3 : 2)}>
                {wh && step === 3 && <Recap />}
                {!upgrade && (
                  <>
                    <Field
                      name="password"
                      type="password"
                      placeholder="Minimum 10 characters"
                    />
                    <Field
                      name="confirm"
                      type="password"
                      label="Confirm password"
                    />
                  </>
                )}
                <label className="wide">
                  <input required type="checkbox" /> I agree to the{" "}
                  <a href="/terms">Terms & Conditions</a> and{" "}
                  <a href="/privacy">Privacy Policy</a>
                </label>
              </fieldset>
            </Form>
          )}
          <p>
            {wh ? "Already approved?" : "Already have an account?"}{" "}
            <a href="/login">Sign In</a> ·{" "}
            <a href={wh ? "/register" : "/wholesale/register"}>
              {wh ? "Retail account" : "Wholesale"}
            </a>{" "}
            · <a href="/">Back to store</a>
          </p>
        </div>
      </div>
    </div>
  );
}
function Checkout({ buyer }: any) {
  const { parcels = [] } = useShop();
  const {
    cart,
    products,
    change,
    room,
    path,
    ready,
    user,
    keyName,
    pos,
    config,
  } = useShop();
  const { save, wish, enabled, ownPoints, banks, extensions, cover, openBag } =
    useShop();
  const { services, zones } = useShop();
  const couriers = services.filter((c: any) => c.active);
  const [quoting, refreshQuote] = useState(false);
  const profile = user?.profile || {};
  const primary = profile.address ? fullAddress(profile) : "";
  const [step, next] = useState(0),
    [coupon, set] = useState(""),
    [quote, total] = useState<any>({}),
    [busy, wait] = useState(false),
    [error, msg] = useState("");
  const deliveryOptions = config.deliveryMethods
    .split(",")
    .map((s: string) => s.trim())
    .filter((s: string) => s !== "Courier" || couriers.length);
  const payments: string[] = (pos ? config.posPayments : config.onlinePayments)
    .split(",")
    .map((s: string) => s.trim())
    .filter(
      (m: string) =>
        (m !== "PayHere" || enabled.card) &&
        (m !== "Credit" ||
          ["Wholesale", "Dealer"].includes((buyer || user)?.role)),
    );
  const [d, update] = useState<any>({
    name: buyer?.name || user?.name,
    phone: buyer?.phone || user?.phone,
    address: pos ? "" : primary,
    district: pos ? "" : profile.district || "",
    bankId: banks[0]?.id || "",
    delivery: deliveryOptions[0],
    courier: couriers[0]?.name || "",
    payment:
      !pos && payments.includes(user?.profile.payment)
        ? user.profile.payment
        : payments[0],
    coupon: "",
    accept: false,
  });
  useEffect(() => {
    if (!pos) {
      const code = sessionStorage.getItem("coupon") || "";
      set(code);
      update((prev: any) => ({ ...prev, coupon: code }));
    }
  }, []);
  const file = useRef<File | null>(null);
  const items = products.filter((p: any) => cart[p.id]);
  useEffect(() => {
    if (buyer)
      update((prev: any) => ({
        ...prev,
        name: buyer.name,
        phone: buyer.phone,
      }));
  }, [buyer?.id]);
  const input = {
    ...d,
    cart,
    pos,
    buyer: buyer?.id,
    extensions: Object.fromEntries(
      items
        .filter((p: any) => p.allowExtension && extensions[p.id])
        .map((p: any) => [p.id, true]),
    ),
    city: "",
    district: d.district,
    postal: "",
  };
  useEffect(() => {
    let current = true;
    if (items.length) {
      refreshQuote(true);
      action("quote", input)
        .then((r) => {
          if (current) total(r);
        })
        .catch(() => {
          if (current)
            total({ error: "Unable to update charges. Refresh to retry." });
        })
        .finally(() => {
          if (current) refreshQuote(false);
        });
    }
    return () => {
      current = false;
    };
  }, [
    cart,
    extensions,
    items.map((p: any) => p.id + ":" + p.stock + ":" + p.allowExtension).join(),
    d.courier,
    d.district,
    d.coupon,
    d.points,
    d.delivery,
    d.address,
    d.combine,
    d.customerPays,
    d.payment,
    d.shopPays,
    buyer?.id,
  ]);
  if (!ready)
    return <div role="status" className="skeleton" aria-label="Loading cart" />;
  if (!items.length)
    return pos ? (
      <div className="panel empty">
        <ShoppingCart />
        <h3>Start a new bill</h3>
        <p>Choose a customer and scan or select a product.</p>
      </div>
    ) : (
      <div className="wrap emptyShop">
        <Empty text="Your cart is empty" />
        <PersonalShelf />
      </div>
    );
  const addressPatch = (address: string) => ({
    address,
    ...(zones.length
      ? {
          district:
            deliveryAddresses(profile).find((a) => fullAddress(a) === address)
              ?.district ||
            districts.find((x) =>
              address
                .toLowerCase()
                .split(/[,\n]/)
                .some((s) => s.trim() === x.toLowerCase()),
            ) ||
            "",
        }
      : {}),
  });
  const field = (name: string) => (e: any) =>
    update({
      ...d,
      ...(name === "address"
        ? addressPatch(e.target.value)
        : { [name]: e.target.value }),
    });
  const full = path === "/checkout" || pos,
    stages = [
      "Contact",
      "Address",
      "Delivery",
      "Payment",
      "Review",
      "Confirmation",
    ];
  async function submit(e: any) {
    e.preventDefault();
    msg("");
    if (!pos && step < 4) {
      next(step + 1);
      document.getElementById("bill")?.scrollIntoView({ block: "start" });
      return;
    }
    wait(true);
    const fd = new FormData();
    if (file.current) fd.set("file", file.current);
    try {
      const r = await action(
        "order",
        {
          ...input,
          quotedDelivery: quote.delivery,
          quotedTotal: quote.total,
        },
        fd,
      );
      if (r.error) msg(r.error);
      else {
        localStorage.removeItem(keyName);
        localStorage.removeItem(keyName + "-cover");
        if (!pos) sessionStorage.removeItem("coupon");
        if (r.gateway) {
          const el = document.createElement("form");
          el.method = "post";
          el.action = r.gateway.url;
          for (const [name, value] of Object.entries(r.gateway.fields)) {
            const input = document.createElement("input");
            input.type = "hidden";
            input.name = name;
            input.value = String(value);
            el.append(input);
          }
          document.body.append(el);
          el.submit();
          return;
        }
        go("/invoice/" + r.id + "?success=1");
      }
    } catch {
      msg("Could not confirm the order. Check order history before retrying.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className={pos ? "" : "wrap"}>
      {!pos && (
        <Crumb>
          <a href="/cart">Shopping cart</a>
          {full && " › Checkout"}
        </Crumb>
      )}
      <Heading title={pos ? "New bill" : full ? "Checkout" : "Shopping cart"} />
      <div className={pos ? "" : "checkout"}>
        <div>
          <div className="panel">
            {items.map((p: any) => (
              <div
                className={pos ? "cartline" : "cartline customerLine"}
                key={p.id}
              >
                <img src={productPhoto(p)} />
                <div>
                  <a href={url(p)}>
                    <b>{p.name}</b>
                  </a>
                  {p.plan?.variantGroup && (
                    <small>
                      {p.plan.variations} · {p.id}
                    </small>
                  )}
                  <small>{p.details}</small>
                  <small>{money(quote.units?.[p.id] ?? p.price)} each</small>
                  {!pos && p.allowExtension && (
                    <label className="cartCover">
                      <input
                        type="checkbox"
                        checked={!!extensions[p.id]}
                        onChange={(e) => cover(p.id, e.target.checked)}
                      />
                      3 months extra cover (+30%)
                    </label>
                  )}
                </div>
                <Counter
                  editable={!pos}
                  name={p.name}
                  max={cart[p.id] + room(p)}
                  value={cart[p.id]}
                  onChange={(n: number) => change({ [p.id]: n - cart[p.id] })}
                />
                <button
                  className="removeLine"
                  aria-label={"Remove " + p.name}
                  title="Remove item"
                  onClick={(e) => {
                    if (confirm("Remove " + p.name + " from this cart?")) {
                      const row = e.currentTarget.closest(".cartline")!;
                      if (
                        !pos &&
                        !matchMedia("(prefers-reduced-motion: reduce)").matches
                      ) {
                        const ghost = row.cloneNode(true) as HTMLElement;
                        ghost.inert = true;
                        const r = row.getBoundingClientRect();
                        Object.assign(ghost.style, {
                          position: "fixed",
                          left: r.left + "px",
                          top: r.top + "px",
                          width: r.width + "px",
                          pointerEvents: "none",
                        });
                        document.body.append(ghost);
                        ghost.animate(
                          [
                            { opacity: 1 },
                            { transform: "translateX(24px)", opacity: 0 },
                          ],
                          { duration: 160 },
                        ).onfinish = () => ghost.remove();
                      }
                      change({ [p.id]: -cart[p.id] });
                    }
                  }}
                >
                  <Trash2 size={18} />
                </button>
                {!full && (
                  <button
                    className="later"
                    onClick={() => {
                      if (!wish.includes(p.id)) save(p.id);
                      change({ [p.id]: -cart[p.id] });
                    }}
                  >
                    Save for later
                  </button>
                )}
              </div>
            ))}
          </div>
          {!full && (
            <a className="backshop" href="/shop">
              <ArrowLeft size={16} />
              Continue shopping
            </a>
          )}
          {full && (
            <form id="bill" onSubmit={submit} className="panel">
              {!pos && (
                <div
                  className="steps"
                  style={
                    {
                      "--progress": String((step + 1) / stages.length),
                    } as React.CSSProperties
                  }
                >
                  {stages.map((s, i) => (
                    <button
                      type="button"
                      key={s}
                      disabled={i > step}
                      onClick={() => next(i)}
                      className={step === i ? "active" : ""}
                    >
                      {i + 1}. {s}
                    </button>
                  ))}
                </div>
              )}
              {!pos && (
                <progress
                  className="checkoutProgress"
                  aria-label="Checkout progress"
                  value={step + 1}
                  max={stages.length}
                />
              )}
              <div key={step} className="stack">
                {(pos || step === 0) && (
                  <>
                    {!pos && parcels.length > 0 && (
                      <label className="proofCard">
                        Combine with an existing parcel?
                        <select
                          value={d.combine || ""}
                          onChange={(e) => {
                            const p = parcels.find(
                              (o: any) => o.id === e.target.value,
                            );
                            update({
                              ...d,
                              combine: p?.id || "",
                              ...(p
                                ? {
                                    address: p.address,
                                    district: p.district,
                                    courier: p.courier,
                                    delivery: "Courier",
                                    customerPays: false,
                                  }
                                : {}),
                            });
                          }}
                        >
                          <option value="">Send separately</option>
                          {parcels.map((p: any) => (
                            <option key={p.id} value={p.id}>
                              {p.id} · {p.courier} · {p.address}
                            </option>
                          ))}
                        </select>
                        <small>
                          Use the same address and courier to avoid another
                          delivery fee. Packing still applies.
                        </small>
                      </label>
                    )}
                    <label>
                      Full name
                      <input
                        required
                        value={d.name || ""}
                        onChange={field("name")}
                      />
                    </label>
                    <label>
                      Phone
                      <input
                        required
                        type="tel"
                        pattern="[+]94[0-9]{9}"
                        title="Use +94 and nine digits"
                        value={d.phone || ""}
                        onChange={field("phone")}
                      />
                    </label>
                  </>
                )}
                {!pos && step === 1 && (
                  <>
                    <h3>Delivery address</h3>
                    {[primary, ...(user?.profile.addresses || [])]
                      .filter(Boolean)
                      .map((s: string) => (
                        <button
                          key={s}
                          type="button"
                          className={s === d.address ? "outline" : "panel"}
                          onClick={() => update({ ...d, ...addressPatch(s) })}
                        >
                          <MapPin size={18} />
                          {s}
                        </button>
                      ))}
                    <button
                      type="button"
                      className="newAddress"
                      onClick={() => {
                        update({ ...d, ...addressPatch("") });
                        document.getElementById("shipTo")?.focus();
                      }}
                    >
                      + Use a new address
                    </button>
                    <label>
                      Street, city, district and postal code
                      <textarea
                        id="shipTo"
                        rows={3}
                        value={d.address}
                        onChange={field("address")}
                        placeholder="House number, street, city, district"
                      />
                    </label>
                    <small>For collection, you can skip this step.</small>
                  </>
                )}
                {(pos || step === 2) && (
                  <>
                    <label>
                      Delivery
                      <select value={d.delivery} onChange={field("delivery")}>
                        {deliveryOptions.map((m: string) => (
                          <option key={m}>{m}</option>
                        ))}
                      </select>
                    </label>
                    {d.delivery !== "Pickup" && (
                      <>
                        <label>
                          Delivery address
                          <input
                            list="addresses"
                            required
                            value={d.address}
                            onChange={field("address")}
                          />
                        </label>
                        {zones.length > 0 && (
                          <label>
                            Delivery district
                            <select
                              required
                              value={d.district}
                              onChange={field("district")}
                            >
                              <option value="">Choose district</option>
                              {districts.map((x) => (
                                <option key={x}>{x}</option>
                              ))}
                            </select>
                          </label>
                        )}
                        {d.delivery === "Courier" && (
                          <fieldset className="courierGrid">
                            <legend>Choose a courier</legend>
                            {couriers.map(({ name: s, logo, charge }: any) => (
                              <label className="serviceChoice" key={s}>
                                <input
                                  type="radio"
                                  name="courier"
                                  value={s}
                                  checked={d.courier === s}
                                  onChange={field("courier")}
                                />
                                <CourierMark name={s} logo={logo} />
                                <span>
                                  {s}
                                  <small>
                                    {money(
                                      districtRate(
                                        zones,
                                        d.district,
                                        s,
                                        charge,
                                      ),
                                    )}
                                  </small>
                                </span>
                              </label>
                            ))}
                          </fieldset>
                        )}
                        {!pos && d.delivery === "Courier" && !d.combine && (
                          <label>
                            <input
                              type="checkbox"
                              checked={!!d.customerPays}
                              onChange={(e) =>
                                update({ ...d, customerPays: e.target.checked })
                              }
                            />{" "}
                            Pay the courier directly on delivery
                          </label>
                        )}
                        <datalist id="addresses">
                          {[primary, ...(user?.profile.addresses || [])].map(
                            (s, i) => (
                              <option key={i}>{s}</option>
                            ),
                          )}
                        </datalist>
                        {pos && (
                          <label>
                            <input
                              type="checkbox"
                              checked={!!d.shopPays}
                              onChange={(e) =>
                                update({ ...d, shopPays: e.target.checked })
                              }
                            />
                            Shop pays for delivery
                          </label>
                        )}
                      </>
                    )}
                  </>
                )}
                {(pos || step === 3) && (
                  <>
                    <label>
                      Payment
                      <select value={d.payment} onChange={field("payment")}>
                        {payments.map((m) => (
                          <option key={m} value={m}>
                            {m === "PayHere" ? "Card via PayHere" : m}
                          </option>
                        ))}
                      </select>
                    </label>
                    {pos && d.payment === "Split" && (
                      <label>
                        Cash amount
                        <input
                          required
                          type="number"
                          min="0.01"
                          step=".01"
                          value={d.cash || ""}
                          onChange={field("cash")}
                        />
                        Card amount {money(quote.total - Number(d.cash || 0))}
                      </label>
                    )}
                    {pos && ["Split", "Card terminal"].includes(d.payment) && (
                      <label>
                        Card terminal reference
                        <input
                          required
                          value={d.reference || ""}
                          onChange={field("reference")}
                        />
                      </label>
                    )}
                    {["Cash", "COD"].includes(d.payment) && (
                      <p className="cashInstructions">
                        {d.payment === "COD" ? config.codNote : config.cashNote}
                      </p>
                    )}
                    {d.payment === "Bank Transfer" && (
                      <section className="stack depositTiles">
                        <h3>Deposit account</h3>
                        {banks.map((b: any) => (
                          <label key={b.id} className="serviceChoice">
                            <input
                              type="radio"
                              name="bankId"
                              checked={d.bankId === b.id}
                              value={b.id}
                              onChange={field("bankId")}
                            />
                            <BankInfo bank={b.data} />
                          </label>
                        ))}
                        {!banks.length && (
                          <p>
                            No bank account is listed yet. Contact{" "}
                            {config.phone} for transfer instructions before
                            sending payment.
                          </p>
                        )}
                        {!pos && (
                          <small>
                            Place your order first, then upload the payment slip
                            on your invoice or in My Orders.
                          </small>
                        )}
                      </section>
                    )}
                    {pos && d.payment === "Bank Transfer" && (
                      <label>
                        Bank slip · up to 5 MB
                        <input
                          type="file"
                          required={!file.current}
                          onChange={(e) =>
                            (file.current = e.target.files?.[0] || null)
                          }
                        />
                      </label>
                    )}
                  </>
                )}
                {(pos || step === 4) && (
                  <>
                    <div className="reviewBill">
                      <h3>Confirm your order</h3>
                      <div>
                        <b>{d.name}</b> · {d.phone}
                      </div>
                      <div>
                        <b>
                          {d.delivery === "Pickup"
                            ? "Store pickup"
                            : d.delivery === "Courier"
                              ? d.courier
                              : d.delivery}
                        </b>
                        <p>
                          {d.delivery === "Pickup" ? config.address : d.address}
                          {d.delivery === "Courier" && d.combine && (
                            <small>
                              Pack with {d.combine} · No extra courier fee
                            </small>
                          )}
                          {d.delivery === "Courier" &&
                            !d.combine &&
                            d.customerPays && (
                              <small>
                                Pay the courier separately on delivery
                              </small>
                            )}
                          {d.delivery !== "Pickup" && zones.length > 0 && (
                            <small>Delivery district · {d.district}</small>
                          )}
                        </p>
                      </div>
                      {!pos && (
                        <button type="button" onClick={() => next(1)}>
                          Edit address
                        </button>
                      )}
                      <div>
                        <b>{d.payment}</b>
                        {!pos && d.payment === "Bank Transfer" && (
                          <BankInfo
                            bank={
                              banks.find((b: any) => b.id === d.bankId)?.data
                            }
                          />
                        )}
                      </div>
                      {items.map((p: any) => (
                        <div className="between" key={p.id}>
                          <span>
                            {cart[p.id]} × {p.name}
                            {p.allowExtension && extensions[p.id]
                              ? " · +3 months"
                              : ""}
                          </span>
                          <b>
                            {money(
                              cart[p.id] * (quote.units?.[p.id] ?? p.price),
                            )}
                          </b>
                        </div>
                      ))}
                      <div className="between">
                        <b>Total including charges</b>
                        <b>{money(quote.total || 0)}</b>
                      </div>
                    </div>
                    <label>
                      <input
                        type="checkbox"
                        required
                        checked={d.accept}
                        onChange={(e) =>
                          update({ ...d, accept: e.target.checked })
                        }
                      />
                      I confirm my delivery details and accept the terms of sale
                      and return policy.
                    </label>
                  </>
                )}
              </div>
            </form>
          )}
        </div>
        <div className="panel stack">
          <h2>Order summary</h2>
          {!pos && !full && !user && (
            <p className="loginHint">
              <ShieldCheck size={18} /> Sign in to check out. Your cart will be
              saved.
            </p>
          )}
          {!full && (
            <button onClick={() => openBag(true)} className="outline">
              Quick cart view
            </button>
          )}
          {!pos && full && ownPoints > 0 && config.pointValue > 0 && (
            <label className="field">
              Redeem points · {ownPoints} available
              <input
                aria-label="Redeem points"
                type="number"
                min="0"
                max={ownPoints}
                value={d.points || ""}
                placeholder="0"
                onChange={(e) => update({ ...d, points: e.target.value })}
              />
              <small>
                {money(config.pointValue)} per point · up to{" "}
                {config.redeemLimit}%
              </small>
            </label>
          )}
          <div className="row">
            <input
              placeholder="Coupon code"
              aria-label="Coupon code"
              value={coupon}
              onChange={(e) => set(e.target.value)}
            />
            <button
              className="outline"
              onClick={() => {
                if (!pos) sessionStorage.setItem("coupon", coupon);
                update({ ...d, coupon });
              }}
            >
              {d.coupon ? "Update" : "Apply"}
            </button>
          </div>
          {quote.error ? (
            <p className="error">{quote.error}</p>
          ) : (
            Object.entries(quote)
              .filter(
                ([k, v]) =>
                  k !== "accountDue" &&
                  k !== "units" &&
                  (!["discount", "coupon", "rewards", "packing"].includes(k) ||
                    Number(v) > 0),
              )
              .map(([k, v]) => (
                <div
                  aria-live={k === "total" ? "polite" : undefined}
                  aria-busy={quoting}
                  className={"between " + (k === "total" ? "grand" : "")}
                  key={k}
                >
                  <span className="capitalize">
                    {k === "total" && !full
                      ? "Estimated total"
                      : k === "includedTax"
                        ? "Tax included"
                        : k === "tax"
                          ? "Tax added"
                          : k}
                  </span>
                  <b>
                    {["discount", "coupon", "rewards"].includes(k) ? "− " : ""}
                    {!full &&
                    ["total", "discount", "rewards", "coupon"].includes(k) &&
                    !pos &&
                    Number.isFinite(Number(v)) ? (
                      <Rolling value={Number(v)} />
                    ) : (
                      money(v)
                    )}
                  </b>
                </div>
              ))
          )}
          {!!quote.accountDue && (
            <div className="proofCard">
              <div className="between">
                <b>
                  {quote.accountDue < 0
                    ? "Wallet credit"
                    : "Previous bank balance due"}
                </b>
                {money(Math.abs(quote.accountDue))}
              </div>
              {d.payment === "Bank Transfer" ? (
                <div className="between">
                  <b>Transfer to settle all invoices</b>
                  {money(Math.max(0, quote.total + quote.accountDue))}
                </div>
              ) : (
                <small>Choose Bank Transfer to settle this balance.</small>
              )}
            </div>
          )}
          {error && <p className="error">{error}</p>}
          {full ? (
            <button
              className="solid"
              form="bill"
              disabled={
                busy ||
                quoting ||
                !!quote.error ||
                !quote.total ||
                (pos && !buyer)
              }
            >
              {busy
                ? "Processing…"
                : pos
                  ? "Complete sale"
                  : step === 4
                    ? "Place order"
                    : "Continue"}{" "}
              <ArrowRight />
            </button>
          ) : (
            <a
              aria-disabled={!!quote.error || quoting}
              href={quote.error || quoting ? undefined : "/checkout"}
              className="solid"
            >
              Checkout <ArrowRight />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
function SignOut() {
  return (
    <button
      title="Sign out"
      aria-label="Sign Out"
      onClick={async () => {
        await action("logout");
        go("/");
      }}
    >
      <LogOut />
      Sign Out
    </button>
  );
}
function Account() {
  const { account } = useShop();
  const { user: u, path, orders, wish, products, messages } = useShop(),
    profile = u.profile;
  const upgradeNotice =
    u.role === "Wholesale" &&
    messages.find((m: any) => m.data.href === "/account/wholesale");
  const links = [
    ["My Profile", "", UserRound],
    ["My Orders", "/orders", Package],
    ["Wishlist", "/wishlist", Heart],
    ["Addresses", "/addresses", MapPin],
    ["Payment Methods", "/payments", CreditCard],
    ["My Reviews", "/reviews", Star],
    ["Notifications", "/notifications", Bell],
    ["Billing history", "/billing", ReceiptText],
    ["Returns", "/returns", RefreshCw],
    ["Support requests", "/support", Headset],
    ["Account Settings", "/settings", Settings],
    ["Wholesale Account", "/wholesale", Shop],
  ] as const;
  const title =
    links.find((l) => "/account" + l[1] === path)?.[0] || "My Profile";
  const editing = path === "/account/edit";
  const avatar = (
    <span className="avatar">
      {profile.avatar ? <img src={profile.avatar} alt="Profile" /> : u.name[0]}
    </span>
  );
  return (
    <div className="portal">
      <WorkspaceMenu label={title}>
        <div className="row">
          {avatar}
          <div>
            <b>{u.name}</b>
            <small>{u.role} Customer</small>
          </div>
        </div>
        {links.map(([s, l, I]) => (
          <a
            key={s}
            href={"/account" + l}
            className={title === s ? "current" : ""}
          >
            <I />
            {s}
          </a>
        ))}
        <SignOut />
      </WorkspaceMenu>
      <div>
        <div className="banner">
          <h1>
            {path === "/account" ? "Hi, " + u.name.split(" ")[0] : "My account"}
          </h1>
          <p>
            {u.role} · {u.code}
          </p>
        </div>
        {u.role === "Pending" && (
          <div className="pale">Wholesale application awaiting approval</div>
        )}
        {upgradeNotice &&
          (path === "/account" || path === "/account/wholesale") && (
            <div className="pale" role="status">
              {upgradeNotice.data.text}
            </div>
          )}
        {path === "/account" && <Rewards />}
        <div className="tiles">
          {[Package, Heart, Shop, Coins].map((I, i) => (
            <a
              key={i}
              href={
                "/account/" + ["orders", "wishlist", "wholesale", "billing"][i]
              }
            >
              <I />
              <div>
                {
                  ["Total Orders", "Wishlist Items", "Account Type", "Balance"][
                    i
                  ]
                }
                <h3>
                  {
                    [
                      orders.length,
                      wish.length,
                      u.role,
                      money(0 - Number(u.balance) - (account?.due || 0) / 100),
                    ][i]
                  }
                </h3>
              </div>
              <ChevronRight />
            </a>
          ))}
        </div>
        {path === "/account" && (
          <div className="accountShortcuts">
            {orders[0] && (
              <a href={"/account/orders#order-" + orders[0].id}>
                <Package />
                <span>
                  Latest order{" "}
                  <b>
                    {orders[0].id} · {orders[0].status}
                  </b>
                </span>
                <NextSlide />
              </a>
            )}
            <a href="/warranty">
              <ShieldCheck />
              <span>
                After purchase<b>Check warranty</b>
              </span>
              <NextSlide />
            </a>
            <a href="/account/support">
              <Headset />
              <span>
                Need help?<b>Customer support</b>
              </span>
              <NextSlide />
            </a>
          </div>
        )}
        <Heading
          title={editing ? "Edit Profile" : title}
          link={path === "/account" ? "/account/edit" : undefined}
          text="Edit Profile"
        />
        {[
          "Payment Methods",
          "My Reviews",
          "Notifications",
          "Wholesale Account",
        ].includes(title) ? (
          <AccountTools title={title} />
        ) : editing ? (
          <div className="panel">
            <Form
              kind="profile"
              submit="Save changes"
              done={() => go("/account")}
            >
              <ImagePicker photo src={profile.avatar} optional />
              <Field name="name" value={u.name} />
              <Field name="email" type="email" value={u.email} />
              <Field name="phone" {...phoneProps} value={u.phone} />
              <Field name="whatsapp" {...phoneProps} value={profile.whatsapp} />
              <Field name="address" value={profile.address} />
            </Form>
          </div>
        ) : title === "My Profile" ? (
          <div className="panels">
            <div className="panel">
              <h3>
                <UserRound />
                Profile Information
              </h3>
              <div className="row">
                <a
                  className="photoLink"
                  href="/account/edit"
                  aria-label="Change profile photo"
                >
                  {avatar}
                  <Camera size={22} />
                </a>
                <div>
                  <b>{u.name}</b>
                  <p>Customer since {date(u.created)}</p>
                  <mark>{u.code}</mark>
                </div>
              </div>
            </div>
            <div className="panel">
              <h3>
                <Mail />
                Contact Information
              </h3>
              {["Email address", "Mobile number", "WhatsApp number"].map(
                (s, i) => (
                  <div className="line between" key={s}>
                    {s}
                    <span>
                      {[u.email, u.phone, profile.whatsapp][i]}
                      {i < 2 && (
                        <small>
                          {(
                            i === 0
                              ? profile.emailVerified === u.email
                              : profile.mobileVerified === u.phone
                          )
                            ? "Verified"
                            : "Unverified"}
                        </small>
                      )}
                    </span>
                  </div>
                ),
              )}
            </div>
            <div className="panel">
              <h3>
                <MapPin />
                Default Address
              </h3>
              <div className="pale">
                {profile.address
                  ? fullAddress(profile)
                  : "No default address saved"}
              </div>
              <a href="/account/addresses">Manage addresses</a>
            </div>
            <div className="panel">
              <h3>
                <Lock />
                Account Security
              </h3>
              <div className="between">
                Password •••••••• <a href="/account/settings">Change</a>
              </div>
            </div>
            <div className="panel">
              <h3>
                <Settings />
                Preferences
              </h3>
              {[
                "Email Notifications",
                "SMS Notifications",
                "WhatsApp Updates",
              ].map((s) => (
                <label className="line between" key={s}>
                  {s}
                  <input
                    type="checkbox"
                    role="switch"
                    defaultChecked={profile.prefs?.[s]}
                    onChange={(e) => {
                      profile.prefs = {
                        ...profile.prefs,
                        [s]: e.target.checked,
                      };
                      action("profile", { prefs: profile.prefs });
                    }}
                  />
                </label>
              ))}
            </div>
            <div className="panel">
              <h3>
                <Shop />
                Wholesale Account
              </h3>
              <p>Access trade pricing, bulk discounts and dedicated support.</p>
              <a className="solid" href="/wholesale/register">
                {u.role === "Retail" ? "Apply for Wholesale" : u.role}
                <ArrowRight />
              </a>
            </div>
          </div>
        ) : title === "Wishlist" ? (
          <div className="cards">
            {wish.map((id: string) => {
              const p = products.find((x: any) => x.id === id);
              return p && <Card key={id} p={p} />;
            })}
            {!wish.length && <Empty text="Your wishlist is empty" />}
          </div>
        ) : title === "Addresses" ? (
          <Addresses />
        ) : title === "Account Settings" ? (
          <div className="panels">
            <Security />
            <div className="panel">
              <h3>Change password</h3>
              <Form
                kind="password"
                submit="Change password"
                done={() => go("/account")}
              >
                <Field type="password" name="old" label="Current password" />
                <Field type="password" name="password" label="New password" />
                <Field type="password" name="confirm" />
              </Form>
            </div>
          </div>
        ) : title === "Support requests" ? (
          <MySupport />
        ) : title === "Returns" ? (
          <ReturnCenter />
        ) : (
          <Orders />
        )}
      </div>
    </div>
  );
}
function MySupport() {
  const { supportRequests = [] } = useShop();
  return (
    <div className="panel stack">
      <div className="between">
        <h3>Sent messages</h3>
        <a className="solid" href="/contact">
          New request
        </a>
      </div>
      {supportRequests.length ? (
        supportRequests.map((r: any) => (
          <details className="requestThread" key={r.id}>
            <summary>
              {date(r.created)} · {r.message.slice(0, 52)}
              {r.message.length > 52 ? "…" : ""}
            </summary>
            <p>{r.message}</p>
          </details>
        ))
      ) : (
        <p>
          Your messages to the store will appear here when sent from this
          account.
        </p>
      )}
    </div>
  );
}
function Addresses() {
  const { user, say } = useShop();
  const [list, setList] = useState(() => deliveryAddresses(user.profile));
  const [index, select] = useState(-1);
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [draft, setDraft] = useState(blankAddress);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  function open(i: number, next: typeof mode) {
    select(i);
    setMode(next);
    setDraft(list[i] ?? blankAddress);
    setError("");
    dialog.current?.showModal();
  }
  async function save(rows: DeliveryAddress[], message: string) {
    if (busy) return;
    const problem = validateBook(rows);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await action("addressBook", { rows });
      if (result.error) {
        setError(result.error);
        return;
      }
      setList(rows);
      dialog.current?.close();
      say(message);
    } catch {
      setError("Could not save your changes. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const editing = mode === "edit",
    removing = mode === "delete";
  return (
    <section className="addressBook" aria-label="Saved delivery addresses">
      <div className="between">
        <p>
          {list.length
            ? "Choose your default delivery address for checkout."
            : "No saved addresses yet."}
        </p>
        <button className="solid" onClick={() => open(-1, "edit")}>
          <Plus size={18} />
          Add address
        </button>
      </div>
      <div className="addressCards">
        {list.map((a, i) => (
          <article className="panel addressCard" key={i}>
            <div className="between">
              <h3>
                <MapPin size={19} />
                Delivery address {i + 1}
              </h3>
              {i === 0 ? (
                <span className="addressBadge">
                  <Check size={14} />
                  Default
                </span>
              ) : (
                <button
                  className="makePrimary"
                  disabled={busy}
                  onClick={() =>
                    save(
                      [a, ...list.filter((_, j) => i !== j)],
                      "Default address updated",
                    )
                  }
                >
                  Set default
                </button>
              )}
            </div>
            <address>{fullAddress(a)}</address>
            <div className="addressTools">
              <button onClick={() => open(i, "view")}>
                <Eye size={16} />
                View
              </button>
              <button onClick={() => open(i, "edit")}>
                <Pencil size={16} />
                Edit
              </button>
              <button
                className="addressDanger"
                onClick={() => open(i, "delete")}
              >
                <Trash2 size={16} />
                Delete
              </button>
            </div>
          </article>
        ))}
      </div>
      {error && !dialog.current?.open && <p role="alert">{error}</p>}
      <dialog
        className="addressDialog"
        ref={dialog}
        aria-labelledby="addressTitle"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => setError("")}
      >
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (removing)
              return void save(
                list.filter((_, i) => i !== index),
                "Address deleted",
              );
            if (!editing) {
              setMode("edit");
              return;
            }
            const a = {
              ...draft,
              address: draft.address.trim(),
              city: draft.city.trim(),
              postal: draft.postal.trim(),
            };
            void save(
              index < 0
                ? [...list, a]
                : list.map((row, i) => (i === index ? a : row)),
              index < 0 ? "Address added" : "Address updated",
            );
          }}
        >
          <div className="between">
            <h2 id="addressTitle">
              {removing
                ? "Delete address?"
                : editing
                  ? index < 0
                    ? "Add address"
                    : "Edit address"
                  : "Delivery address"}
            </h2>
            <button
              type="button"
              aria-label="Close address window"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          {editing ? (
            <>
              <label>
                Delivery address
                <textarea
                  required
                  rows={3}
                  placeholder="House number, street and landmark"
                  value={draft.address}
                  onChange={(e) =>
                    setDraft({ ...draft, address: e.target.value })
                  }
                />
              </label>
              <label>
                City
                <input
                  autoComplete="address-level2"
                  value={draft.city}
                  onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                />
              </label>
              <label>
                District
                <select
                  value={draft.district}
                  onChange={(e) =>
                    setDraft({ ...draft, district: e.target.value })
                  }
                >
                  <option value="">Select district</option>
                  {districts.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </label>
              <label>
                Postal code (optional)
                <input
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={5}
                  placeholder="5 digits"
                  value={draft.postal}
                  onChange={(e) =>
                    setDraft({ ...draft, postal: e.target.value })
                  }
                />
              </label>
            </>
          ) : (
            <>
              <address>{fullAddress(draft)}</address>
              {removing && (
                <p>
                  {index === 0
                    ? list.length > 1
                      ? "The next address will become your default."
                      : "You will have no saved delivery addresses."
                    : "This address will be removed from checkout."}{" "}
                  Existing orders will stay unchanged.
                </p>
              )}
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="addressTools">
            <button
              type="button"
              className="outline"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              {mode === "view" ? "Close" : "Cancel"}
            </button>
            <button
              type="submit"
              className={removing ? "solid deleteConfirm" : "solid"}
              disabled={busy}
            >
              {busy
                ? "Saving…"
                : removing
                  ? "Delete address"
                  : editing
                    ? index < 0
                      ? "Save address"
                      : "Save changes"
                    : "Edit address"}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
function ReturnCenter() {
  const { orders, requests } = useShop();
  const [search, find] = useState("");
  const [invoice, select] = useState("");
  const results = orders.filter(
    (o: any) =>
      o.status === "Delivered" &&
      [o.id, o.info.tracking, o.info.name, ...o.lines.map((l: any) => l.name)]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const chosen = results.find((o: any) => o.id === invoice) || results[0];
  return (
    <div className="returnCenter stack">
      <div className="returnGuide">
        <div>
          <RefreshCw />
          <strong>Returns & refunds</strong>
        </div>
        <p>
          Request a return within 7 days of delivery or choose Warranty for a
          covered fault. Return shipping is free.
        </p>
        <div className="returnSteps">
          <span>
            <ReceiptText />
            Select invoice
          </span>
          <span>
            <Camera />
            Describe issue
          </span>
          <span>
            <Truck />
            Track return
          </span>
        </div>
      </div>
      <div className="panel stack">
        <div className="between">
          <h3>Find your purchase</h3>
          <a href="/warranty">Check coverage ↗</a>
        </div>
        <input
          type="search"
          placeholder="Invoice, product, tracking or name"
          aria-label="Find by invoice number"
          value={search}
          onChange={(e) => {
            find(e.target.value);
            select("");
          }}
        />
        {chosen ? (
          <>
            <label className="field">
              Delivered order
              <select
                value={chosen.id}
                onChange={(e) => select(e.target.value)}
              >
                {results.map((o: any) => (
                  <option key={o.id} value={o.id}>
                    {o.id} · {date(o.created)}
                  </option>
                ))}
              </select>
            </label>
            <ClaimForm key={chosen.id} order={chosen} requests={requests} />
          </>
        ) : (
          <p>
            {search
              ? "No delivered invoice matches your search."
              : "Your delivered orders will appear here."}
          </p>
        )}
      </div>
      <h3>Request history</h3>
      {requests.length ? (
        <Returns />
      ) : (
        <p>
          No requests yet. You can track inspection and refund decisions here.
        </p>
      )}
    </div>
  );
}
function ClaimForm({ order, requests }: any) {
  const items = order.lines.filter(
    (l: any) =>
      !requests.some(
        (r: any) => r.data.id === order.id && r.data.item === l.id,
      ),
  );
  const [item, pick] = useState(items[0]?.id);
  const [type, setType] = useState(
    Date.now() - Date.parse(order.updated) > 604800000 ? "Warranty" : "Return",
  );
  const [preview, setPreview] = useState("");
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const line = items.find((l: any) => l.id === item);
  if (!line)
    return (
      <p>All items on this invoice have a request. See your history below.</p>
    );
  return (
    <>
      <Form
        kind="return"
        submit="Request return"
        extra={{ id: order.id }}
        done={() => {
          sessionStorage.setItem("flash", "Return request submitted");
          location.reload();
        }}
      >
        <label className="wide field">
          Item
          <select
            required
            name="item"
            value={item}
            onChange={(e) => pick(e.target.value)}
          >
            {items.map((l: any) => (
              <option key={l.id} value={l.id}>
                {l.name} · {l.id}
              </option>
            ))}
          </select>
        </label>
        <div className="wide claimItem">
          {line.image && <img src={productPhoto(line)} alt="" />}
          <div>
            <b>{line.name}</b>
            <small>
              {line.qty} purchased ·{" "}
              {money(line.qty * line.unit - (line.discount || 0))}
            </small>
          </div>
          <a href={"/invoice/" + order.id}>Invoice ↗</a>
        </div>
        <label className="field">
          Request type
          <select
            name="claim"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="Return">Return & refund</option>
            <option>Warranty</option>
          </select>
        </label>
        <Field
          key={item}
          name="qty"
          type="number"
          min="1"
          max={line.qty}
          label="Quantity"
          value="1"
        />
        {type === "Warranty" && (
          <a
            className="wide trackParcel"
            href={"/warranty?id=" + order.id}
            target="_blank"
            rel="noopener"
          >
            Check warranty dates ↗
          </a>
        )}
        <label className="field wide">
          Reason
          <textarea
            name="reason"
            required
            rows={3}
            maxLength={1500}
            placeholder="Tell us what happened and how we can help."
          />
        </label>
        <label className="wide claimPhoto">
          <Camera />
          Attach a photo · up to 5 MB
          <input
            type="file"
            name="file"
            required
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.setCustomValidity(
                f && f.size > 5242880 ? "Choose a photo up to 5 MB" : "",
              );
              setPreview(f ? URL.createObjectURL(f) : "");
            }}
          />
          {preview && <img src={preview} alt="Attachment preview" />}
        </label>
        <p className="wide">
          We inspect returned items before approving a refund. Add your courier
          tracking details within three days of handover.
        </p>
      </Form>
    </>
  );
}
function Orders({ staff = false }: any) {
  const { workspace, path, banks, proofs } = useShop();
  const { orders, customers, say, products, change, user, query, config } =
    useShop();
  const [filter, filterBy] = useState(
    staff && query.review === "slips"
      ? "Payment slips"
      : staff && query.status
        ? String(query.status)
        : "All",
  );
  const [payment, byPayment] = useState("All"),
    [sortOrders, sortBy] = useState("Newest");
  const [invoiceQuery, findInvoice] = useState(String(query.invoice || ""));
  const [expanded, expand] = useState("");
  const compact = !staff;
  useEffect(() => {
    if (!compact) return;
    const reveal = () => expand(location.hash.replace(/^#order-/, ""));
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, [compact]);
  const rows = orders
    .filter((o: any) =>
      [o.id, o.info.tracking, o.info.name, o.customer.name]
        .join(" ")
        .toLowerCase()
        .includes(invoiceQuery.trim().toLowerCase()),
    )
    .filter(
      (o: any) =>
        filter === "All" ||
        (filter === "Payment slips" &&
          o.status === "Payment pending" &&
          o.info.slip) ||
        filter === o.status ||
        (filter === "Processing" &&
          ["Placed", "Payment pending", "Picking", "Packed"].includes(
            o.status,
          )) ||
        (filter === "Shipped" && o.status === "Handed to courier"),
    );
  const visibleOrders = rows
    .filter(
      (o: any) =>
        payment === "All" ||
        (payment === "Paid"
          ? o.paid
          : payment === "Unpaid"
            ? !o.paid
            : o.info.payment === payment),
    )
    .sort((a: any, b: any) =>
      sortOrders === "Total ↓"
        ? Number(b.total) - Number(a.total)
        : sortOrders === "Oldest"
          ? +new Date(a.created) - +new Date(b.created)
          : +new Date(b.created) - +new Date(a.created),
    );
  const next: any = {
    Placed: "Confirmed",
    "Payment pending": "Confirmed",
    Confirmed: "Picking",
    Picking: "Packed",
    Packed: "Handed to courier",
    "Handed to courier": "Delivered",
  };
  return (
    <div className="stack">
      {staff && user.role === "Admin" && path === "/admin/orders" && (
        <DispatchBatch orders={orders} />
      )}
      {staff && (
        <ReviewQueue
          orders={orders}
          proofs={proofs}
          banks={banks}
          user={user}
        />
      )}
      <div className={staff ? "orderFilters" : "stack"}>
        <select
          aria-label="Order status"
          value={filter}
          onChange={(e) => filterBy(e.target.value)}
        >
          {[
            "All",
            ...(staff
              ? [
                  "Payment slips",
                  "Payment pending",
                  "Placed",
                  "Picking",
                  "Packed",
                ]
              : []),
            "Processing",
            "Confirmed",
            "Shipped",
            "Delivered",
            "Cancelled",
          ].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <input
          type="search"
          placeholder="Find by invoice number"
          aria-label="Find by invoice number"
          value={invoiceQuery}
          onChange={(e) => findInvoice(e.target.value)}
        />
        {staff && (
          <>
            <select
              aria-label="Payment filter"
              value={payment}
              onChange={(e) => byPayment(e.target.value)}
            >
              <option value="All">All payments</option>
              {["Paid", "Unpaid", "COD", "Bank Transfer"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <select
              aria-label="Order sorting"
              value={sortOrders}
              onChange={(e) => sortBy(e.target.value)}
            >
              {["Newest", "Oldest", "Total ↓"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </>
        )}
      </div>
      {!visibleOrders.length && <p>No orders found.</p>}
      {visibleOrders.map((o: any) => (
        <div
          id={"order-" + o.id}
          className={compact ? "panel orderTile" : "panel stack"}
          key={o.id}
        >
          {compact && (
            <button
              className="orderSummary"
              aria-expanded={expanded === o.id}
              onClick={() => expand(expanded === o.id ? "" : o.id)}
            >
              <ReceiptText />
              <span>Invoice {o.id}</span>
              <time>{date(o.created)}</time>
              {expanded === o.id ? <X /> : <ChevronDown />}
            </button>
          )}
          {(!compact || expanded === o.id) && (
            <div className="stack orderBody">
              {!staff && o.status === "Delivered" && (
                <a
                  className="reviewLink"
                  target="_blank"
                  rel="noopener noreferrer"
                  href={
                    config.googleReview ||
                    "https://www.google.com/maps/search/?api=1&query=X+Mart+Mobile+171+Main+St+Colombo"
                  }
                >
                  {config.googleReview
                    ? "Open XMART on Google to leave a review"
                    : "Find XMART on Google Maps to leave a review"}{" "}
                  ↗
                </a>
              )}
              {staff && path === "/admin/orders" && (
                <details className="workPanel">
                  <summary>Order timeline & internal notes</summary>
                  <p>Placed · {new Date(o.created).toLocaleString("en-GB")}</p>
                  {workspace
                    .filter(
                      (r: any) =>
                        r.kind === "audit" &&
                        r.data.id === o.id &&
                        r.data.status,
                    )
                    .reverse()
                    .map((r: any) => (
                      <p key={r.id}>
                        {r.data.status} ·{" "}
                        {new Date(r.created).toLocaleString("en-GB")} · Staff{" "}
                        {r.actor}
                      </p>
                    ))}
                  <p>
                    {o.info.name} · {o.info.phone} ·{" "}
                    {o.info.address || o.info.delivery}
                  </p>
                  {workspace
                    .filter((r: any) => r.data.order === o.id)
                    .map((r: any) => (
                      <p key={r.id}>
                        {date(r.created)} · {r.data.note}
                      </p>
                    ))}
                  <Form kind="orderNote" extra={{ id: o.id }} submit="Add note">
                    <Field
                      wide
                      name="note"
                      label="Internal note"
                      maxLength={1500}
                    />
                  </Form>
                </details>
              )}
              {compact && (
                <>
                  <p>
                    {o.info.name} · {o.info.phone}
                    <br />
                    {o.info.delivery} ·{" "}
                    {o.info.delivery === "Pickup"
                      ? o.info.config.address
                      : o.info.address}
                  </p>
                  <a className="orderHelp" href={"/contact?order=" + enc(o.id)}>
                    Get help with this order <NextSlide size={14} />
                  </a>
                  <Deposit order={o} />
                </>
              )}
              <div className="between">
                <b>
                  {staff
                    ? o.customer.name + " · " + date(o.created)
                    : o.info.payment}
                </b>
                <mark
                  draggable={staff && !!next[o.status]}
                  title={
                    staff && next[o.status]
                      ? "Drag to the next action or use the action button"
                      : undefined
                  }
                  onDragStart={(e) =>
                    e.dataTransfer.setData("application/x-order", o.id)
                  }
                >
                  {o.status}
                </mark>
              </div>
              <div>
                {staff &&
                  o.id + " · " + o.channel + " · " + o.info.payment + " · "}
                {o.paid
                  ? o.info.shortfall
                    ? "Approved · " +
                      money(o.info.shortfall) +
                      " carried forward"
                    : "Paid"
                  : "Unpaid"}{" "}
                {o.status === "Payment pending" &&
                  o.info.payment === "Bank Transfer" && (
                    <mark>
                      {Date.now() - Date.parse(o.created) > 259200000
                        ? "Overdue"
                        : "Awaiting transfer confirmation"}
                    </mark>
                  )}
                {o.agent &&
                  staff &&
                  " · " + customers.find((c: any) => c.id === o.agent)?.name}
              </div>
              {o.lines.map((l: any) => (
                <div key={l.id}>
                  {l.qty} × {l.name}{" "}
                  {compact && (
                    <b>
                      {money(l.unit * l.qty - l.discount)}{" "}
                      {l.extraMonths ? " · Extended warranty" : ""}
                    </b>
                  )}
                  {staff &&
                    l.picks
                      .map(
                        (p: any) => p.warehouse + " / " + p.id + " × " + p.qty,
                      )
                      .join(", ")}
                </div>
              ))}
              <div className="between">
                <b>{money(o.total)}</b>
                {!staff && (
                  <button
                    onClick={() => {
                      const lines = o.lines.filter((l: any) =>
                        products.some(
                          (p: any) => p.id === l.id && p.stock >= l.qty,
                        ),
                      );
                      if (lines.length !== o.lines.length)
                        return say("Some items are unavailable");
                      if (
                        change(
                          Object.fromEntries(
                            lines.map((l: any) => [l.id, l.qty]),
                          ),
                        )
                      )
                        go("/cart");
                    }}
                  >
                    <RotateCcw size={16} />
                    Reorder
                  </button>
                )}
                {!staff && (
                  <a href={"/warranty?id=" + enc(o.id)}>
                    <ShieldCheck size={16} /> Warranty
                  </a>
                )}
                <a href={"/invoice/" + o.id}>
                  View invoice <ArrowRight />
                </a>
                <DownloadPDF
                  ids={[o.id]}
                  format={o.info.config?.invoiceSize === "80mm" ? "80mm" : "A5"}
                />
              </div>
              {staff &&
                o.status === "Picking" &&
                (user.role === "Admin" || user.id === o.agent) && (
                  <PickList order={o} />
                )}
              <Parcel key={o.status} order={o} />
              {o.info.tracking && (
                <p>
                  Tracking · {o.info.courier} · {o.info.tracking}{" "}
                  {o.info.trackingLink && (
                    <a
                      className="trackParcel"
                      target="_blank"
                      rel="noopener noreferrer"
                      href={o.info.trackingLink.replaceAll(
                        "{tracking}",
                        encodeURIComponent(o.info.tracking),
                      )}
                    >
                      Track parcel ↗
                    </a>
                  )}
                </p>
              )}
              {staff &&
                allowed(user, "tracking") &&
                o.info.delivery === "Courier" &&
                [
                  "Confirmed",
                  "Picking",
                  "Packed",
                  "Handed to courier",
                  "Delivered",
                ].includes(o.status) && (
                  <>
                    <Form
                      kind="tracking"
                      extra={{ id: o.id }}
                      submit="Save tracking"
                    >
                      <Field name="tracking" value={o.info.tracking} />
                    </Form>
                    {o.info.tracking &&
                      (o.paid || o.info.payment === "COD") && (
                        <div className="dispatchBtns">
                          <a href={"/invoice/" + o.id + "?label=1"}>
                            Print courier label
                          </a>
                          <DownloadPDF
                            ids={[o.id]}
                            format="label"
                            label="Download slip"
                          />
                        </div>
                      )}
                  </>
                )}
              {staff &&
                user.role === "Admin" &&
                o.agent &&
                o.channel === "Web" &&
                next[o.status] && (
                  <details name="order-assignment">
                    <summary>Reassign order</summary>
                    <Form
                      kind="reassign"
                      extra={{ id: o.id }}
                      submit="Assign salesperson"
                    >
                      <Field
                        name="agent"
                        value={o.agent}
                        options={customers.filter((c: any) =>
                          ["Admin", "Sales"].includes(c.role),
                        )}
                      />
                    </Form>
                  </details>
                )}
              {staff &&
                allowed(user, "slips") &&
                (!o.agent || o.agent === user.id || user.role === "Admin") &&
                o.info.payment === "Bank Transfer" &&
                o.status === "Payment pending" && (
                  <details>
                    <summary>Attach a bank slip</summary>
                    <Receipt staff order={o} banks={banks} />
                  </details>
                )}
              {(o.info.combinedWith || o.info.customerPaysCourier) && (
                <p>
                  {o.info.combinedWith
                    ? "Pack with " + o.info.combinedWith
                    : "Customer pays courier directly"}
                </p>
              )}
              {staff && next[o.status] && (
                <div className="row">
                  {[
                    o.status === "Packed" && o.info.delivery === "Pickup"
                      ? "Delivered"
                      : next[o.status],
                    ...(allowed(user, "cancel") ? ["Cancelled"] : []),
                  ].map((status) => (
                    <button
                      className={status === "Cancelled" ? "outline" : "solid"}
                      key={status}
                      disabled={
                        status === "Confirmed" &&
                        o.info.payment === "Bank Transfer" &&
                        !o.paid
                      }
                      onDragOver={(e) => {
                        if (
                          status !== "Cancelled" &&
                          e.dataTransfer.types.includes("application/x-order")
                        ) {
                          e.preventDefault();
                          e.currentTarget.classList.add("dropOn");
                        }
                      }}
                      onDragLeave={(e) =>
                        e.currentTarget.classList.remove("dropOn")
                      }
                      onDrop={(e) => {
                        e.preventDefault();
                        e.currentTarget.classList.remove("dropOn");
                        if (
                          status !== "Cancelled" &&
                          e.dataTransfer.getData("application/x-order") === o.id
                        )
                          e.currentTarget.click();
                      }}
                      onClick={async () => {
                        if (
                          status === "Cancelled" &&
                          !(await confirmAdmin(
                            "Cancel this order and restore inventory?",
                          ))
                        )
                          return;
                        const r = await action("status", { id: o.id, status });
                        if (r.error) say(r.error);
                        else location.reload();
                      }}
                    >
                      {status === "Cancelled" ? "Cancel" : status}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
const locations = [
  ["X MART MOBILE PVT LTD.", "171 Main St, Colombo 00100"],
  ["X MART LCD", "66 1st Cross St, Colombo 01100"],
  ["Xmart Mobile", "73, 1st Cross St, Colombo 01100"],
];
function BranchList() {
  return (
    <div className="branchList">
      {locations.map(([name, address]) => (
        <a
          key={name}
          href={
            "https://www.google.com/maps/search/?api=1&query=" +
            enc(address + ", Sri Lanka")
          }
          target="_blank"
          rel="noopener noreferrer"
          aria-label={"Open " + name + " on Google Maps"}
        >
          <MapPin size={19} />
          <span>
            <b>{name}</b>
            <small>{address}</small>
          </span>
        </a>
      ))}
    </div>
  );
}
function Invoice() {
  const { orders, path, print, query } = useShop(),
    o = orders.find((x: any) => path.split("/").pop() === x.id),
    [thermal, set] = useState(
      (query.format || o.info.config.invoiceSize) === "80mm",
    );
  const c = o.info.config,
    info = o.info;
  const [a5Ready, setReady] = useState(false);
  const items = o.lines as any[];
  const receipt = useRef<HTMLElement>(null);
  const [height, setHeight] = useState(300);
  useEffect(() => {
    if (print.shipping && query.autoprint === "1") {
      let cancelled = false;
      Promise.all([
        document.fonts.ready,
        ...Array.from(document.images, (img) => img.decode().catch(() => {})),
      ]).then(() => {
        if (!cancelled) window.print();
      });
      return () => {
        cancelled = true;
      };
    }
  }, [query.autoprint, print.shipping]);
  useEffect(() => {
    document.title = print.shipping ? "Courier-" + o.id : o.id;
    const target = receipt.current;
    if (!thermal || !target) return;
    const resize = () =>
      setHeight(
        Math.ceil((target.getBoundingClientRect().height * 25.4) / 96) + 15,
      );
    const observer = new ResizeObserver(resize);
    observer.observe(target);
    resize();
    return () => observer.disconnect();
  }, [thermal, o.id, print.shipping]);
  const subtotal =
    items.reduce((n, l) => n + Math.round(l.unit * 100) * l.qty, 0) / 100;
  return (
    <div
      className="invoice"
      data-ready={a5Ready || (thermal && height > 0) ? "yes" : "no"}
      data-channel={o.channel}
      data-paid={o.paid}
    >
      {!print.shipping && <Deposit order={o} />}
      {query.success && (
        <div className="panel noPrint receiptSuccess">
          {o.paid && (
            <div className="celebrate" aria-hidden>
              {Array.from({ length: 16 }, (_, i) => (
                <i
                  key={i}
                  style={{
                    left: i * 6 + "%",
                    animationDelay: (i % 5) * 70 + "ms",
                  }}
                />
              ))}
            </div>
          )}
          {o.channel === "Web" && <Parcel order={o} preview />}
          <BadgeCheck />
          <h2>
            {info.shortfall
              ? "Order approved"
              : o.paid
                ? "Payment received"
                : "Order received"}
          </h2>
          <p>
            {o.status} · {money(o.total)}
          </p>
          <a href="/account/orders">
            Track order <ArrowRight />
          </a>
        </div>
      )}
      <div className="between noPrint pdfTools">
        <h2>
          {print.shipping
            ? "Courier label"
            : query.success
              ? "Order placed"
              : "Invoice"}
        </h2>
        {!print.shipping && (
          <select
            value={thermal ? "80mm" : "A5"}
            onChange={(e) => {
              setReady(false);
              set(e.target.value === "80mm");
            }}
          >
            <option>A5</option>
            <option>80mm</option>
          </select>
        )}
        <DownloadPDF
          ids={print.shipping ? print.bundle.map((v: any) => v.id) : [o.id]}
          format={print.shipping ? "label" : thermal ? "80mm" : "A5"}
        />
        <button
          className="solid"
          disabled={!print.shipping && !thermal && !a5Ready}
          onClick={() => window.print()}
        >
          <Printer />
          Print / PDF
        </button>
      </div>
      <style>
        {"@media print{@page{size:" +
          (print.shipping
            ? "100mm 150mm"
            : thermal
              ? "80mm " + height + "mm"
              : "A5 portrait") +
          (print.shipping || thermal
            ? ";margin:4mm}}"
            : ";margin:6mm 2.9mm 4mm}}")}
      </style>
      {print.shipping ? (
        print.bundle.map((print: any) => {
          const o = orders.find((x: any) => x.id === print.id),
            info = o.info,
            c = info.config,
            items = o.lines as any[];
          return (
            <div
              key={o.id}
              className="panel sticker shipLabel waybill"
              data-compact={
                [
                  info.name,
                  info.address,
                  info.city,
                  info.district,
                  info.postal,
                ].join(" ").length > 99
              }
            >
              <div className="shipHead">
                <div>
                  <CourierMark name={info.courier} logo={info.courierLogo} />
                </div>
                <strong>
                  {o.paid
                    ? "PAID"
                    : info.payment === "COD"
                      ? "COD"
                      : info.payment}
                </strong>
              </div>
              <section className="trackingLabel">
                <img alt="Tracking barcode" src={print.bar} />
                <b>{info.tracking}</b>
              </section>
              <div className="routeBand">
                <MapPin size={17} />
                <b>
                  {info.district ||
                    info.city ||
                    info.address
                      ?.split(",")
                      .map((s: string) => s.trim())
                      .find((s: string) =>
                        districts.some(
                          (x) => x.toLowerCase() === s.toLowerCase(),
                        ),
                      ) ||
                    "Sri Lanka"}
                </b>
                <span>
                  {[
                    info.district && info.city !== info.district && info.city,
                    info.postal,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
              <section className="destination">
                <small>
                  <MapPin size={11} /> Delivery address
                </small>
                <h2>{info.name}</h2>
                <p>
                  {[info.address, info.city, info.district, info.postal]
                    .filter(
                      (v, i, all) =>
                        v &&
                        all.indexOf(v) === i &&
                        (!i ||
                          !info.address
                            ?.toLowerCase()
                            .split(/[,\n]/)
                            .some(
                              (part: string) =>
                                part.trim() === String(v).toLowerCase(),
                            )),
                    )
                    .join(", ")}
                </p>
                <strong>
                  {[
                    ...new Set([info.phone, info.whatsapp].filter(Boolean)),
                  ].join("  /  ")}
                </strong>
              </section>
              <div className="collect">
                {!o.paid && info.payment === "COD" && (
                  <>
                    <span>Cash on delivery</span>
                    <b>{money(o.total)}</b>
                  </>
                )}
              </div>
              <section className="originLabel">
                <div>
                  <small>Sender</small>
                  <b>
                    {c.name} · {c.phone}
                  </b>
                  <p>{c.address}</p>
                </div>
                {c.name === "Xmart" && (
                  <img src="/xmart-light.webp" alt="XMART" />
                )}
              </section>
              <div className="waybillRefs">
                <div>
                  <small>Invoice</small>
                  <b>{o.id}</b>
                </div>
                <div>
                  <small>Order date</small>
                  <b>{date(o.created)}</b>
                </div>
                <div>
                  <small>Units</small>
                  <b>{items.reduce((n, l) => n + l.qty, 0)}</b>
                </div>
              </div>
              <div className="signOff">
                <span>Received by</span>
                <span>Signature</span>
              </div>
            </div>
          );
        })
      ) : !thermal ? (
        <A5Invoice
          order={o}
          print={print}
          logo={<Brand />}
          date={new Intl.DateTimeFormat("en-GB", {
            timeZone: "Asia/Colombo",
            year: "numeric",
            month: "short",
            day: "2-digit",
          })
            .format(o.created ? new Date(o.created) : new Date(NaN))
            .split(" ")
            .reverse()
            .join(" ")
            .toUpperCase()}
          onReady={setReady}
        />
      ) : (
        <section ref={receipt} className="panel receipt thermal roll">
          <div className="rollHead">
            {c.name === "Xmart" ? <Brand /> : <h2>{c.name}</h2>}
            <b>MOBILE PHONES | ACCESSORIES</b>
            <div>www.xmart.lk · {c.phone}</div>
            <strong>INVOICE</strong>
            <img alt="Invoice barcode" src={print.bar} />
            <b>{o.id}</b>
          </div>
          <div className="rollMeta">
            <div>
              <b>Date</b> {date(o.created)}
            </div>
            <div>
              <b>Customer ID</b> {o.customer.code}
            </div>
            <div>
              <b>Order</b> {o.channel === "Web" ? "ONLINE : WEB" : o.channel}
            </div>
            <div>
              <b>Bill to</b> {info.name}
            </div>
            <div>
              {info.address}
              {info.postal && !info.address?.includes(info.postal)
                ? " " + info.postal
                : ""}
            </div>
            {info.phone}
          </div>
          <div>
            <div className="rollHeading">
              # / Code / Description <span>Amount</span>
            </div>
            {items.map((l, i) => (
              <div className="rollItem" key={l.id}>
                <div>
                  {i + 1}. {l.id} · <b>{l.name}</b>
                </div>
                {l.details && <div>{l.details}</div>}
                <div className="rollRate">
                  {l.qty} × {money(l.unit)} <b>{money(l.qty * l.unit)}</b>
                </div>
              </div>
            ))}
          </div>
          <div className="billFoot">
            {(
              [
                ["Subtotal", subtotal],
                ["Discount", -Number(info.discount || 0)],
                ["Coupon", -Number(info.coupon || 0)],
                ...(info.rewards ? [["Rewards", -info.rewards]] : []),
                ...(info.packing ? [["Packing", info.packing]] : []),
                ...(info.tax ? [["Tax", info.tax]] : []),
                ...(info.includedTax
                  ? [["Included tax", info.includedTax]]
                  : []),
                ...(info.charge ? [["Delivery", info.charge]] : []),
                ["Total", o.total],
                ...(info.payment === "Bank Transfer" && info.previousBankDue
                  ? [
                      [
                        info.previousBankDue > 0 ? "Prior due" : "Credit",
                        info.previousBankDue,
                      ],
                      [
                        "To settle at issue",
                        Math.max(0, Number(o.total) + info.previousBankDue),
                      ],
                    ]
                  : []),
                [
                  "Amount paid",
                  o.paid ? Number(o.total) - (info.shortfall || 0) : 0,
                ],
                ["Balance due", o.paid ? info.shortfall || 0 : o.total],
              ] as [string, number][]
            ).map(([label, v]) => (
              <div
                key={label}
                className={"between " + (label === "Total" ? "amountDue" : "")}
              >
                {label}
                <b>{money(Number(v) || 0)}</b>
              </div>
            ))}
          </div>
          <div className="rollMeta">
            <div>
              <b>Delivery</b>
              {info.delivery}
              {info.courier ? " · " + info.courier : ""}
            </div>
            {info.tracking && (
              <div>
                <b>Tracking</b>
                {info.tracking}
              </div>
            )}
            <div>
              <b>Payment</b>
              {info.payment}
            </div>
          </div>
          <a className="rollQr" href={"/warranty?id=" + o.id}>
            <img alt="Warranty QR" src={print.qr} />
            <span>
              <b>Scan for warranty details</b>
              <br />
              Keep this receipt for claims.
            </span>
          </a>
          <b className="rollThank">THANK YOU FOR CHOOSING XMART.LK</b>
          <BranchList />
        </section>
      )}
    </div>
  );
}
function WarrantyLookup() {
  const { query, user } = useShop(),
    [result, set] = useState<any>(),
    [busy, wait] = useState(false),
    [id, enter] = useState(String(query.id || ""));
  async function lookup() {
    wait(true);
    set(null);
    try {
      set(await action("warranty", { id: id.trim() }));
    } catch {
      set({ error: "Please retry the lookup." });
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (user && query.id) void lookup();
  }, []);
  return (
    <section className="panel stack warrantyLookup">
      <div className="careTitle">
        <ShieldCheck />
        <div>
          <h2>Check your warranty</h2>
          <p>
            Coverage is available only to the account that purchased the items.
          </p>
        </div>
      </div>
      {!user ? (
        <a className="solid" href="/login?next=/warranty">
          Sign in to check coverage
        </a>
      ) : (
        <>
          <form
            className="warrantyForm"
            onSubmit={(e) => {
              e.preventDefault();
              void lookup();
            }}
          >
            <label>
              Invoice number
              <input
                name="id"
                value={id}
                disabled={busy}
                onChange={(e) => {
                  set(null);
                  enter(e.target.value);
                }}
                placeholder="INV0000001"
                required
                maxLength={64}
              />
            </label>
            <button className="solid" disabled={busy}>
              {busy ? "Checking…" : "Check warranty"}
            </button>
          </form>
          <div aria-live="polite">
            {result?.error && (
              <p role="alert" className="error">
                {result.error}
              </p>
            )}
            {result?.invoice && <h3>{result.invoice}</h3>}
            {result?.items?.map((x: any, i: number) => {
              const expired = x.expiry && Date.parse(x.expiry) < Date.now();
              return (
                <div className="coverageRow" key={i}>
                  <div>
                    <b>{x.name}</b>
                    <p>
                      {x.days} days{" "}
                      {x.extraMonths
                        ? " + 3 months"
                        : x.extraDays
                          ? " + " + x.extraDays + " days"
                          : ""}
                      {x.extraMonths || x.extraDays
                        ? " · " + x.deduction + "% extended claim deduction"
                        : ""}
                    </p>
                    {x.start && (
                      <small>
                        {date(x.start)} – {date(x.expiry)}
                      </small>
                    )}
                  </div>
                  <span data-ok={!!x.start && !expired}>
                    {x.cancelled
                      ? "Cancelled"
                      : expired
                        ? "Expired"
                        : x.start
                          ? "Covered"
                          : "Starts on delivery"}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="between">
            <a href="/account/orders">My invoices ↗</a>
            <a href="/account/returns">Returns & claims ↗</a>
          </div>
        </>
      )}
    </section>
  );
}
function Support() {
  const { config, path } = useShop();
  if (path === "/warranty")
    return (
      <div className="wrap warrantyPage">
        <Crumb>Warranty</Crumb>
        <WarrantyLookup />
      </div>
    );
  return (
    <div className="wrap helpHub">
      <Crumb>Help & Support</Crumb>
      <h1>How can we help?</h1>
      <div className="accountShortcuts">
        <a href="/account/orders">
          <Truck />
          <b>Track an order</b>
          <NextSlide />
        </a>
        <a href="/account/returns">
          <RefreshCw />
          <b>Returns & refunds</b>
          <NextSlide />
        </a>
        <a href="/contact">
          <Headset />
          <b>Message the store</b>
          <NextSlide />
        </a>
      </div>
      <div className="panels">
        <div className="panel stack">
          <h2>Contact Xmart</h2>

          <BranchList />
          <a href={"tel:" + config.phone}>{config.phone}</a>
          <a href={"mailto:" + config.email}>{config.email}</a>
          <a className="solid" href="/wholesale/register">
            Wholesale partnership <ArrowRight />
          </a>
        </div>
        <WarrantyLookup />
      </div>
      <Heading
        title="Frequently asked questions"
        link="/faq"
        text="All questions"
      />
      <div className="panel questions">
        <details name="help" id="terms">
          <summary>How do I return a product?</summary>
          <p>
            Open Returns in your account within seven days of delivery. Choose
            the order, attach a photo and describe the issue. Contact the store
            for free return shipping instructions.
          </p>
        </details>
        <details name="help">
          <summary>Where can I find my tracking number?</summary>
          <p>
            Open the invoice in My Orders. Your tracking number appears once the
            store adds it.
          </p>
        </details>
        <details name="help" id="privacy">
          <summary>Who can see my warranty?</summary>
          <p>
            Sign in using the account that purchased the product to check its
            coverage.
          </p>
        </details>
      </div>
      <div className="helpPolicies">
        <InfoLinks />
      </div>
    </div>
  );
}
function Desk() {
  const shop = useShop();
  const { brandRecords, room } = useShop();
  const {
    path,
    pos,
    user,
    orders,
    products,
    customers,
    config,
    records,
    ledger,
    query,
    change,
    say,
    cart,
    keyName,
  } = useShop();
  const page = path.split("/")[2] || "home";
  const links: any[] = pos
    ? [
        ["home", "New bill", ShoppingCart],
        ["orders", "Website orders", Package],
        ["reports", "Sales report", ChartColumn],
        ["new", "New customer", UserRound],
        ["drawer", "Cash drawer", Coins],
        ["collections", "Collections", CreditCard],
      ]
    : [
        ["home", "Dashboard", House],
        ["variants", "Variant stock", Boxes],
        ["taxes", "Tax rules", ReceiptText],
        ["zones", "Shipping zones", MapPin],
        ["reconciliation", "Reconciliation", ShieldCheck],
        ["campaigns", "Email campaigns", Mail],
        ["backups", "Backups", ShieldCheck],
        ["accounts", "Accounting", ReceiptText],
        ["valuation", "Stock valuation", Boxes],
        ["procurement", "Procurement", Truck],
        ["traceability", "Serial register", Package],
        ["documents", "Sales documents", ReceiptText],
        ["approvals", "Approvals", ShieldCheck],
        ["automation", "Automation", BellRing],
        ["products", "Products", Smartphone],
        ["categories", "Categories", FolderTree],
        ["payments", "Payments", CreditCard],
        ["reviews", "Reviews & ratings", Star],
        ["cms", "Website CMS", Globe],
        ["marketing", "Marketing", Megaphone],
        ["notifications", "Notifications", BellRing],
        ["brands", "Brands", Tag],
        ["couriers", "Shipping & delivery", Truck],
        ["gallery", "Image Gallery", ImageIcon],
        ["bulk", "Bulk import", Boxes],
        ["returns", "Returns & refunds", RefreshCw],
        ["orders", "Orders", ClipboardList],
        ["inventory", "Inventory", Boxes],
        ["purchase", "Purchases", Truck],
        ["suppliers", "Suppliers", Boxes],
        ["customers", "Customers", Users],
        ["support", "Support inbox", MessageCircle],
        ["finance", "Finance", Coins],
        ["activity", "Activity log", ClipboardList],
        ["coupon", "Promotions", Tag],
        ["reports", "Reports & analytics", ChartColumn],
        ["staff", "Staff & roles", UserRound],
        ["settings", "Settings", Settings],
      ];
  const [q, set] = useState(String(query.customer || "")),
    [buyer, id] = useState(String(query.buyer || "")),
    [pendingOnly, setPendingOnly] = useState(query.pending === "1"),
    [customerQuery, typeCustomer] = useState(""),
    [title, edit] = useState(config.title);
  const list = products.filter((p: any) => match(p, q));
  const customersList = customers.filter(
    (c: any) => !["Admin", "Sales"].includes(c.role),
  );
  const paid = orders.filter(
    (o: any) => o.paid && (!pos || o.agent === user.id),
  );
  const low = products.filter((p: any) => p.stock < (p.plan?.threshold ?? 5));
  const p = products.find((p: any) => p.id === query.id) || {};

  const search = (
    <input
      type="search"
      value={q}
      placeholder={
        page === "customers"
          ? "Customer name, code, email or phone"
          : "Search name, code or barcode"
      }
      onChange={(e) => set(e.target.value)}
      onKeyDown={(e) => {
        if (pos && e.key === "Enter" && list.length) {
          change({ [list[0].id]: 1 });
          set("");
        }
      }}
    />
  );
  const select = (
    <Field name="id" value={query.sku} label="Product" options={products} />
  );
  return (
    <Office
      links={links}
      shop={shop}
      page={page}
      user={user}
      pos={pos}
      Menu={WorkspaceMenu}
      Logo={Logo}
      SignOut={SignOut}
    >
      {!pos && page === "reviews" && <Discussion inbox />}
      {!pos && shop.erp ? (
        <Enterprise {...{ shop, page, Field, Form, Report }} />
      ) : !pos &&
        [
          "variants",
          "taxes",
          "zones",
          "reconciliation",
          "campaigns",
          "backups",
        ].includes(page) ? (
        <CommerceUI {...{ shop, page, Form, Field, Report, districts }} />
      ) : !pos &&
        [
          "categories",
          "reviews",
          "payments",
          "cms",
          "marketing",
          "notifications",
        ].includes(page) ? (
        <Tools {...{ shop, page, Form, Field, Report, cats, pages }} />
      ) : page === "couriers" && !pos ? (
        <Directory courier />
      ) : page === "brands" && !pos ? (
        <Directory />
      ) : page === "suppliers" && !pos ? (
        <Suppliers />
      ) : page === "collections" && pos ? (
        <Finance collections />
      ) : page === "support" && !pos ? (
        <Report
          rows={records
            .filter((r: any) => r.kind === "support")
            .map((r: any) => ({ received: date(r.created), ...r.data }))}
        />
      ) : page === "new" && pos ? (
        <div className="panel stack">
          <h3>Create retail customer</h3>
          <p>Wholesale approvals and credit terms are managed separately.</p>
          <Form
            kind="newCustomer"
            submit="Save customer"
            done={(r: any) =>
              go(
                allowed(user, "home")
                  ? "/pos?buyer=" + r.customerId
                  : "/pos/new",
              )
            }
          >
            <Field name="name" />
            <Field name="email" type="email" />
            <Field name="phone" {...phoneProps} />
            <Field name="whatsapp" {...phoneProps} />
            <Field name="address" />
            <Field name="city" />
            <Field name="district" options={districts} />
            <Field name="password" type="password" label="Customer password" />
          </Form>
        </div>
      ) : page === "drawer" || page === "finance" ? (
        <Finance />
      ) : page === "activity" ? (
        <Report
          rows={records
            .filter((r: any) => r.kind === "audit")
            .map((r: any) => ({
              date: r.created,
              actor: r.actor,
              action: r.data.status || r.data.kind || r.data.event,
              reference: r.data.id || "",
            }))}
        />
      ) : page === "bulk" ? (
        <Bulk />
      ) : page === "returns" ? (
        <Returns admin />
      ) : page === "home" && pos ? (
        <div className="split">
          <div className="stack">
            <input
              type="search"
              aria-label="Find customer"
              placeholder="Customer name, code or phone"
              value={customerQuery}
              onChange={(e) => typeCustomer(e.target.value)}
            />
            <select
              aria-label="Select a customer"
              value={buyer}
              onChange={(e) => id(e.target.value)}
            >
              <option value="">Select a customer</option>
              {customersList
                .filter(
                  (c: any) =>
                    String(c.id) === buyer ||
                    [c.name, c.code, c.alias, c.phone]
                      .join(" ")
                      .toLowerCase()
                      .includes(customerQuery.toLowerCase().trim()),
                )
                .map((c: any) => (
                  <option value={c.id} key={c.id}>
                    {c.code} · {c.name} · {c.phone} · {c.role}
                  </option>
                ))}
            </select>
            {allowed(user, "new") && (
              <a className="outline" href="/pos/new">
                <Plus /> New retail customer
              </a>
            )}
            {search}
            <Scanner
              onCode={(code: string) => {
                const item = products.find((p: any) => p.barcode === code);
                if (item) change({ [item.id]: 1 });
                else say("Barcode not found");
              }}
            />
            <div className="row">
              <button
                className="outline"
                onClick={() => {
                  localStorage.setItem("hold" + user.id, JSON.stringify(cart));
                  localStorage.removeItem(keyName);
                  location.reload();
                }}
              >
                Hold bill
              </button>
              <button
                className="outline"
                onClick={() => {
                  const held = localStorage.getItem("hold" + user.id);
                  if (!held) return say("No held bill");
                  if (!change(JSON.parse(held))) return;
                  localStorage.removeItem("hold" + user.id);
                }}
              >
                Resume
              </button>
            </div>
            {list.map((p: any) => (
              <button
                key={p.id}
                className="panel between"
                disabled={!room(p)}
                onClick={() => change({ [p.id]: 1 })}
              >
                <img width="42" src={productPhoto(p)} />
                <span>
                  {p.name}
                  <small style={{ display: "block" }}>
                    {room(p)} available
                  </small>
                </span>
                <Plus />
              </button>
            ))}
          </div>
          <Checkout buyer={customers.find((x: any) => x.id === +buyer)} />
        </div>
      ) : page === "home" ? (
        <div className="editStack">
          <Overview orders={orders} low={low} user={user} shop={shop} />
          <section className="businessLinks" aria-label="Business controls">
            {links
              .filter(
                ([k]: any) =>
                  [
                    "variants",
                    "taxes",
                    "zones",
                    "reconciliation",
                    "campaigns",
                    "backups",
                  ].includes(k) &&
                  allowed(user, k === "variants" ? "products" : k),
              )
              .map(([k, label, Icon]: any) => (
                <a key={k} href={"/admin/" + k}>
                  <Icon size={19} />
                  <span>{label}</span>
                  <ArrowRight size={15} />
                </a>
              ))}
          </section>
          <Summary shop={shop} />
        </div>
      ) : page === "reports" ? (
        <>
          {!pos && <Reports shop={shop} Report={Report} />}
          <div className="tiles">
            {[Coins, ReceiptText, Users, Package].map((I, i) => (
              <div key={i}>
                <I />
                <div>
                  {["Paid sales", "Orders", "Customers", "Low stock"][i]}
                  <h3>
                    <Rolling
                      count={i !== 0}
                      value={
                        [
                          paid.reduce(
                            (a: number, o: any) => a + Number(o.total),
                            0,
                          ),
                          orders.length,
                          customersList.length,
                          low.length,
                        ][i]
                      }
                    />
                  </h3>
                </div>
              </div>
            ))}
          </div>
          <div className="panels">
            <div className="panel stack">
              <h3>Sales by channel</h3>
              {["Web", "POS"].map((s) => {
                const sum = paid
                  .filter((o: any) => o.channel === s)
                  .reduce((a: number, o: any) => a + Number(o.total), 0);
                return (
                  <div key={s}>
                    {s} · {money(sum)}
                    <progress
                      value={sum}
                      max={
                        paid.reduce(
                          (a: number, o: any) => a + Number(o.total),
                          0,
                        ) || 1
                      }
                    />
                  </div>
                );
              })}
            </div>
            <div className="panel stack">
              <h3>Stock alerts</h3>
              {low.length
                ? low.map((p: any) => (
                    <p key={p.id}>
                      {p.name} · {p.stock}
                    </p>
                  ))
                : "All products have at least five available units."}
            </div>
          </div>
          <Heading title="Sales history" />
          <Report
            rows={orders
              .filter((o: any) => !pos || o.agent === user.id)
              .map((o: any) => ({
                Date: date(o.created),
                Invoice: o.id,
                Channel: o.channel,
                Status: o.status,
                Total: o.total,
                Paid: o.paid ? "Yes" : "No",
              }))}
          />
        </>
      ) : page === "orders" ? (
        <Orders staff />
      ) : page === "gallery" ? (
        <MediaLibrary edit={allowed(user, "products")} />
      ) : page === "products" ? (
        <CatalogTable shop={shop} Report={Report} />
      ) : page === "product" ? (
        <ProductEditor
          taxRules={shop.taxRules}
          variantGroups={Array.from(
            new Set(
              products.map((x: any) => x.plan?.variantGroup).filter(Boolean),
            ),
          )}
          categories={Array.from(
            new Set([
              ...cats,
              ...products.map((x: any) => x.category),
              ...shop.content
                .filter((x: any) => x.kind === "categories")
                .map((x: any) => x.name),
            ]),
          )}
          key={p.id || "create"}
          p={p.id ? p : { plan: { variantGroup: query.variant || "" } }}
          brands={brandRecords}
          manage={allowed(user, "brands")}
          config={config}
          Field={Field}
        />
      ) : page === "inventory" ? (
        <>
          <details className="workPanel">
            <summary>
              Stock overview · {low.length} low ·{" "}
              {products.filter((p: any) => !p.stock).length} out of stock
            </summary>
            <Report
              rows={products.flatMap((p: any) =>
                (p.inventory.length
                  ? p.inventory
                  : [{ warehouse: "Unassigned", qty: 0 }]
                ).map((s: any) => ({
                  Product: p.name,
                  Code: p.id,
                  SKU: p.plan.sku,
                  Barcode: p.barcode,
                  Warehouse: s.warehouse,
                  Physical: s.qty,
                  Available: p.stock,
                  Status: !p.stock
                    ? "Out of stock"
                    : p.stock <= (p.plan.threshold || 5)
                      ? "Low"
                      : "In stock",
                })),
              )}
            />
          </details>
          <div className="panels">
            {["transfer", "adjust"].map((s, i) => (
              <div className="panel stack" key={s}>
                <h3>{i ? "Stock adjustment" : "Warehouse transfer"}</h3>
                <Form
                  kind={s}
                  submit={
                    i
                      ? shop.bookPolicy.approvals
                        ? "Request adjustment"
                        : "Adjust stock"
                      : "Transfer stock"
                  }
                >
                  {shop.bookPolicy.enabled && (
                    <Field name="reference" label="Document reference" />
                  )}
                  {i === 1 && (
                    <Field
                      name="type"
                      options={[
                        "Adjustment",
                        "Expired",
                        "Damaged",
                        "Correction",
                      ]}
                      value="Adjustment"
                    />
                  )}
                  {select}
                  <Field name="warehouse" value="Colombo" />
                  {i ? (
                    <label>
                      <input type="checkbox" name="remove" />
                      Remove stock
                    </label>
                  ) : (
                    <Field name="to" label="Destination" />
                  )}
                  <Field name="qty" type="number" />
                  <Field name="reason" wide />
                </Form>
              </div>
            ))}
          </div>
          <Heading title="Warehouse balances" />
          <Report
            rows={products.flatMap((x: any) =>
              x.inventory.map((r: any) => ({ ...r })),
            )}
          />
          <Heading title="Stock ledger" />
          <Ledger />
        </>
      ) : page === "purchase" ? (
        <>
          <div className="panel">
            {shop.bookPolicy.enabled || shop.bookPolicy.approvals ? (
              <a href="/admin/suppliers">Receive against a purchase order →</a>
            ) : (
              <Form kind="purchase" submit="Receive stock">
                {select}
                <Field name="reason" label="Supplier" />
                <Field name="warehouse" value="Colombo" />
                <Field name="qty" type="number" />
                <Field name="unit" type="number" step=".01" label="Unit cost" />
              </Form>
            )}
          </div>
          <Heading title="Goods received" />
          <Report
            rows={records
              .filter((x: any) => x.kind === "purchase")
              .map((x: any) => x.data)}
          />
        </>
      ) : page === "customers" ? (
        <div className="stack">
          {search}
          <label className="checkPending">
            <input
              type="checkbox"
              checked={pendingOnly}
              onChange={(e) => setPendingOnly(e.target.checked)}
            />{" "}
            Pending wholesale applications only
          </label>
          {customersList
            .filter((c: any) => !pendingOnly || c.role === "Pending")
            .filter((c: any) =>
              [c.code, c.alias, c.phone, c.name, c.email]
                .join(" ")
                .toLowerCase()
                .includes(q.toLowerCase()),
            )
            .map((c: any) => (
              <div className="panel stack" key={c.id}>
                <div className="between">
                  <b>
                    {c.name} · {c.code}
                  </b>
                  <mark>{c.role}</mark>
                </div>
                {c.email} · {c.phone} · {c.profile.business}
                <details>
                  <summary>
                    {c.profile.disabled
                      ? "Blocked account"
                      : "Customer details"}
                  </summary>
                  <p>
                    {[c.profile.address, c.profile.city, c.profile.district]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                  {user.role === "Admin" && (
                    <>
                      <b>
                        Paid purchases ·{" "}
                        {money(
                          orders
                            .filter(
                              (o: any) =>
                                o.buyer === c.id &&
                                o.paid &&
                                o.status !== "Cancelled",
                            )
                            .reduce(
                              (n: number, o: any) => n + Number(o.total),
                              0,
                            ),
                        )}
                      </b>
                      <Report
                        rows={orders
                          .filter((o: any) => o.buyer === c.id)
                          .map((o: any) => ({
                            Order: o.id,
                            Date: date(o.created),
                            Total: o.total,
                            Status: o.status,
                          }))}
                      />
                    </>
                  )}
                  <button
                    className="outline"
                    onClick={async () => {
                      if (
                        !(await confirmAdmin(
                          (c.profile.disabled ? "Unblock " : "Block ") +
                            c.name +
                            "?",
                        ))
                      )
                        return;
                      const r = await action("customerAccess", {
                        id: c.id,
                        block: !c.profile.disabled,
                      });
                      if (r.error) say(r.error);
                      else location.reload();
                    }}
                  >
                    {c.profile.disabled ? "Unblock customer" : "Block customer"}
                  </button>
                </details>
                {c.profile.br && (
                  <p>
                    BR {c.profile.br} · {c.profile.type} · {c.profile.interests}{" "}
                    · {c.profile.volume || "—"} units/month
                  </p>
                )}
                {c.profile.document && (
                  <a href={c.profile.document}>Registration document</a>
                )}
                <Form
                  kind="customer"
                  extra={{ id: c.id }}
                  submit="Save approval and terms"
                >
                  <Field
                    name="role"
                    options={["Retail", "Wholesale", "Dealer"]}
                    value={c.role}
                  />
                  <Field type="number" name="credit" value={c.credit} />
                </Form>
              </div>
            ))}
        </div>
      ) : page === "settings" ? (
        <div className="panel stack">
          <div className="workBar">
            <a href="#banks">Bank accounts</a>
            <a href="#methods">Payment & delivery</a>
            <a href="#general">General settings</a>
            <a href="#integrations">Integrations</a>
          </div>
          <div className="row">
            {allowed(user, "couriers") && (
              <a className="outline" href="/admin/couriers">
                Manage couriers
              </a>
            )}
            {allowed(user, "brands") && (
              <a className="outline" href="/admin/brands">
                Manage brands
              </a>
            )}
          </div>
          <BankSettings />
          <Form kind="settings" submit="Save settings">
            <MethodSettings config={config} />
            <h3 className="wide" id="general">
              Store settings
            </h3>
            {Object.entries(config)
              .filter(
                ([k]) =>
                  ![
                    "couriers",
                    "deliveryMethods",
                    "onlinePayments",
                    "posPayments",
                    "cashNote",
                    "codNote",
                    "packing",
                    "delivery",
                  ].includes(k),
              )
              .map(([k, v]) => (
                <Field
                  name={k}
                  key={k}
                  optional={k === "googleReview"}
                  options={
                    k === "theme"
                      ? ["Light", "Dark"]
                      : k === "invoiceSize"
                        ? ["A5", "80mm"]
                        : undefined
                  }
                  label={
                    (
                      {
                        delivery: "Default delivery / PickMe (Rs.)",
                        earnEvery: "LKR spent per point (0 disables earning)",
                        pointValue: "LKR per redeemed point (0 disables)",
                        redeemLimit: "Maximum redemption %",
                        extendedDeduction: "Extended claim deduction %",
                        defaultWarranty: "Default warranty days",
                        invoiceSize: "Default invoice size",
                        theme: "Default theme",
                        synonyms: "Search synonyms (separate groups with ;)",
                        onlinePayments:
                          "Online payment methods, comma separated",
                        googleReview: "Google review link (optional)",
                        seoDescription: "SEO description",
                      } as any
                    )[k]
                  }
                  value={v}
                  type={
                    typeof v === "number"
                      ? "number"
                      : k === "accent"
                        ? "color"
                        : "text"
                  }
                  {...(k === "title"
                    ? { onChange: (e: any) => edit(e.target.value) }
                    : {})}
                />
              ))}
          </Form>
          <section className="workPanel" id="integrations">
            <h3>Integration status</h3>
            {Object.entries({
              PayHere: shop.enabled.card,
              "Email webhook": shop.enabled.email,
              "SMS webhook": shop.enabled.sms,
            }).map(([key, value]) => (
              <div key={key} className="workLine">
                {key}
                <small>{value ? "Configured" : "Not configured"}</small>
              </div>
            ))}
            <p>Provider keys are managed on the server.</p>
          </section>
          <button
            className="outline"
            onClick={async () => {
              if (await confirmAdmin("Restore the original store settings?")) {
                await action("reset");
                location.reload();
              }
            }}
          >
            Reset to defaults
          </button>
        </div>
      ) : page === "staff" ? (
        <Team />
      ) : (
        <div className="panel">
          <Form kind="coupon" submit="Create coupon">
            <Field name="code" />
            <Field
              name="percent"
              label="Discount percent"
              optional
              min="1"
              max="100"
              type="number"
            />
            <Field
              name="fixed"
              label="Or fixed discount (Rs.)"
              optional
              type="number"
              min="1"
            />
            <Field name="start" label="Start date" optional type="date" />
            <Field
              name="cap"
              label="Maximum discount (Rs.)"
              optional
              type="number"
              min="1"
            />
            <Field
              name="uses"
              label="Total uses"
              optional
              type="number"
              min="1"
            />
            <Field
              name="perCustomer"
              label="Uses per customer"
              optional
              type="number"
              min="1"
            />
            <Field
              name="audience"
              options={["Everyone", "Wholesale", "Dealer", "Retail"]}
              value="Everyone"
            />
            <Field
              name="products"
              optional
              label="Eligible product codes, comma separated"
            />
            <Field name="category" optional label="Eligible category" />
            <label className="wide">
              <input type="checkbox" name="combine" /> Combine with quantity
              discounts
            </label>
            <Field name="min" label="Minimum spend" type="number" />
            <Field name="until" type="date" />
          </Form>
          <h3>Coupon management</h3>
          {shop.workspace.map((r: any) => (
            <div className="workLine" key={r.id}>
              <b>{r.data.code}</b> {r.data.paused ? "Paused" : "Enabled"}
              <button
                className="outline"
                onClick={async () => {
                  const res = await action("couponStatus", {
                    id: r.id,
                    paused: !r.data.paused,
                  });
                  if (res.error) say(res.error);
                  else location.reload();
                }}
              >
                {r.data.paused ? "Resume" : "Pause"}
              </button>
            </div>
          ))}
          <Report rows={shop.workspace.map((r: any) => r.data)} />
        </div>
      )}
    </Office>
  );
}
function Ledger() {
  const [q, filter] = useState(""),
    [page, goPage] = useState(0),
    [sort, order] = useState("id"),
    [asc, direction] = useState(false),
    [data, set] = useState<any>({ rows: [], total: 0 }),
    [error, msg] = useState("");
  const params = q + "&page=" + page + "&sort=" + sort + "&asc=" + asc;
  useEffect(() => {
    const abort = new AbortController();
    fetch("/ledger?" + params, { signal: abort.signal })
      .then((r) => r.json())
      .then((d) => {
        set(d);
        msg("");
      })
      .catch(() => {
        if (!abort.signal.aborted) msg("Could not load movements.");
      });
    return () => abort.abort();
  }, [params]);
  return (
    <section className="panel stack">
      <form
        className="fields"
        onSubmit={(e) => {
          e.preventDefault();
          filter(
            new URLSearchParams(
              new FormData(e.currentTarget) as any,
            ).toString(),
          );
          goPage(0);
        }}
      >
        {["from", "until", "product", "warehouse", "reason"].map((s) => (
          <Field
            name={s}
            key={s}
            optional
            type={["from", "until"].includes(s) ? "date" : "text"}
          />
        ))}
        <button className="solid">Filter movements</button>
      </form>
      <a className="outline" href={"/ledger?" + params + "&export=1"}>
        Excel
      </a>
      {error && <p role="alert">{error}</p>}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {Object.keys(data.rows[0] || {}).map((k) => (
                <th key={k}>
                  <button
                    onClick={() => {
                      goPage(0);
                      direction(sort === k ? !asc : true);
                      order(k);
                    }}
                  >
                    {k}
                    {sort === k ? (asc ? " ↑" : " ↓") : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row: any) => (
              <tr key={row.id}>
                {Object.entries(row).map(([key, v]) => (
                  <td key={key}>{String(v)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="between">
        <button disabled={!page} onClick={() => goPage(page - 1)}>
          Previous
        </button>
        {data.total} records
        <button
          disabled={(page + 1) * 20 >= data.total}
          onClick={() => goPage(page + 1)}
        >
          Next
        </button>
      </div>
    </section>
  );
}
function Report({ rows, linkOrders = false }: any) {
  const { user } = useShop();
  const [checked, checkRows] = useState<Set<any>>(new Set());
  const [detailRow, showRow] = useState<any>(null);
  const detailDialog = useRef<HTMLDialogElement>(null);
  function csv() {
    const cell = (v: any) => {
      let s = String(v ?? "");
      if (typeof v === "string" && /^\s*[=+@-]/.test(s)) s = "'" + s;
      return '"' + s.replaceAll('"', '""') + '"';
    };
    const a = document.createElement("a");
    a.download = "XMART-report.csv";
    a.href = URL.createObjectURL(
      new Blob(
        [
          "\uFEFF" +
            [keys, ...targetRows.map((r: any) => keys.map((k) => r[k]))]
              .map((row) => row.map(cell).join(","))
              .join("\r\n"),
        ],
        { type: "text/csv;charset=utf-8" },
      ),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 500);
  }
  function printReport() {
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.title = "XMART Report";
    const css = w.document.createElement("style");
    css.textContent =
      "body{font:12px Arial;color:#142239}table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:6px;border-bottom:1px solid #ddd;overflow-wrap:anywhere}tr{break-inside:avoid}th{background:#eff3f9}@page{size:landscape;margin:10mm}";
    w.document.head.append(css);
    const t = w.document.createElement("table");
    w.document.body.append(t);
    const tr = t.createTHead().insertRow();
    for (const k of keys) {
      const h = w.document.createElement("th");
      h.textContent = k;
      tr.append(h);
    }
    const body = t.createTBody();
    for (const r of targetRows) {
      const row = body.insertRow();
      for (const k of keys) row.insertCell().textContent = String(r[k] ?? "");
    }
    w.print();
  }
  const [q, set] = useState(""),
    [start, page] = useState(0),
    [sort, order] = useState(""),
    [desc, reverse] = useState(false),
    [column, choose] = useState(""),
    [size, limit] = useState(20);
  if (!rows.length)
    return (
      <div className="panel emptyReport">
        <ClipboardList />
        No records yet.
      </div>
    );
  const keys = Object.keys(rows[0]),
    list = rows
      .filter((r: any) =>
        (column ? String(r[column] ?? "") : Object.values(r).join(" "))
          .toLowerCase()
          .includes(q.toLowerCase()),
      )
      .sort((a: any, b: any) =>
        sort
          ? (desc ? -1 : 1) *
            String(a[sort]).localeCompare(String(b[sort]), undefined, {
              numeric: true,
            })
          : 0,
      );
  const offset = start >= list.length ? 0 : start;
  const visible = list.slice(offset, offset + size),
    marked = list.filter((r: any) => checked.has(r)),
    targetRows = marked.length ? marked : list;
  function toggleRows(group: any[], on: boolean) {
    const update = new Set(checked);
    for (const row of group)
      if (on) update.add(row);
      else update.delete(row);
    checkRows(update);
  }
  async function download() {
    const excel = await import("exceljs");
    const book = new excel.Workbook(),
      sheet = book.addWorksheet("Xmart");
    sheet.columns = keys.map((k) => ({ header: k, key: k, width: 24 }));
    sheet.addRows(targetRows);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()]));
    a.download = "Xmart.xlsx";
    a.click();
    URL.revokeObjectURL(a.href);
  }
  return (
    <div className="panel stack">
      <div className="workBar">
        <select
          aria-label="Filter by column"
          value={column}
          onChange={(e) => {
            choose(e.target.value);
            page(0);
          }}
        >
          <option value="">All columns</option>
          {keys.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <input
          type="search"
          aria-label="Filter records"
          placeholder="Filter records"
          onChange={(e) => {
            set(e.target.value);
            page(0);
          }}
        />
        {marked.length > 0 && (
          <button
            type="button"
            className="outline"
            onClick={() => checkRows(new Set())}
          >
            {marked.length} selected · Clear ×
          </button>
        )}
        <button className="outline" onClick={csv}>
          CSV
        </button>
        <button className="outline" onClick={printReport}>
          Print / PDF
        </button>
        <button className="outline" onClick={download}>
          Excel
        </button>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label="Select visible rows"
                  checked={
                    !!visible.length &&
                    visible.every((r: any) => checked.has(r))
                  }
                  onChange={(e) => toggleRows(visible, e.target.checked)}
                />
              </th>
              {keys.map((k) => (
                <th
                  key={k}
                  aria-sort={
                    sort === k ? (desc ? "descending" : "ascending") : "none"
                  }
                >
                  <button
                    onClick={() => {
                      reverse(sort === k && !desc);
                      order(k);
                      page(0);
                    }}
                  >
                    {k} {sort === k ? (desc ? "↓" : "↑") : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!list.length && (
              <tr>
                <td colSpan={keys.length + 1}>
                  No matching records. Try a different filter.
                </td>
              </tr>
            )}
            {visible.map((r: any, i: number) => (
              <tr key={i}>
                <td>
                  <div className="rowTools">
                    <input
                      type="checkbox"
                      aria-label={"Select row " + (i + offset + 1)}
                      checked={checked.has(r)}
                      onChange={(e) => toggleRows([r], e.target.checked)}
                    />
                    <button
                      aria-label={"Row actions " + (i + offset + 1)}
                      onClick={() => {
                        showRow(r);
                        detailDialog.current?.showModal();
                      }}
                    >
                      •••
                    </button>
                  </div>
                </td>
                {keys.map((k) => (
                  <td key={k}>
                    {k.toLowerCase() === "status" ? (
                      <mark>{String(r[k] ?? "")}</mark>
                    ) : linkOrders &&
                      k === "Order" &&
                      user?.role === "Admin" ? (
                      <a
                        href={
                          "/admin/orders?invoice=" + encodeURIComponent(r[k])
                        }
                      >
                        {String(r[k])}
                      </a>
                    ) : (
                      String(r[k] ?? "")
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dialog className="officeDialog recordDetail" ref={detailDialog}>
        <div>
          <div className="between">
            <h3>Record details</h3>
            <button
              aria-label="Close record"
              onClick={() => detailDialog.current?.close()}
            >
              <X />
            </button>
          </div>
          {detailRow && (
            <>
              {keys.map((k) => (
                <div key={k} className="detailPair">
                  <b>{k}</b>
                  <span>{String(detailRow[k] ?? "—")}</span>
                </div>
              ))}
              <button
                className="outline"
                onClick={() => {
                  toggleRows([detailRow], !checked.has(detailRow));
                  detailDialog.current?.close();
                }}
              >
                {checked.has(detailRow)
                  ? "Remove from selection"
                  : "Select for export"}
              </button>
              {detailRow.Invoice && (
                <a
                  className="solid"
                  href={"/invoice/" + encodeURIComponent(detailRow.Invoice)}
                >
                  View invoice
                </a>
              )}
            </>
          )}
        </div>
      </dialog>
      <div className="between">
        <select
          value={size}
          aria-label="Rows per page"
          onChange={(e) => {
            limit(+e.target.value);
            page(0);
          }}
        >
          {[20, 50, 100].map((n) => (
            <option key={n} value={n}>
              {n} rows
            </option>
          ))}
        </select>
        <button
          disabled={!offset}
          onClick={() => page(Math.max(0, offset - size))}
        >
          Previous
        </button>
        {list.length} records
        <button
          disabled={list.length <= offset + size}
          onClick={() => page(offset + size)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

function Returns({ admin = false }) {
  const { requests, orders, config } = useShop();
  return (
    <div className="stack">
      {!requests.length && admin && <p>No returns have been requested.</p>}
      {requests.map((r: any) => {
        const x = r.data,
          order = orders.find((o: any) => o.id === x.id);
        return (
          <div key={r.id} className="panel stack claimHistory">
            <small>
              Invoice {x.id} · {date(r.created)}
            </small>
            <div className="between">
              <b>
                {x.qty} ×{" "}
                {order?.lines.find((l: any) => l.id === x.item)?.name || x.item}
              </b>
              <mark>{x.status}</mark>
            </div>
            <p>
              {x.claim || "Return"} · {x.reason}
              {x.extended ? " · " + x.deduction + "% deduction" : ""}
            </p>
            {admin && <a href={x.photo}>View photo</a>}
            {x.tracking && (
              <p>
                {x.courier} · {x.tracking} · {x.date}
              </p>
            )}
            {x.notes && (
              <p>
                {x.notes} {x.amount && money(x.amount)}
              </p>
            )}
            {!admin && x.status === "Requested" && (
              <>
                <p>
                  Return shipping is free. Enter tracking within three days of
                  handover to avoid rejection.
                </p>
                <div className="pale">
                  <b>From</b> {order?.info.name} · {order?.info.address}
                  <br />
                  <b>To</b> {config.name} · {config.address}
                </div>
                <a
                  className="outline"
                  target="_blank"
                  href={"/account/returns?parcel=" + enc(r.id)}
                >
                  <Printer size={18} />
                  Printable return label
                </a>
                {!x.handedAt ? (
                  <Form
                    kind="returnHandover"
                    extra={{ id: r.id }}
                    submit="Confirm parcel handover"
                  />
                ) : (
                  <p>
                    Tracking due{" "}
                    {new Date(
                      Date.parse(x.handedAt) + 259200000,
                    ).toLocaleString()}
                  </p>
                )}
                <Form
                  kind="returnStatus"
                  submit="Submit tracking"
                  extra={{ id: r.id, status: "Shipped" }}
                >
                  <Field name="courier" />
                  <Field name="tracking" />
                  <Field name="date" type="date" label="Handover date" />
                </Form>
              </>
            )}
            {admin && ["Shipped", "Received"].includes(x.status) && (
              <Form
                kind="returnStatus"
                submit="Update return"
                extra={{ id: r.id }}
              >
                <Field name="notes" label="Inspection notes" />
                <Field
                  name="status"
                  options={
                    x.status === "Shipped"
                      ? ["Received"]
                      : [
                          "Rejected",
                          "Refund approved",
                          "Replacement approved",
                          "Credit",
                        ]
                  }
                />
                {x.status === "Received" && (
                  <label>
                    <input type="checkbox" name="damaged" />
                    Damaged stock
                  </label>
                )}
              </Form>
            )}
          </div>
        );
      })}
    </div>
  );
}
function Bulk() {
  const { products } = useShop();
  const [mode, set] = useState("new"),
    [warehouse, choose] = useState("Colombo"),
    [rows, list] = useState<any[]>([]),
    [result, show] = useState<any>(),
    [busy, wait] = useState(false);
  const keys = [
    "id",
    "barcode",
    "name",
    "category",
    "brand",
    "price",
    "trade",
    "minimum",
    "cost",
    "details",
    "warranty",
    ...(mode === "stock" ? ["qty"] : []),
  ];
  async function template() {
    const excel = await import("exceljs"),
      book = new excel.Workbook(),
      sheet = book.addWorksheet("Products");
    sheet.columns = keys.map((k) => ({ header: k, key: k, width: 22 }));
    if (mode === "stock")
      sheet.addRows(products.map((p: any) => ({ ...p, qty: "" })));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()]));
    a.download = mode + ".xlsx";
    a.click();
    URL.revokeObjectURL(a.href);
  }
  async function read(file: File) {
    if (!file) return;
    wait(true);
    list([]);
    show(null);
    try {
      if (file.size > 5242880) throw Error("Use a file under 5 MB");
      const data: any[] = [];
      if (file.name.toLowerCase().endsWith(".csv")) {
        const text = await file.text();
        const values: string[][] = [[]];
        let field = "",
          quoted = false;
        for (let i = 0; i < text.length; i++) {
          const ch = text[i];
          if (ch === '"') {
            if (quoted && text[i + 1] === '"') {
              field += '"';
              i++;
            } else quoted = !quoted;
          } else if (!quoted && (ch === "," || ch === "\n")) {
            values.at(-1)!.push(field.trim());
            field = "";
            if (ch === "\n") values.push([]);
          } else field += ch;
        }
        values.at(-1)!.push(field.trim());
        const columns = values.shift()!;
        for (const row of values)
          if (row.some(Boolean))
            data.push(Object.fromEntries(columns.map((c, i) => [c, row[i]])));
      } else {
        const excel = await import("exceljs"),
          book = new excel.Workbook();
        await book.xlsx.load(await file.arrayBuffer());
        const sheet = book.worksheets[0],
          columns: string[] = [];
        sheet.getRow(1).eachCell((cell, i) => (columns[i] = cell.text.trim()));
        sheet.eachRow((row, n) => {
          if (n > 1) {
            const r: any = {};
            row.eachCell((cell, i) => {
              if (keys.includes(columns[i])) r[columns[i]] = cell.text.trim();
            });
            data.push(r);
          }
        });
      }
      const selected = mode === "stock" ? data.filter((x) => x.qty) : data;
      list(selected);
      show(await action("bulk", { rows: selected, mode, warehouse }));
    } catch (e: any) {
      show({ error: e.message || "Invalid spreadsheet" });
    } finally {
      wait(false);
    }
  }
  return (
    <div className="stack">
      <div className="panel stack">
        <h3>Import products or receive stock</h3>
        <div className="row">
          <select
            value={mode}
            onChange={(e) => {
              set(e.target.value);
              list([]);
              show(null);
            }}
          >
            <option value="new">New products</option>
            <option value="stock">Stock in</option>
          </select>
          <button className="outline" onClick={template}>
            Download template
          </button>
        </div>
        <p>
          {mode === "new"
            ? "New products start with zero stock. Existing codes are skipped. Upload CODE_001 in Image Gallery to link a photo."
            : "Only quantities you enter will be added. Leave unchanged rows blank."}{" "}
          Use up to 500 rows per import.
        </p>
        {mode === "stock" && (
          <label>
            Warehouse
            <input value={warehouse} onChange={(e) => choose(e.target.value)} />
          </label>
        )}
        <input
          type="file"
          key={mode}
          disabled={busy}
          accept=".csv,.xlsx"
          onChange={(e) => read(e.target.files![0])}
        />
        {busy && <progress />}
        {result?.error && <p className="error">{result.error}</p>}
        {result?.errors && (
          <>
            <b>
              {result.count} {result.done ? "imported" : "ready"} ·{" "}
              {result.errors.length} errors
            </b>
            {!!result.errors.length && <Report rows={result.errors} />}
            {!result.done && (
              <button
                className="solid"
                disabled={!result.count || busy}
                onClick={async () => {
                  wait(true);
                  try {
                    show({
                      ...(await action("bulk", {
                        rows,
                        mode,
                        warehouse,
                        commit: true,
                      })),
                      done: true,
                    });
                  } finally {
                    wait(false);
                  }
                }}
              >
                Import valid rows
              </button>
            )}
          </>
        )}
      </div>
      {rows.length > 0 && (
        <>
          <h3>Preview</h3>
          <Report rows={rows} />
        </>
      )}
    </div>
  );
}

function Finance({ collections = false }) {
  const { records, customers, pos, user } = useShop();
  const rows = records.filter(
    (r: any) => r.kind === "drawer" && (!pos || r.actor === user.id),
  );
  const event = rows[0]?.data.event === "Open" ? "Close" : "Open";
  return (
    <div
      className="stack"
      data-drawer={pos && !collections ? event : undefined}
    >
      {pos && !collections ? (
        <div className="panel">
          <Form kind="drawer" extra={{ event }} submit={event + " drawer"}>
            <Field
              name="amount"
              type="number"
              step=".01"
              label={event + " cash count"}
            />
          </Form>
        </div>
      ) : (
        <>
          <div className="panel">
            <h3>Record collection</h3>
            <Form kind="collection" submit="Record payment">
              <Field
                name="buyer"
                label="Customer"
                options={customers
                  .filter((c: any) => Number(c.balance) > 0)
                  .map((c: any) => ({
                    id: c.id,
                    name: c.code + " · " + c.name + " · " + money(c.balance),
                  }))}
              />
              <Field name="amount" type="number" step=".01" />
              <Field
                name="method"
                options={["Cash", "Bank Transfer", "Card", "Cheque", "Other"]}
              />
              <Field name="reference" />
            </Form>
          </div>
          <h3>Customer balances</h3>
          <Report
            rows={customers
              .filter((c: any) => +c.balance !== 0)
              .map((c: any) => ({
                code: c.code,
                name: c.name,
                balance: c.balance,
                credit: c.credit,
              }))}
          />
          <h3>Collections</h3>
          <Report
            rows={records
              .filter((r: any) => r.kind === "collection")
              .map((r: any) => ({ date: r.created, ...r.data }))}
          />
        </>
      )}
      <h3>Cash drawer history</h3>
      <Report
        rows={rows.map((r: any) => ({
          date: r.created,
          staff: r.actor,
          ...r.data,
        }))}
      />
    </div>
  );
}
function Scanner({ onCode }: any) {
  const [scanning, start] = useState(false),
    [supported, enable] = useState(false);
  const video = useRef<HTMLVideoElement>(null),
    { say } = useShop();
  useEffect(
    () => enable("BarcodeDetector" in window && !!navigator.mediaDevices),
    [],
  );
  useEffect(() => {
    if (!scanning) return;
    let cancelled = false,
      stream: MediaStream,
      timer: any;
    async function open() {
      try {
        const scanner = new (window as any).BarcodeDetector();
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        video.current!.srcObject = stream;
        await video.current!.play();
        async function scan() {
          if (cancelled) return;
          const codes = await scanner.detect(video.current).catch(() => []);
          if (codes.length && !cancelled) {
            onCode(codes[0].rawValue);
            start(false);
          } else if (!cancelled) timer = setTimeout(scan, 200);
        }
        scan();
      } catch {
        say("Camera unavailable. Enter the barcode in search.");
        start(false);
      }
    }
    open();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [scanning]);
  return supported ? (
    <>
      <button
        type="button"
        className="outline"
        onClick={() => start(!scanning)}
      >
        <Camera />
        {scanning ? "Stop scanning" : "Scan barcode"}
      </button>
      {scanning && (
        <div className="scanFrame">
          <video ref={video} muted playsInline />
        </div>
      )}
    </>
  ) : null;
}

function BottomNav() {
  const { path, user, feed } = useShop();
  if (
    path.startsWith("/product/") ||
    path === "/checkout" ||
    path.startsWith("/invoice")
  )
    return null;
  return (
    <div className="bottomNav">
      {[House, Shop, Heart, Bell, UserRound].map((I, i) => {
        const href = [
          "/",
          "/shop",
          "/wishlist",
          user ? "/account/notifications" : "/notifications",
          user ? "/account" : "/login",
        ][i];
        return (
          <a key={href} href={href} className={path === href ? "active" : ""}>
            {i === 3 && feed.unread > 0 && <b>{feed.unread}</b>}
            <I />
            {["Home", "Shop", "Saved", "Alerts", "Profile"][i]}
          </a>
        );
      })}
    </div>
  );
}
function CompareBar() {
  const { compare } = useShop();
  return compare.length ? (
    <div className="between compareBar">
      <b>{compare.length} of 3 selected</b>
      <a href="/compare">
        Compare products <ArrowRight size={16} />
      </a>
    </div>
  ) : null;
}
function Comparison() {
  const { products, compare, compareItem, change } = useShop();
  return (
    <div className="wrap">
      <Crumb>Compare</Crumb>
      <Heading title="Compare products" link="/shop" text="Select products" />
      {compare.length >= 2 && (
        <SplitView
          items={products.filter((p: any) => compare.includes(p.id))}
        />
      )}
      {!compare.length ? (
        <Empty text="Select up to three products from the shop" />
      ) : (
        <div className="comparison">
          {products
            .filter((p: any) => compare.includes(p.id))
            .map((p: any) => (
              <div key={p.id} className="panel stack">
                <button
                  aria-label="Remove selection"
                  onClick={() => compareItem(p.id)}
                >
                  <X />
                </button>
                <img src={productPhoto(p)} />
                <a href={url(p)}>
                  <h3>{p.name}</h3>
                </a>
                {[
                  p.brand,
                  p.details,
                  money(p.price),
                  p.warranty + " days",
                  p.stock ? "Available" : "Sold out",
                ].map((v, i) => (
                  <div className="line" key={i}>
                    <small>
                      {
                        [
                          "Brand",
                          "Model details",
                          "Price",
                          "Warranty",
                          "Stock",
                        ][i]
                      }
                    </small>
                    {v}
                  </div>
                ))}
                <button
                  disabled={!p.stock}
                  className="solid"
                  onClick={() => change({ [p.id]: 1 })}
                >
                  Add to Cart
                </button>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
function Discovery() {
  const { products } = useShop();
  const reviews = products.flatMap((p: any) =>
    p.reviews.map((r: any) => ({ ...r, p })),
  );
  const bundle = products.filter((p: any) =>
    ["iphone", "case", "adapter", "cable"].includes(p.id),
  );
  return (
    <>
      {bundle.length === 4 && (
        <>
          <Heading
            title="Frequently bought together"
            link="/product/iphone#bundle"
            text="Build your bundle"
          />
          <a className="kit" href="/product/iphone#bundle">
            {bundle.map((p: any) => (
              <span key={p.id}>
                <img loading="lazy" src={productPhoto(p)} />
                {p.name}
              </span>
            ))}
          </a>
        </>
      )}
      {reviews.length > 0 && (
        <>
          <Heading title="Customer reviews" />
          <div className="panels">
            {reviews.slice(0, 4).map((r: any, i: number) => (
              <div key={i} className="panel">
                <span className="stars">{"★".repeat(r.stars)}</span>
                <p>{r.text}</p>
                <b>{r.customer.name}</b> ·{" "}
                <a href={url(r.p) + "#reviews"}>{r.p.name}</a>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}

function Recovery() {
  const { enabled, config } = useShop(),
    [sent, set] = useState(false);
  return (
    <div className="auth customerAuth">
      <div className="panel">
        <div className="authMark">
          <ShieldCheck />
        </div>
        <h1>Reset password</h1>
        {enabled.email ? (
          <>
            <p>
              {sent
                ? "If the address is registered, use the six-digit code within ten minutes."
                : "Enter the email used for your account."}
            </p>
            <Form
              kind={sent ? "resetPassword" : "recover"}
              submit={sent ? "Reset password" : "Send code"}
              done={() => (sent ? go("/login") : set(true))}
            >
              <Field wide name="email" type="email" />
              {sent && (
                <>
                  <Field wide name="otp" label="Email code" />
                  <Field
                    wide
                    type="password"
                    name="password"
                    label="New password"
                  />
                  <Field
                    wide
                    type="password"
                    name="confirm"
                    label="Confirm password"
                  />
                </>
              )}
            </Form>
          </>
        ) : (
          <>
            <p>
              Email resets are currently unavailable. Contact the store for
              account recovery.
            </p>
            <a href={"tel:" + config.phone}>{config.phone}</a>
            <a href="/contact">Contact support</a>
          </>
        )}
        <a href="/login">Return to sign in</a>
      </div>
    </div>
  );
}
function Verification({ purpose }: any) {
  const { user } = useShop(),
    [sent, set] = useState(false);
  return user.profile[purpose + "Verified"] ===
    (purpose === "email" ? user.email : user.phone) ? (
    <p>{purpose} verified</p>
  ) : (
    <Form
      kind="verify"
      extra={{ purpose }}
      submit={sent ? "Confirm code" : "Verify " + purpose}
      done={(r: any) => (r.challenge ? set(true) : location.reload())}
    >
      {sent && <Field wide name="otp" label="Six-digit code" />}
    </Form>
  );
}
function Security() {
  const { user, enabled } = useShop();
  return (
    <div className="panel stack">
      <h3>Profile photo</h3>
      <Form kind="preferences" submit="Update photo">
        <Field
          wide
          name="file"
          type="file"
          label="Choose a photo up to 2 MB"
          accept="image/*"
        />
      </Form>
      <h3>Account verification</h3>
      {enabled.email ? (
        <Verification purpose="email" />
      ) : (
        <p>Email verification is unavailable.</p>
      )}
      {enabled.sms ? (
        <Verification purpose="mobile" />
      ) : (
        <p>Mobile verification is unavailable.</p>
      )}
      <h3>Two-factor authentication</h3>
      {enabled.email && user.profile.emailVerified === user.email ? (
        <Form
          kind="preferences"
          extra={{ twoFactor: !user.profile.twoFactor }}
          submit={
            user.profile.twoFactor
              ? "Disable email codes"
              : "Enable email codes"
          }
        >
          <Field
            wide
            type="password"
            name="password"
            label="Current password"
          />
        </Form>
      ) : (
        <p>Requires verified email.</p>
      )}
    </div>
  );
}
function AccountTools({ title }: any) {
  const { user, orders, products, config, change, say } = useShop(),
    pr = user.profile;
  const [amounts, update] = useState<any>({}),
    [term, set] = useState("");
  if (title === "Payment Methods")
    return (
      <div className="panel stack">
        <h3>Default payment at checkout</h3>
        <p>
          Choose how you prefer to pay. You can change this before placing each
          order.
        </p>
        <Form
          kind="preferences"
          submit="Save payment preference"
          done={() => say("Payment preference updated")}
        >
          <Field
            wide
            name="payment"
            options={["Cash", "COD", "Bank Transfer"]}
            value={pr.payment || "Cash"}
          />
        </Form>
        <Heading title="Payment history" />
        <Orders />
      </div>
    );
  if (title === "My Reviews") {
    const mine = products.filter((p: any) =>
      p.reviews.some((r: any) => r.mine),
    );
    return mine.length ? (
      <div className="panels">
        {mine.map((p: any) => {
          const r = p.reviews.find((r: any) => r.mine);
          return (
            <div className="panel" key={p.id}>
              <h3>{p.name}</h3>
              {r.stars}/5<p>{r.text}</p>
              <a href={url(p) + "#reviews"}>Update review</a>
            </div>
          );
        })}
      </div>
    ) : (
      <Empty text="You haven’t reviewed any products yet" />
    );
  }
  if (title === "Notifications") return <Feed />;
  const approved = ["Dealer", "Wholesale"].includes(user.role);
  return (
    <div className="stack">
      <div className="panels">
        <div className="panel stack">
          <h3>{pr.business || user.name}</h3>
          <p>
            {user.role === "Pending" ? "Awaiting approval" : user.role} ·{" "}
            {user.code}
          </p>
          {pr.br && (
            <p>
              BR {pr.br} · {pr.businessAddress || pr.address}
            </p>
          )}
          {pr.document && (
            <p>Certificate {approved ? "approved" : "submitted for review"}</p>
          )}
          {user.role === "Retail" && (
            <a className="solid" href="/wholesale/register">
              Apply for wholesale
            </a>
          )}
        </div>
        <div className="panel stack">
          <h3>Business support</h3>
          <a href={"tel:" + config.phone}>{config.phone}</a>
          <a href={"mailto:" + config.email}>{config.email}</a>
          <a href="/account/billing">
            Invoices and payments <ArrowRight />
          </a>
        </div>
      </div>
      {approved && (
        <>
          <div className="panel stack">
            <h3>Bulk order</h3>Trade rates apply from one unit. Credit limit{" "}
            {money(user.credit)}
            <input
              type="search"
              placeholder="Search products or codes"
              onChange={(e) => set(e.target.value)}
            />
            {products
              .filter((p: any) => match(p, term))
              .map((p: any) => (
                <label className="between line" key={p.id}>
                  {p.name} · {money(p.price)}
                  {p.deal ? " · Offer" : ""}
                  <input
                    style={{ width: 88 }}
                    disabled={!p.stock}
                    type="number"
                    min={0}
                    max={p.stock}
                    value={amounts[p.id] || ""}
                    placeholder="0"
                    onChange={(e) =>
                      update({
                        ...amounts,
                        [p.id]: Math.min(
                          p.stock,
                          Math.max(0, Math.trunc(+e.target.value)),
                        ),
                      })
                    }
                  />
                </label>
              ))}
            <button
              className="solid"
              disabled={!Object.values(amounts).some(Boolean)}
              onClick={() => {
                if (change(amounts)) go("/cart");
              }}
            >
              Add selected to cart
            </button>
          </div>
          <Heading title="Business orders" />
          <Orders />
        </>
      )}
    </div>
  );
}
function Certificate() {
  const ref = useRef<HTMLInputElement>(null),
    [file, set] = useState<File>(),
    [preview, show] = useState(""),
    [error, msg] = useState("");
  useEffect(() => {
    const src = file ? URL.createObjectURL(file) : "";
    show(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  function choose(f?: File) {
    const valid =
      f &&
      [
        "application/pdf",
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/avif",
      ].includes(f.type) &&
      f.size <= 5242880;
    msg(f && !valid ? "Choose PDF, JPG, PNG, AVIF or WebP up to 5 MB." : "");
    const dt = new DataTransfer();
    if (valid) dt.items.add(f);
    ref.current!.files = dt.files;
    set(valid ? f : undefined);
  }
  return (
    <div
      className="wide upload"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        choose(e.dataTransfer.files[0]);
      }}
    >
      <input
        ref={ref}
        required
        name="file"
        type="file"
        aria-label="BR certificate"
        accept=".pdf,.png,.jpg,.jpeg,.avif,.webp"
        onChange={(e) => choose(e.target.files?.[0])}
      />
      <button type="button" onClick={() => ref.current?.click()}>
        <Upload />
        {file ? "Replace certificate" : "Drop BR certificate here or browse"}
      </button>
      <small>PDF, JPG, PNG, WebP or AVIF · Up to 5 MB</small>
      {file && (
        <>
          <a target="_blank" rel="noreferrer" href={preview}>
            {file.type !== "application/pdf" && preview && (
              <img width="50" src={preview} />
            )}
            Preview {file.name}
          </a>
          <button type="button" onClick={() => choose()}>
            Remove
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

const pages: Record<string, [string, string]> = {
  "/about": [
    "About Xmart",
    "Xmart brings phones, replacement parts and accessories together in Colombo. Shop individually or register a business to access approved trade pricing.",
  ],
  "/contact": [
    "Contact us",
    "Send the store team a question about availability, delivery or an order. Include your invoice number if you have one.",
  ],
  "/stores": [
    "Our stores",
    "Collect your order in Colombo. Call ahead to confirm availability and the pickup location.",
  ],
  "/terms": [
    "Terms and conditions",
    "Check the product model, compatibility, payment method and total before placing an order. Wholesale pricing requires approval. Credit is subject to a separate limit.",
  ],
  "/privacy": [
    "Privacy policy",
    "We use contact and delivery information to fulfil orders and registration documents to review wholesale applications. The cart and recent searches are saved in your browser. Change communication settings in your profile or contact the store about personal data.",
  ],
  "/shipping": [
    "Shipping policy",
    "Choose store pickup, courier delivery or PickMe at checkout. Delivery typically takes 1–3 days. Review delivery and packing charges before confirming. Tracking appears in My Orders when assigned.",
  ],
  "/refunds": [
    "Returns and refunds",
    "Request a return in your account within seven days of delivery. Add a photo, quantity and reason. Contact the team for free shipping instructions and submit tracking within three days of handover. The team will inspect the item before deciding on refund, credit or replacement.",
  ],
  "/warranty-policy": [
    "Warranty policy",
    "Coverage varies by product. The warranty period shown on your invoice starts at delivery. Keep your invoice number to check coverage and contact support for claims.",
  ],
  "/faq": [
    "Frequently asked questions",
    "Find help with orders, payment and delivery.",
  ],
};
function InfoLinks({ footer = false }) {
  const { social } = useShop();
  return (
    <div className={"infoLinks " + (footer ? "secondary" : "")}>
      {Object.entries(pages).map(([path, [name]]) => (
        <a key={path} href={path}>
          {name}
        </a>
      ))}
      {Object.entries(social)
        .filter(([, href]) => String(href).startsWith("https://"))
        .map(([name, href]) => (
          <a key={name} href={String(href)} rel="noreferrer" target="_blank">
            {name}
            <ArrowUpRight size={15} />
          </a>
        ))}
    </div>
  );
}
function Information() {
  const { config, path, user, social, content, query } = useShop(),
    published = content.find((x: any) => x.key === path),
    [sent, set] = useState(false),
    [title, copy] = published ? [published.title, published.copy] : pages[path];
  return (
    <div className="wrap info">
      <Crumb>
        <a href="/support">Support</a> › {title}
      </Crumb>
      <div className="checkout">
        <div className="stack">
          <h1>{title}</h1>
          {published?.image && (
            <img style={{ maxWidth: "100%" }} src={published.image} alt="" />
          )}
          <p style={{ whiteSpace: "pre-wrap" }}>{copy}</p>
          {path === "/stores" && <BranchList />}
          {path === "/contact" &&
            (sent ? (
              <div className="pale" role="status">
                Your message is in the store inbox.{" "}
                {user && <a href="/account/support">View sent messages</a>}
              </div>
            ) : (
              <Form kind="contact" submit="Send message" done={() => set(true)}>
                <Field name="name" value={user?.name} />
                <Field name="email" type="email" value={user?.email} />
                <label className="wide">
                  Message
                  <textarea
                    required
                    rows={5}
                    name="message"
                    maxLength={2500}
                    defaultValue={
                      typeof query.product === "string"
                        ? "Question about " + query.product.slice(0, 64) + " — "
                        : typeof query.order === "string"
                          ? "Order " + query.order.slice(0, 64) + " — "
                          : ""
                    }
                  />
                </label>
              </Form>
            ))}
          {path === "/faq" &&
            [
              [
                "How do I track a delivery?",
                "Open My Orders to see the current status and tracking reference.",
              ],
              [
                "Can I collect in Colombo?",
                "Yes. Select Pickup during checkout and confirm collection with the store.",
              ],
              [
                "How do I get wholesale pricing?",
                "Apply with a business registration certificate. Sign in with the same login once approved.",
              ],
            ].map(([q, a]) => (
              <details name="faq" key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          <div className="infoLinks">
            <a href="/account/orders">Track orders</a>
            <a href="/account/returns">Request a return</a>
            <a href="/warranty">Check warranty</a>
          </div>
        </div>
        <aside className="panel stack">
          <Shop />
          <h3>{config.name} Colombo</h3>
          {path !== "/stores" && <BranchList />}
          <a href={"tel:" + config.phone}>{config.phone}</a>
          <a href={"mailto:" + config.email}>{config.email}</a>
          {social.WhatsApp && <a href={social.WhatsApp}>WhatsApp support</a>}
        </aside>
      </div>
    </div>
  );
}

function MiniCart() {
  const { cart, products, change, room, count, openBag, extensions } =
    useShop();
  const ref = useRef<HTMLDialogElement>(null);
  const [remove, confirmRemove] = useState("");
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  const items = products.filter((p: any) => cart[p.id]);
  return (
    <dialog
      aria-label="Shopping bag"
      ref={ref}
      className="bag"
      onCancel={() => openBag(false)}
      onClick={(e) => {
        if (e.target === ref.current) openBag(false);
      }}
    >
      <div className="bagBody">
        <div className="between">
          <h2>Your bag · {count}</h2>
          <button aria-label="Close bag" onClick={() => openBag(false)}>
            <X />
          </button>
        </div>
        <div className="bagList">
          {!count && <p>Your bag is empty.</p>}
          {Object.keys(cart).map((id) => {
            const p = items.find((x: any) => x.id === id);
            return (
              <div key={id} className="bagRow">
                <img src={p?.image ? productPhoto(p) : "/missing.svg"} alt="" />
                <div>
                  {p ? (
                    <a href={url(p)}>
                      <b>{p.name}</b>
                    </a>
                  ) : (
                    "Unavailable product"
                  )}
                  <small>
                    {p?.plan?.variantGroup
                      ? p.plan.variations
                      : p &&
                        [storage(p), colour(p)].filter(Boolean).join(" · ")}
                  </small>
                  <div className="between">
                    {p && (
                      <Counter
                        max={cart[id] + room(p)}
                        value={cart[id]}
                        onChange={(n: number) => change({ [id]: n - cart[id] })}
                      />
                    )}
                    <strong>
                      {p &&
                        money(
                          cart[id] *
                            (p.allowExtension && extensions[id]
                              ? covered(p.price)
                              : p.price),
                        )}
                    </strong>
                  </div>
                  {remove === id ? (
                    <div className="between">
                      <button onClick={() => confirmRemove("")}>Keep</button>
                      <button
                        onClick={() => {
                          change({ [id]: -cart[id] });
                          confirmRemove("");
                        }}
                      >
                        Confirm removal
                      </button>
                    </div>
                  ) : (
                    <button onClick={() => confirmRemove(id)}>Remove</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {count ? (
          <>
            <div className="between">
              <b>Subtotal before discounts</b>
              <b>
                <Rolling
                  value={items.reduce(
                    (v: number, p: any) =>
                      v +
                      (p.allowExtension && extensions[p.id]
                        ? covered(p.price)
                        : p.price) *
                        cart[p.id],
                    0,
                  )}
                />
              </b>
            </div>
            <div className="bagActions">
              <a className="outline" href="/cart">
                View Cart
              </a>
              <a className="solid" href="/checkout">
                Checkout <ArrowRight />
              </a>
            </div>
          </>
        ) : (
          <a className="solid" href="/shop">
            Continue shopping
          </a>
        )}
      </div>
    </dialog>
  );
}

function useFeed(
  { user, alerts, products, messages: allMessages, wish, ready }: any,
  say: any,
) {
  const messages = allMessages.filter(
    (m: any) =>
      m.data.href?.startsWith("/account/orders") ||
      m.data.href?.startsWith("/invoice/") ||
      m.data.href?.startsWith("/product/"),
  );
  const [stockEvents, events] = useState<any[]>([]);
  const key = "stock-events-" + (user?.id || "guest");
  useEffect(() => {
    if (!ready) return;
    const past = JSON.parse(localStorage.getItem(key) || "{}");
    const next: any = {};
    for (const p of products)
      if (wish.includes(p.id)) {
        const available = p.stock > 0,
          old = past[p.id];
        next[p.id] =
          old?.available === available
            ? old
            : {
                available,
                time: new Date().toISOString(),
                show: !available || old?.available === false,
              };
      }
    for (const id of wish) if (!next[id] && past[id]) next[id] = past[id];
    localStorage.setItem(key, JSON.stringify(next));
    events(
      products
        .filter((p: any) => next[p.id]?.show)
        .map((p: any) => ({
          id: "stock-" + p.id + next[p.id].time,
          text:
            (next[p.id].available ? "Back in stock · " : "Out of stock · ") +
            p.name,
          href: url(p),
          time: next[p.id].time,
          icon: Bell,
        })),
    );
  }, [ready, wish, products.map((p: any) => p.id + ":" + p.stock).join("|")]);
  const [state, set] = useState<any>(user?.profile || {}),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (!user) set(JSON.parse(localStorage.getItem("guest-alerts") || "{}"));
  }, []);
  const latest = useRef(messages[0]?.id || "");
  useEffect(() => {
    if (messages[0] && messages[0].id !== latest.current) {
      latest.current = messages[0].id;
      say(messages[0].data.text);
    }
  }, [messages]);
  const notices: any[] = [
    ...messages.map((m: any) => ({
      id: m.id,
      time: m.created,
      text: m.data.text,
      href: m.data.href,
      icon: m.data.href?.startsWith("/product/")
        ? Bell
        : m.data.id
          ? Truck
          : BadgeCheck,
    })),
    ...alerts.flatMap((o: any) => {
      const base = {
        time: o.updated,
        href: "/account/orders#order-" + o.id,
        icon: Package,
      };
      return [
        {
          ...base,
          id: o.id + o.status,
          text: "Order " + o.id + " · " + o.status,
        },
        ...(o.paid
          ? [
              {
                ...base,
                id: o.id + "paid",
                text: "Payment received · " + money(o.total),
                href: "/invoice/" + o.id,
                icon: CreditCard,
              },
            ]
          : []),
        ...(o.tracking
          ? [
              {
                ...base,
                id: o.id + o.tracking,
                text: (o.courier || "Tracking") + " · " + o.tracking,
                icon: Truck,
              },
            ]
          : []),
      ];
    }),
    ...stockEvents,
  ]
    .filter((n) => !state.dismissed?.includes(n.id))
    .sort((a, b) => Date.parse(b.time || 0) - Date.parse(a.time || 0))
    .slice(0, 500);
  const unread = notices.filter((n) => !state.read?.includes(n.id)).length;
  async function change(key: string, id?: string) {
    if (busy) return;
    const ids = id ? [id] : notices.map((n) => n.id);
    const next = {
      ...state,
      [key]: Array.from(new Set([...(state[key] || []), ...ids])).slice(-500),
    };
    wait(true);
    try {
      if (user) {
        const r = await action("preferences", { [key]: ids });
        if (r.error) return say(r.error);
      } else localStorage.setItem("guest-alerts", JSON.stringify(next));
      set(next);
    } catch {
      say("Unable to update notifications");
    } finally {
      wait(false);
    }
  }
  return { notices, unread, busy, change, read: state.read || [] };
}
function Feed({ compact = false, close }: any) {
  const {
    feed: { notices, unread, busy, change, read },
    user,
  } = useShop();
  const [confirm, set] = useState(false);
  return (
    <section
      aria-label="Notifications"
      className={"feed " + (compact ? "feedDrop" : "panel")}
    >
      <div className="between">
        <h3>Notifications</h3>
        <span aria-live="polite">{unread} unread</span>
        {compact && (
          <button aria-label="Close notifications" onClick={close}>
            <X />
          </button>
        )}
      </div>
      {notices.length > 0 ? (
        <div className="between">
          {confirm ? (
            <>
              <button onClick={() => set(false)}>Cancel</button>
              <button
                disabled={busy}
                onClick={() => {
                  change("dismissed");
                  set(false);
                }}
              >
                Confirm clear all
              </button>
            </>
          ) : (
            <>
              <button disabled={busy || !unread} onClick={() => change("read")}>
                Mark all as read
              </button>
              <button onClick={() => set(true)}>Clear all</button>
            </>
          )}
        </div>
      ) : (
        <p>You’re up to date.</p>
      )}
      {notices.slice(0, compact ? 5 : 500).map((x: any) => (
        <div className="notice" key={x.id}>
          <x.icon size={18} />
          <a href={x.href}>
            {x.text}
            {x.time && (
              <small>
                Updated{" "}
                {new Date(x.time).toLocaleString("en-GB", {
                  timeZone: "Asia/Colombo",
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </small>
            )}
          </a>
          {read.includes(x.id) ? (
            <small>Read</small>
          ) : (
            <button disabled={busy} onClick={() => change("read", x.id)}>
              Mark read
            </button>
          )}
        </div>
      ))}
      {compact && (
        <a
          className="allNotes"
          href={user ? "/account/notifications" : "/notifications"}
        >
          View all notifications <ArrowRight size={15} />
        </a>
      )}
    </section>
  );
}

function Rewards() {
  const { accountHistory, ownPoints, config, user } = useShop();
  return (
    <details className="panel rewards">
      <summary>
        <Coins size={20} /> <Rolling value={ownPoints} count /> reward points
      </summary>
      <p>
        {config.earnEvery
          ? "Earn one point per " +
            money(config.earnEvery) +
            " on paid, delivered merchandise."
          : "Point earning is currently off."}{" "}
        {config.pointValue
          ? "Each point is worth " +
            money(config.pointValue) +
            " at online checkout."
          : ""}
      </p>
      <Report
        rows={accountHistory.map((r: any) => ({
          Date: date(r.created),
          Type: r.data.reason || "Payment",
          Reference: r.data.order || r.data.reference,
          Points: r.data.delta || 0,
          Amount: r.data.amount || 0,
        }))}
      />
    </details>
  );
}
function Suppliers() {
  const { suppliers, products, bookPolicy } = useShop();
  const accounts = suppliers.filter((r: any) => r.kind === "supplier");
  const requested = useShop().query.supplier;
  const [selected, pick] = useState(
    accounts.find((a: any) => a.id === requested)?.id || accounts[0]?.id || "",
  );
  const [section, tab] = useState("Statement");
  const account = accounts.find((x: any) => x.id === selected)?.data;
  const rows = suppliers.filter((r: any) => r.data.supplier === selected);
  const orders = rows.filter((r: any) => r.kind === "purchaseOrder");
  const open = orders.filter((r: any) => !r.data.closed);
  const sum = (kind: string) =>
    rows
      .filter((r: any) => r.kind === kind)
      .reduce((s: number, r: any) => s + r.data.amount, 0);
  const settled = sum("supplierPayment") + sum("supplierCredit");
  const balance = (account?.opening || 0) + sum("receipt") - settled;
  let running = account?.opening || 0;
  const age = accounts.map((supplier: any) => {
    const entries = suppliers.filter(
      (r: any) => r.data.supplier === supplier.id,
    );
    let credit = entries.reduce(
      (sum: number, r: any) =>
        sum +
        (["supplierCredit", "supplierPayment"].includes(r.kind)
          ? r.data.amount
          : 0),
      0,
    );
    const buckets = [0, 0, 0, 0, 0];
    for (const item of [
      { amount: supplier.data.opening },
      ...entries
        .filter((r: any) => r.kind === "receipt")
        .reverse()
        .map((r: any) => r.data),
    ]) {
      const paid = Math.min(item.amount, credit);
      credit -= paid;
      const days = (Date.now() - Date.parse(item.due)) / 86400000;
      buckets[
        !item.due ? 0 : days <= 0 ? 1 : days <= 30 ? 2 : days <= 60 ? 3 : 4
      ] += item.amount - paid;
    }
    return {
      Supplier: supplier.data.name,
      Undated: buckets[0] / 100,
      Current: buckets[1] / 100,
      "1–30 days": buckets[2] / 100,
      "31–60 days": buckets[3] / 100,
      "Over 60 days": buckets[4] / 100,
      Outstanding: buckets.reduce((a, b) => a + b, 0) / 100,
    };
  });
  const statement = rows
    .slice()
    .reverse()
    .filter((r: any) => r.data.amount)
    .map((r: any) => {
      const debit = r.kind === "receipt" ? r.data.amount : -r.data.amount;
      running += debit;
      return {
        Date: date(r.created),
        Type: r.kind,
        Reference: r.data.reference,
        Product: r.data.product || "",
        Qty: r.data.qty || "",
        Amount: debit / 100,
        Balance: running / 100,
        Due: r.data.due ? date(r.data.due) : "",
      };
    });
  return (
    <div className="stack supplier">
      <details name="supplier" className="panel" open={!accounts.length}>
        <summary>New supplier</summary>
        <Form kind="supplier" submit="Create supplier">
          <Field name="name" label="Supplier name" />
          <Field name="contact" label="Email or phone" />
          <Field
            name="opening"
            label="Opening payable (Rs.)"
            type="number"
            min="0"
            step=".01"
            optional
          />
          <Field
            name="terms"
            label="Payment terms (days)"
            value="30"
            min="1"
            type="number"
          />
        </Form>
      </details>
      {!!accounts.length && (
        <details name="supplier" className="panel">
          <summary>Payables ageing · All suppliers</summary>
          <p>
            Payments and credits offset the opening balance first, then receipts
            in date order. Undated balances have no recorded due date. All
            amounts in LKR.
          </p>
          <Report rows={age} />
        </details>
      )}
      {account && (
        <section className="stack" key={selected}>
          <div className="between">
            <select
              aria-label="Supplier"
              value={selected}
              onChange={(e) => {
                history.replaceState(null, "", "?supplier=" + e.target.value);
                pick(e.target.value);
                tab("Statement");
              }}
            >
              {accounts.map((a: any) => (
                <option key={a.id} value={a.id}>
                  {a.data.name}
                </option>
              ))}
            </select>
            <span>
              {account.contact} · Net {account.terms} days
            </span>
          </div>
          <div className="supplierStats">
            {[
              ["Opening", account.opening],
              ["Received", sum("receipt")],
              ["Payments & credits", settled],
              ["Outstanding", balance],
            ].map(([label, v]) => (
              <div key={label}>
                <small>{label}</small>
                <h3>{money(v / 100)}</h3>
              </div>
            ))}
          </div>
          <div className="tabs">
            {[
              "Statement",
              "Purchase order",
              "Receive goods",
              "Payment",
              "Credit",
            ].map((k) => (
              <button
                key={k}
                className={section === k ? "active" : ""}
                onClick={() => tab(k)}
              >
                {k}
              </button>
            ))}
          </div>
          {section === "Statement" ? (
            <Report rows={statement} />
          ) : section === "Purchase order" ? (
            <div className="panel">
              {bookPolicy.approvals ? (
                <a href="/admin/procurement">Request purchase approval →</a>
              ) : (
                <Form
                  kind="purchaseOrder"
                  extra={{ supplier: selected }}
                  submit="Issue purchase order"
                >
                  <Field name="reference" label="PO reference" />
                  <Field name="product" options={products} />
                  <Field name="qty" type="number" min="1" label="Units" />
                  <Field
                    name="unit"
                    label="Unit cost (Rs.)"
                    type="number"
                    min=".01"
                    step=".01"
                  />
                  <Field name="warehouse" value="Colombo" />
                </Form>
              )}
            </div>
          ) : section === "Receive goods" ? (
            <div className="panel">
              {open.length ? (
                <Form
                  kind="receipt"
                  extra={{ supplier: selected }}
                  submit="Receive and update stock"
                >
                  <Field
                    name="order"
                    wide
                    options={open.map((o: any) => ({
                      id: o.id,
                      name:
                        o.data.reference +
                        " · " +
                        o.data.name +
                        " · " +
                        (o.data.qty - o.data.received) +
                        " remaining",
                    }))}
                  />
                  <Field
                    name="qty"
                    type="number"
                    min="1"
                    label="Units received"
                  />
                  <Field name="reference" label="Delivery note reference" />
                </Form>
              ) : (
                <p>No open orders.</p>
              )}
            </div>
          ) : (
            <div key={section} className="panel">
              <Form
                kind={
                  section === "Payment" ? "supplierPayment" : "supplierCredit"
                }
                extra={{ supplier: selected }}
                submit={"Record " + section.toLowerCase()}
              >
                <Field
                  name="amount"
                  min=".01"
                  max={balance / 100}
                  step=".01"
                  type="number"
                />
                <Field name="reference" />
                <Field
                  name="method"
                  label={
                    section === "Payment" ? "Payment method" : "Credit reason"
                  }
                />
              </Form>
            </div>
          )}
          <h3>Purchase orders</h3>
          {orders.map((o: any) => (
            <div className="panel" key={o.id}>
              <div className="between">
                <b>
                  {o.data.reference} · {o.data.name}
                </b>
                <mark>
                  {o.data.received} / {o.data.qty} received
                </mark>
              </div>
              <p>
                {o.data.warehouse} · {money(o.data.unit / 100)} each ·{" "}
                {o.data.closed ? "Closed" : "Open"}
              </p>
              {!o.data.closed && (
                <details name="close-po">
                  <summary>Close unreceived balance</summary>
                  <Form
                    kind="closePurchase"
                    extra={{
                      supplier: selected,
                      order: o.id,
                      reference: o.data.reference,
                    }}
                    submit="Confirm closure"
                  >
                    <Field name="reason" wide />
                  </Form>
                </details>
              )}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

function SplitView({ items }: any) {
  const [percent, set] = useState(50);
  if (items.length < 2) return null;
  return (
    <section className="splitView">
      <div className="between">
        <b>{items[0].name}</b>
        <b>{items[1].name}</b>
      </div>
      <div>
        {items.slice(0, 2).map((p: any, i: number) => (
          <img
            alt={p.name}
            src={productPhoto(p)}
            key={p.id}
            style={{
              clipPath: i
                ? "inset(0 0 0 " + percent + "%)"
                : "inset(0 " + (100 - percent) + "% 0 0)",
            }}
          />
        ))}
        <i style={{ left: percent + "%" }} />
      </div>
      <input
        aria-label="Compare product photographs"
        type="range"
        value={percent}
        onChange={(e) => set(+e.target.value)}
      />
    </section>
  );
}
function Rolling({ value, count = false }: { value: number; count?: boolean }) {
  const format = count ? (n: number) => String(Math.round(n)) : money;
  const node = useRef<HTMLSpanElement>(null),
    old = useRef(0);
  useEffect(() => {
    const from = old.current;
    old.current = value;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let id = 0;
    const start = performance.now();
    function render(t: number) {
      const k = Math.max(0, Math.min(1, (t - start) / 320));
      if (node.current)
        node.current.textContent = format(
          from + (value - from) * (1 - (1 - k) ** 3),
        );
      if (k < 1) id = requestAnimationFrame(render);
    }
    id = requestAnimationFrame(render);
    return () => cancelAnimationFrame(id);
  }, [value, count]);
  return <span ref={node}>{format(value)}</span>;
}
function useScenes(path: string) {
  useEffect(() => {
    if (
      path.startsWith("/pos") ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const rich =
      !path.startsWith("/admin") &&
      matchMedia("(pointer:fine)").matches &&
      navigator.hardwareConcurrency > 4;
    function pointer(e: PointerEvent) {
      if (!rich) return;
      const target = (e.target as HTMLElement)?.closest?.<HTMLElement>(
        ".shopTile .picture,.copy .solid,.hero",
      );
      if (!target) return;
      const r = target.getBoundingClientRect(),
        x = (e.clientX - r.left) / r.width - 0.5,
        y = (e.clientY - r.top) / r.height - 0.5;
      target.style.setProperty("--dx", String(x));
      target.style.setProperty("--dy", String(y));
    }
    function ripple(e: MouseEvent) {
      const el = (e.target as HTMLElement).closest?.(
        ".fav,.steps button,.variants a,.alertTrigger,.tiles a",
      );
      if (!el) return;
      el.animate(
        [
          { transform: "scale(.93)" },
          { transform: "scale(1.03)" },
          { transform: "none" },
        ],
        { duration: 240 },
      );
    }
    document.addEventListener("pointermove", pointer, { passive: true });
    document.addEventListener("click", ripple);
    return () => {
      document.removeEventListener("pointermove", pointer);
      document.removeEventListener("click", ripple);
    };
  }, [path]);
}
function PickList({ order }: { order: any }) {
  const [picked, set] = useState<string[]>(order.info.picked || []);
  const [error, warn] = useState("");
  const queue = useRef(Promise.resolve());
  const items = (order.lines as any[]).flatMap((line) => line.picks);
  const total = items.reduce((sum, p) => sum + p.qty, 0);
  function scan(code: string) {
    queue.current = queue.current
      .then(async () => {
        const result = await action("scanPick", { id: order.id, code });
        warn(result.error || "");
        if (result.picked) set(result.picked);
      })
      .catch(() => warn("Connection interrupted. Refresh to check the count."));
  }
  return (
    <section className="pickList stack">
      <strong aria-live="polite">
        Picking · {picked.length} of {total} units
      </strong>
      <progress value={picked.length} max={total} aria-label="Units picked" />
      {Array.from(new Set<string>(items.map((p) => p.id))).map((id) => {
        const n = picked.filter((x) => x === id).length,
          max = items.filter((p) => p.id === id).reduce((s, p) => s + p.qty, 0);
        return (
          <span key={id + n} data-ready={n === max}>
            {n === max ? "✓ " : ""}
            {id} · {n}/{max}
          </span>
        );
      })}
      {picked.length < total && (
        <>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              scan(String(new FormData(form).get("barcode")));
              form.reset();
            }}
          >
            <input
              name="barcode"
              aria-label="Physical barcode"
              placeholder="Scan product barcode"
              required
            />
            <button className="outline">Check</button>
          </form>
          <Scanner onCode={scan} />
        </>
      )}
      {error && <small role="alert">{error}</small>}
    </section>
  );
}

function covered(price: number) {
  return (
    (Math.round(price * 100) + Math.round(Math.round(price * 100) * 0.3)) / 100
  );
}
function StockLabel({ stock }: { stock: number }) {
  return (
    <span className={"availability " + (stock ? "available" : "unavailable")}>
      {stock ? <Check size={13} /> : null}
      {stock ? "In stock" : "Out of stock"}
    </span>
  );
}
function CourierMark({ name, logo }: { name: string; logo?: string }) {
  if (logo) return <img className="courierMark" alt="" src={logo} />;
  const id = ["domex", "prompt", "koombiyo", "fardar"].find((x) =>
    name?.toLowerCase().includes(x),
  );
  return id ? (
    <img className="courierMark" alt="" src={"/" + id + ".webp"} />
  ) : (
    <Truck size={22} />
  );
}
function BankInfo({ bank }: any) {
  if (!bank) return null;
  return (
    <span className="bankDetails">
      {bank.logo ? <img alt="" src={bank.logo} /> : <CreditCard />}
      <span>
        <strong>{bank.bankName}</strong>
        <b>{bank.accountNumber}</b>
        <small>{bank.accountName}</small>
        {bank.branch && <small>{bank.branch} branch</small>}
      </span>
    </span>
  );
}
function BankSettings() {
  const { banks, say } = useShop();
  useEffect(() => {
    const show = () => {
      if (location.hash === "#banks")
        (document.getElementById("banks") as HTMLDetailsElement).open = true;
    };
    show();
    window.addEventListener("hashchange", show);
    return () => window.removeEventListener("hashchange", show);
  }, []);
  return (
    <details id="banks" name="settings" className="bankSettings">
      <summary>Bank transfer accounts ({banks.length})</summary>
      {banks.map((b: any) => (
        <div key={b.id} className="bankManage">
          <div className="between">
            <BankInfo bank={b.data} />
            <button
              aria-label={"Remove " + b.data.bankName}
              onClick={async () => {
                if (
                  await confirmAdmin(
                    "Remove this account from future checkouts?",
                  )
                ) {
                  const r = await action("removeBank", { id: b.id });
                  if (r.error) say(r.error);
                  else location.reload();
                }
              }}
            >
              <Trash2 />
            </button>
          </div>
          <details name="bankEdit">
            <summary>Edit account</summary>
            <BankForm entry={b} />
          </details>
        </div>
      ))}
      <BankForm />
    </details>
  );
}
function BankForm({ entry }: any) {
  return (
    <Form
      kind="bank"
      extra={{ id: entry?.id }}
      submit={entry ? "Save bank account" : "Add bank account"}
    >
      <Field name="bankName" label="Bank name" value={entry?.data.bankName} />
      <Field name="branch" label="Branch" value={entry?.data.branch} optional />
      <Field
        name="accountNumber"
        label="Account number"
        value={entry?.data.accountNumber}
      />
      <Field
        name="accountName"
        label="Account holder"
        value={entry?.data.accountName}
      />
      <Field
        type="file"
        name="file"
        accept="image/*"
        label="Bank logo · 2 MB"
        optional
      />
    </Form>
  );
}
function MethodSettings({ config }: any) {
  return (
    <section className="methodSettings wide" id="methods">
      <h3>Payments & delivery</h3>
      {[
        [
          "onlinePayments",
          "Website checkout",
          ["Cash", "COD", "Bank Transfer", "PayHere", "Credit"],
        ],
        [
          "posPayments",
          "Sales terminal",
          ["Cash", "COD", "Bank Transfer", "Card terminal", "Split", "Credit"],
        ],
        [
          "deliveryMethods",
          "Delivery methods",
          ["Pickup", "Courier", "PickMe"],
        ],
      ].map(([k, label, values]: any) => (
        <Methods
          key={k}
          k={k}
          label={label}
          values={values}
          current={config[k]}
        />
      ))}
      <small>
        PayHere requires an active gateway. Credit is available to approved
        trade accounts only.
      </small>
      <div className="methodFields">
        {[
          ["cashNote", "Cash instructions"],
          ["codNote", "Cash on delivery instructions"],
          ["packing", "Courier packing fee (Rs.)"],
          ["delivery", "Default delivery / PickMe (Rs.)"],
        ].map(([k, label], i) => (
          <Field
            key={k}
            name={k}
            value={config[k]}
            label={label}
            type={i > 1 ? "number" : "text"}
            {...(i > 1 ? { min: 0, step: ".01" } : {})}
          />
        ))}
      </div>
    </section>
  );
}
function Methods({ k, label, values, current }: any) {
  const [selected, change] = useState<string[]>(
    current.split(",").map((x: string) => x.trim()),
  );
  return (
    <fieldset>
      <legend>{label}</legend>
      <input type="hidden" name={k} value={selected.join(", ")} />
      {values.map((v: string) => (
        <label key={v}>
          <input
            type="checkbox"
            checked={selected.includes(v)}
            onChange={(e) =>
              change(
                e.target.checked
                  ? [...selected, v]
                  : selected.filter((s) => s !== v),
              )
            }
          />
          {v === "COD" ? "Cash on delivery" : v}
        </label>
      ))}
    </fieldset>
  );
}
function Deposit({ order }: any) {
  const { user, banks, proofs = [], account } = useShop();
  if (order.buyer !== user?.id || order.info.payment !== "Bank Transfer")
    return null;
  const receipts = proofs.filter((p: any) => p.invoice === order.id);
  return (
    <section className="noPrint deposit stack">
      {receipts.map((p: any) =>
        ["pending", "mismatch"].includes(p.status) ? (
          <Receipt
            key={p.id + p.status + p.version}
            proof={p}
            order={order}
            banks={banks}
          />
        ) : (
          <small key={p.id}>
            {p.status} · {p.date} · {money(p.amount)}
          </small>
        ),
      )}
      {(order.status === "Payment pending" ||
        (order.paid && order.info.shortfall && account?.credit < 0)) && (
        <>
          <h3>
            {account?.credit < 0
              ? "Please settle your previous due"
              : "Complete your bank transfer"}
          </h3>
          <p>
            {receipts.some((r: any) => r.status === "verified") &&
            order.status === "Payment pending"
              ? "Please settle the remaining due before dispatch. "
              : ""}
            To settle all open bank invoices, pay{" "}
            {money(Math.max(0, (account?.due ?? order.total * 100) / 100))}.
            Verified deposits go to the oldest invoice first. Submit within
            three days.
          </p>
          {order.info.bank && <BankInfo bank={order.info.bank} />}
          <Receipt order={order} banks={banks} />
        </>
      )}
    </section>
  );
}
function Brand() {
  return (
    <span className="wordmark">
      <img src="/xmart-light.webp" alt="XMART" className="xLight" />
      <img src="/xmart-dark.webp" alt="XMART" className="xDark" />
    </span>
  );
}
function WorkspaceMenu({ children, label, desk = false }: any) {
  const popup = useRef<HTMLDialogElement>(null);
  const [mobile, set] = useState(false);
  useEffect(() => {
    const m = matchMedia("(max-width: 980px)");
    const update = () => {
      if (!m.matches) popup.current?.close();
      set(m.matches);
    };
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, []);
  if (!mobile) return <aside className="panel side">{children}</aside>;
  return (
    <section className="workspaceTools">
      {desk && <Logo />}
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => popup.current?.showModal()}
      >
        <Menu size={19} />
        {label}
        <ChevronDown size={15} />
      </button>
      <dialog
        className="workspaceDrawer"
        ref={popup}
        aria-label={label + " navigation"}
        onClick={(e) => {
          if (e.target === popup.current) popup.current.close();
        }}
      >
        <aside className="panel side">
          <div className="between">
            <b>{desk ? label : "My account"}</b>
            <button
              aria-label="Close navigation"
              onClick={() => popup.current?.close()}
            >
              <X />
            </button>
          </div>
          {children}
        </aside>
      </dialog>
    </section>
  );
}

function ImagePicker({ photo = false, src, optional = false }: any) {
  const [preview, setPreview] = useState("");
  const [clear, remove] = useState(false);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  return (
    <div className="wide assetPicker">
      {!clear && (preview || src) && (
        <img
          className={photo ? "roundPhoto" : ""}
          alt={photo ? "Profile preview" : "Logo preview"}
          src={preview || src}
        />
      )}
      <label>
        {photo ? "Profile photo" : "Logo"}
        {optional ? "" : " *"} · Up to 2 MB
        <input
          type="file"
          accept="image/jpeg,image/webp,image/png,image/avif"
          name="file"
          required={!optional}
          disabled={clear}
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.setCustomValidity(
              file && file.size > 2097152 ? "Choose an image up to 2 MB" : "",
            );
            setPreview(file ? URL.createObjectURL(file) : "");
          }}
        />
      </label>
      {photo && src && (
        <label className="optIn">
          <input
            type="checkbox"
            name="removeAvatar"
            checked={clear}
            onChange={(e) => remove(e.target.checked)}
          />
          Remove photo
        </label>
      )}
    </div>
  );
}
function Directory({ courier = false }) {
  const { services, brandRecords, products, config } = useShop();
  const kind = courier ? "courier" : "brand";
  const pending = [...new Set<string>(products.map((p: any) => p.brand))]
    .filter((n) => n && !brandRecords.some((b: any) => b.name === n))
    .map((name) => ({ name, pending: true }));
  const list = courier ? services : [...pending, ...brandRecords];
  const [filter, search] = useState("");
  return (
    <div className="panel directory">
      <div className="between">
        <h2>{courier ? "Delivery services" : "Brand logos"}</h2>
        <input
          type="search"
          aria-label={"Find " + kind}
          placeholder={"Find a " + kind}
          value={filter}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <p>
        {courier
          ? "Checkout uses the selected service’s delivery charge. Packing is charged separately."
          : "Every new brand needs a logo before it can be assigned to a product."}
      </p>
      {[
        null,
        ...list.filter((r: any) =>
          r.name.toLowerCase().includes(filter.trim().toLowerCase()),
        ),
      ].map((r) => {
        const edit = !!r && !r.pending;
        return (
          <details key={r?.name || ""} name="directory">
            <summary>
              {r?.logo ? (
                <img alt="" src={r.logo} />
              ) : !r ? (
                <Plus />
              ) : courier ? (
                <Truck />
              ) : (
                <Tag />
              )}
              <b>{r?.name || "Add " + kind}</b>
              {r && (
                <small>
                  {courier
                    ? r.active
                      ? money(r.charge)
                      : "Hidden"
                    : r.pending
                      ? "Add logo"
                      : "Edit logo"}
                </small>
              )}
              <span aria-hidden>+</span>
            </summary>
            <Form
              kind={kind}
              submit={(edit ? "Save " : "Add ") + kind}
              extra={{ edit }}
            >
              <Field
                name="name"
                label={courier ? "Courier name" : "Brand name"}
                value={r?.name}
                readOnly={!!r}
                maxLength={80}
              />
              {courier && (
                <>
                  <Field
                    name="charge"
                    label="Delivery charge (Rs.)"
                    type="number"
                    min={0}
                    step=".01"
                    value={r?.charge ?? config.delivery}
                  />
                  <Field
                    name="tracking"
                    wide
                    optional
                    label="Tracking URL · use {tracking} for the parcel number"
                    value={r?.tracking}
                    type="url"
                    placeholder="https://example.com/track/{tracking}"
                  />
                  <label className="wide optIn">
                    <input
                      type="checkbox"
                      name="active"
                      defaultChecked={r?.active ?? true}
                    />
                    Available at checkout
                  </label>
                </>
              )}
              {!courier && (
                <>
                  <Field
                    name="description"
                    optional
                    label="Brand description"
                    wide
                    value={r?.description}
                  />
                  <Field name="seo" optional label="SEO title" value={r?.seo} />
                  {r && (
                    <a href={"/shop?brand=" + enc(r.name)}>
                      View brand products ↗
                    </a>
                  )}
                </>
              )}
              <ImagePicker src={r?.logo} optional={courier || !!r?.logo} />
            </Form>
          </details>
        );
      })}
    </div>
  );
}

function GrantFields({ member, permissions }: any) {
  return (
    <div className="wide grantGrid">
      {(
        [
          ["Sales terminal", salesGrants],
          ["Administration", adminGrants],
        ] as const
      ).map(([label, items]) => (
        <fieldset key={label}>
          <legend>{label}</legend>
          {Object.entries(items).map(([key, name]) => (
            <label key={key}>
              <input
                type="checkbox"
                name={"grant_" + key}
                defaultChecked={
                  member
                    ? allowed(
                        {
                          ...member,
                          profile: { ...member.profile, disabled: false },
                        },
                        key,
                      )
                    : permissions?.includes(key)
                }
              />
              {name}
            </label>
          ))}
        </fieldset>
      ))}
    </div>
  );
}
function RoleSelect({ roles, value = "", onChange }: any) {
  return (
    <label className="wide field">
      Access role
      <select
        name="roleId"
        defaultValue={value}
        onChange={(e) => onChange?.(e.target.value)}
      >
        <option value="">
          {onChange ? "Individual permissions" : "Salesman"}
        </option>
        {roles.map((r: any) => (
          <option key={r.id} value={r.id}>
            {r.data.name}
          </option>
        ))}
      </select>
    </label>
  );
}
function Assignment({ member, roles }: any) {
  const [picked, pick] = useState(member.profile.roleId || "");
  const active = roles.find((r: any) => r.id === picked);
  return (
    <Form
      kind="permissions"
      extra={{ id: member.id }}
      submit="Save permissions"
    >
      <RoleSelect roles={roles} value={picked} onChange={pick} />
      {active ? (
        <div className="wide roleSummary">
          {active.data.permissions.map((k: string) => (
            <span key={k}>
              {
                ({ ...salesGrants, ...adminGrants } as Record<string, string>)[
                  k
                ]
              }
            </span>
          ))}
        </div>
      ) : (
        <GrantFields member={member} />
      )}
      <label className="wide">
        <input
          type="checkbox"
          name="disabled"
          defaultChecked={member.profile.disabled}
        />{" "}
        Disable access
      </label>
      <small className="wide">
        Saving signs this staff member out of existing sessions.
      </small>
    </Form>
  );
}
const roleTemplates: Record<string, string[]> = {
  "Store Manager": [
    "dashboard",
    "products",
    "gallery",
    "categories",
    "brands",
    "inventory",
    "orders",
    "slips",
    "tracking",
    "returns",
    "customers",
    "payments",
    "salesReport",
  ],
  "Inventory Manager": [
    "products",
    "inventory",
    "bulk",
    "purchase",
    "suppliers",
    "gallery",
  ],
  "Order Manager": [
    "orders",
    "slips",
    "tracking",
    "cancel",
    "returns",
    "payments",
  ],
  "Sales Staff": [
    "home",
    "new",
    "orders",
    "slips",
    "tracking",
    "reports",
    "drawer",
  ],
  "Marketing Manager": ["cms", "marketing", "coupon", "reviews", "gallery"],
  "Customer Support": ["support", "reviews", "returns"],
};
function Team() {
  const [preset, presetRole] = useState("");
  const { customers, roles, say } = useShop();
  const [q, setQ] = useState("");
  const employees = customers.filter((c: any) => c.role === "Sales");
  return (
    <div className="teamSpace stack">
      <section className="panel">
        <h3>Access roles</h3>
        <p>
          Assign shared permissions to a team. Only administrators can manage
          staff and roles.
        </p>
        <details name="editRole" className="newRole">
          <summary>
            <Plus /> Create role
          </summary>
          <Form kind="deskRole" submit="Save role">
            <label className="wide">
              Start with a permission template
              <select
                value={preset}
                onChange={(e) => presetRole(e.target.value)}
              >
                <option value="">Custom role</option>
                {Object.keys(roleTemplates).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <Field
              key={"name" + preset}
              name="name"
              label="Role name"
              maxLength={45}
              wide
              value={preset}
            />
            <GrantFields key={preset} permissions={roleTemplates[preset]} />
          </Form>
        </details>
        {roles.map((r: any) => {
          const count = employees.filter(
            (c: any) => c.profile.roleId === r.id,
          ).length;
          return (
            <details name="editRole" className="roleCard" key={r.id}>
              <summary>
                {r.data.name} · {count} assigned · {r.data.permissions.length}{" "}
                permissions
              </summary>
              <Form kind="deskRole" extra={{ id: r.id }} submit="Update role">
                <Field
                  name="name"
                  label="Role name"
                  maxLength={45}
                  value={r.data.name}
                  wide
                />
                <GrantFields permissions={r.data.permissions} />
                <small className="wide">
                  Changes apply to all assigned staff and end their current
                  sessions.
                </small>
              </Form>
              {!count && (
                <button
                  className="outline"
                  onClick={async () => {
                    if (await confirmAdmin("Delete this unassigned role?")) {
                      const result = await action("removeRole", { id: r.id });
                      if (result.error) say(result.error);
                      else location.reload();
                    }
                  }}
                >
                  Delete role
                </button>
              )}
            </details>
          );
        })}
      </section>
      <section className="panel">
        <h3>Staff accounts</h3>
        <details className="newRole">
          <summary>
            <Plus /> Add staff member
          </summary>
          <Form kind="staff" submit="Create sales account">
            <Field name="name" />
            <Field name="email" type="email" />
            <Field name="phone" />
            <Field name="password" type="password" />
            <RoleSelect roles={roles} />
          </Form>
        </details>
        <input
          type="search"
          aria-label="Search staff"
          placeholder="Search by name, email or phone"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {employees
          .filter((c: any) =>
            [c.name, c.phone, c.email]
              .join(" ")
              .toLowerCase()
              .includes(q.toLowerCase()),
          )
          .map((c: any) => (
            <details
              name="staff-permissions"
              className="staffRights"
              key={c.id}
            >
              <summary>
                {c.name} · {c.email}{" "}
                <mark>
                  {c.profile.disabled
                    ? "Disabled"
                    : roles.find((r: any) => r.id === c.profile.roleId)?.data
                        .name ||
                      (c.profile.permissions ? "Individual" : "Salesman")}
                </mark>
              </summary>
              <Assignment member={c} roles={roles} />
            </details>
          ))}
        {!employees.length && (
          <p>Add your first staff member to assign access.</p>
        )}
      </section>
    </div>
  );
}

function confirmAdmin(message: string) {
  return new Promise<boolean>((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "adminConfirm";
    const title = document.createElement("h2");
    title.innerText = message;
    title.id = "confirmActionTitle";
    dialog.setAttribute("aria-labelledby", title.id);
    dialog.append(title);
    for (const [label, value] of [
      ["Go back", "cancel"],
      ["Confirm", "ok"],
    ]) {
      const b = document.createElement("button");
      b.innerText = label;
      b.className = value === "ok" ? "solid" : "outline";
      b.onclick = () => dialog.close(value);
      dialog.append(b);
    }
    dialog.onclose = () => {
      resolve(dialog.returnValue === "ok");
      dialog.remove();
    };
    document.body.append(dialog);
    dialog.showModal();
  });
}
