"use client";
import { categoryPhoto, productPhoto } from "./photography";
import { useState } from "react";
import { CategoryPhotoField } from "./category-photo";
import { frameStyle } from "./category-frame";
import { BannerEditor } from "./banner-editor";
import { action } from "./action";
import { allowed } from "./access";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Search,
  Check,
  Package,
  Star,
  ExternalLink,
} from "lucide-react";

const money = (n: number) =>
  "Rs. " + n.toLocaleString("en-US", { maximumFractionDigits: 2 });
const day = (d: string) =>
  new Date(+new Date(d) + 19800000).toISOString().slice(0, 10);
function Strip({ items, render, placeholder = "Search records" }: any) {
  const [q, search] = useState(""),
    [page, go] = useState(0);
  const rows = items.filter((x: any) =>
    JSON.stringify(x).toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <div className="editStack">
      <div className="workBar">
        <Search />
        <input
          type="search"
          placeholder={placeholder}
          value={q}
          onChange={(e) => {
            search(e.target.value);
            go(0);
          }}
        />
        <small>{rows.length} results</small>
        <button
          aria-label="Previous records"
          disabled={!page}
          onClick={() => go(page - 1)}
        >
          <ChevronLeft />
        </button>
        {page + 1} / {Math.ceil(rows.length / 15) || 1}
        <button
          aria-label="Next records"
          disabled={(page + 1) * 15 >= rows.length}
          onClick={() => go(page + 1)}
        >
          <ChevronRight />
        </button>
      </div>
      {rows.slice(page * 15, page * 15 + 15).map(render)}
      {!rows.length && <p className="workPanel">No matching records.</p>}
    </div>
  );
}
async function change(kind: string, data: any, say: any) {
  const result = await action(kind, data);
  if (result.error) say(result.error);
  else location.reload();
}
export function CatalogTable({ shop, Report }: any) {
  const { products, say, user } = shop;
  const [q, set] = useState(""),
    [status, filter] = useState("All"),
    [sort, order] = useState("Recent"),
    [page, go] = useState(0),
    [checked, select] = useState<string[]>([]);
  const rows = products
    .filter(
      (p: any) =>
        [p.name, p.id, p.barcode, p.plan.sku, p.category, p.brand]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()) &&
        (status === "All" ||
          (status === "Active" && p.active) ||
          (status === "Hidden" && !p.active) ||
          (status === "Featured" && p.featured) ||
          (status === "Offers" && p.deal) ||
          (status === "Out of stock" && !p.stock)),
    )
    .sort((a: any, b: any) =>
      sort === "Recent"
        ? b.created.localeCompare(a.created)
        : sort === "Name"
          ? a.name.localeCompare(b.name)
          : sort === "Price"
            ? a.price - b.price
            : b.rank - a.rank,
    );
  const list = rows.slice(page * 20, page * 20 + 20);
  return (
    <div className="editStack">
      <div className="workBar">
        <Search />
        <input
          placeholder="Name, SKU or barcode"
          type="search"
          value={q}
          onChange={(e) => {
            set(e.target.value);
            go(0);
          }}
        />
        <select
          aria-label="Product status"
          onChange={(e) => {
            filter(e.target.value);
            go(0);
          }}
        >
          {[
            "All",
            "Active",
            "Hidden",
            "Featured",
            "Offers",
            "Out of stock",
          ].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="Sort products"
          onChange={(e) => {
            order(e.target.value);
            go(0);
          }}
        >
          {["Recent", "Name", "Price", "Best sellers"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <a className="solid" href="/admin/product">
          Add product <ArrowUpRight />
        </a>
      </div>
      <div className="workBar">
        <label>
          <input
            type="checkbox"
            checked={
              !!list.length && list.every((p: any) => checked.includes(p.id))
            }
            onChange={(e) =>
              select(e.target.checked ? list.map((p: any) => p.id) : [])
            }
          />{" "}
          Select page
        </label>
        {checked.length > 0 ? (
          <>
            <b>{checked.length} selected</b>
            {["Publish", "Hide", "Feature", "Unfeature"].map((s, i) => (
              <button
                className="outline"
                key={s}
                onClick={() => {
                  if (confirm(s + " " + checked.length + " selected products?"))
                    change(
                      "publishProducts",
                      {
                        ids: checked,
                        field: i < 2 ? "active" : "featured",
                        value: i % 2 === 0,
                      },
                      say,
                    );
                }}
              >
                {s}
              </button>
            ))}
            <button onClick={() => select([])}>Clear</button>
          </>
        ) : (
          <small>{rows.length} products</small>
        )}
      </div>
      <div className="workPanel stockRows">
        {list.map((p: any) => (
          <div className="stockLine" key={p.id}>
            <input
              type="checkbox"
              aria-label={"Select " + p.id}
              checked={checked.includes(p.id)}
              onChange={(e) =>
                select(
                  e.target.checked
                    ? [...checked, p.id]
                    : checked.filter((x) => x !== p.id),
                )
              }
            />
            <a href={"/admin/product?id=" + encodeURIComponent(p.id)}>
              <img alt="" src={productPhoto(p)} loading="lazy" />
              <span>
                <b>{p.name}</b>
                <small>
                  {p.id} · {p.brand} · {p.category}
                </small>
              </span>
            </a>
            <span>{money(p.price)}</span>
            <span>{p.stock} available</span>
            <mark>{p.active ? "Active" : "Hidden"}</mark>
          </div>
        ))}
        {!rows.length && <p>No matching products.</p>}
      </div>
      <div className="workBar">
        <button
          aria-label="Previous products"
          disabled={!page}
          onClick={() => go(page - 1)}
        >
          <ChevronLeft />
        </button>
        {page + 1} / {Math.ceil(rows.length / 20) || 1}
        <button
          aria-label="Next products"
          disabled={(page + 1) * 20 >= rows.length}
          onClick={() => go(page + 1)}
        >
          <ChevronRight />
        </button>
        {allowed(user, "bulk") && <a href="/admin/bulk">Bulk import</a>}
      </div>
      <details className="workPanel">
        <summary>Export filtered catalogue</summary>
        <Report
          rows={rows.map((p: any) => ({
            Code: p.id,
            SKU: p.plan.sku,
            Barcode: p.barcode,
            Product: p.name,
            Brand: p.brand,
            Category: p.category,
            Retail: p.price,
            Wholesale: p.trade,
            Stock: p.stock,
            Active: p.active,
          }))}
        />
      </details>
    </div>
  );
}

export function Summary({ shop }: any) {
  const { products, orders, customers, workspace, user } = shop;
  const sales = orders.filter((o: any) => o.paid && o.status !== "Cancelled");
  const revenue = sales.reduce((n: number, o: any) => n + Number(o.total), 0);
  const clients = customers
    .filter((c: any) => !["Sales", "Admin"].includes(c.role))
    .sort((a: any, b: any) => b.created.localeCompare(a.created));
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.now() + 19800000);
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - 5 + i);
    const month = d.toISOString().slice(0, 7);
    return [
      month,
      sales
        .filter((x: any) => day(x.created).startsWith(month))
        .reduce((n: number, x: any) => n + Number(x.total), 0),
    ] as const;
  });
  const peak = Math.max(1, ...months.map((x) => x[1]));
  return (
    <div className="workspacePanels">
      <div className="workStats wide">
        {[
          ["Paid revenue", money(revenue)],
          [
            "Average paid order",
            money(sales.length ? revenue / sales.length : 0),
          ],
          [
            "Delivered",
            sales.filter((o: any) => o.status === "Delivered").length,
          ],
          ["Products", products.length],
          ["Out of stock", products.filter((p: any) => !p.stock).length],
          ...(user.role === "Admin" ? [["Customers", clients.length]] : []),
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <b>{v}</b>
          </div>
        ))}
      </div>
      <section className="workPanel">
        <h3>Monthly paid sales</h3>
        {months.map(([k, v]) => (
          <div key={k} className="monthlyBar">
            <small>{k}</small>
            <span>
              <i style={{ width: (v / peak) * 100 + "%" }} />
            </span>
            {money(v)}
          </div>
        ))}
      </section>
      <section className="workPanel">
        <h3>Best sellers</h3>
        {[...products]
          .filter((p) => p.rank)
          .sort((a, b) => b.rank - a.rank)
          .slice(0, 5)
          .map((p) => (
            <div key={p.id} className="workLine">
              <img src={productPhoto(p)} alt="" />
              {p.name}
              <b>{p.rank} sold</b>
            </div>
          ))}
        {!products.some((p: any) => p.rank) && <p>No sales rankings yet.</p>}
      </section>
      {user.role === "Admin" && (
        <>
          <section className="workPanel">
            <h3>Recent customers</h3>
            {clients.slice(0, 5).map((c: any) => (
              <div className="workLine" key={c.id}>
                {c.name}
                <small>
                  {day(c.created)} · {c.role}
                </small>
              </div>
            ))}
          </section>
          <section className="workPanel">
            <h3>Recent activity</h3>
            {workspace.map((r: any) => (
              <div className="workLine" key={r.id}>
                {r.data.kind || r.data.event || r.data.status || "Update"}
                <small>{day(r.created)}</small>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
export function Reports({ shop, Report }: any) {
  const { orders, products } = shop;
  const [from, start] = useState(""),
    [to, end] = useState(""),
    [mode, choose] = useState("Daily");
  const base = orders.filter(
    (o: any) =>
      (!from || day(o.created) >= from) && (!to || day(o.created) <= to),
  );
  const groups = new Map<string, any>();
  for (const o of base) {
    const date = day(o.created),
      week = new Date(date);
    week.setUTCDate(week.getUTCDate() - ((week.getUTCDay() + 6) % 7));
    const key =
      mode === "Daily"
        ? date
        : mode === "Weekly"
          ? week.toISOString().slice(0, 10)
          : mode === "Monthly"
            ? date.slice(0, 7)
            : mode === "Annual"
              ? date.slice(0, 4)
              : mode === "Channel"
                ? o.channel
                : mode === "Payment"
                  ? o.info.payment
                  : mode === "Status"
                    ? o.status
                    : o.customer?.code || "Unknown";
    const r = groups.get(key) || {
      [mode]: key,
      Orders: 0,
      Paid: 0,
      Outstanding: 0,
      Cancelled: 0,
    };
    r.Orders++;
    if (o.status === "Cancelled") r.Cancelled++;
    else if (o.paid) r.Paid += +o.total;
    else r.Outstanding += +o.total;
    groups.set(key, r);
  }
  return (
    <section className="workPanel">
      <h3>Sales analysis</h3>
      <div className="workBar">
        <select
          aria-label="Group sales by"
          onChange={(e) => choose(e.target.value)}
        >
          {[
            "Daily",
            "Weekly",
            "Monthly",
            "Annual",
            "Payment",
            "Channel",
            "Status",
            ...(shop.user.role === "Admin" ? ["Customer"] : []),
          ].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <label>
          From
          <input
            type="date"
            value={from}
            onChange={(e) => start(e.target.value)}
          />
        </label>
        <label>
          To
          <input type="date" value={to} onChange={(e) => end(e.target.value)} />
        </label>
      </div>
      <Report key={mode + from + to} rows={[...groups.values()]} />
    </section>
  );
}

export function Tools({ page, shop, Field, Form, Report, pages, cats }: any) {
  const { workspace, products, user, orders, enabled, say, config } = shop;
  const [key, pick] = useState("hero"),
    [filter, by] = useState("All");
  if (page === "payments") {
    const rows = orders.map((o: any) => ({
      Order: o.id,
      Date: day(o.created),
      Method: o.info.payment,
      Reference: o.info.reference || o.info.paymentId || "—",
      Amount: o.total,
      Status:
        o.status === "Cancelled" ? "Cancelled" : o.paid ? "Paid" : "Pending",
    }));
    return (
      <div className="editStack">
        <div className="workBar">
          <select
            aria-label="Payment status"
            onChange={(e) => by(e.target.value)}
          >
            {["All", "Paid", "Pending", "Cancelled"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <small>
            PayHere · {enabled.card ? "Configured" : "Not configured"}
          </small>
          {allowed(user, "settings") && (
            <a href="/admin/settings#methods">Payment methods & banks</a>
          )}
          {allowed(user, "finance") && <a href="/admin/finance">Collections</a>}
        </div>
        <Report
          key={filter}
          linkOrders
          rows={rows.filter(
            (r: any) => filter === "All" || r.Status === filter,
          )}
        />
      </div>
    );
  }
  if (page === "reviews") {
    const rows = products.flatMap((p: any) =>
      p.reviews.map((r: any) => ({ ...r, name: p.name, id: p.id })),
    );
    return (
      <>
        <div className="workBar">
          <select
            aria-label="Review status"
            onChange={(e) => by(e.target.value)}
          >
            {["All", "Pending", "Approved", "Rejected"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </div>
        <Strip
          items={rows.filter(
            (r: any) => filter === "All" || filter === r.status,
          )}
          render={(r: any) => (
            <section className="workPanel" key={r.id + r.buyer}>
              <h3>
                {r.name} · {r.stars}/5
              </h3>
              <p>
                {r.customer.name} · {r.text}
              </p>
              <Form
                kind="moderate"
                extra={{ id: r.id, buyer: r.buyer }}
                submit="Save review decision"
              >
                <Field
                  name="status"
                  options={["Pending", "Approved", "Rejected"]}
                  value={r.status}
                />
                <Field
                  name="reply"
                  label="Public reply"
                  optional
                  value={r.reply}
                />
              </Form>
            </section>
          )}
        />
      </>
    );
  }
  if (page === "categories") {
    const names = Array.from(
      new Set<string>([
        ...cats,
        ...workspace.map((r: any) => r.data.name),
        ...products.map((p: any) => p.category),
      ]),
    );
    const fallback = (name: string) =>
      categoryPhoto(name) ||
      products.find((p: any) => p.category === name)?.image ||
      "/missing.svg";
    const records = new Map<string, any>(
      workspace.map((r: any) => [r.data.name, r.data]),
    );
    const ordered = [...names].sort(
      (a, b) =>
        (records.get(a)?.position ?? names.indexOf(a) + 1) -
        (records.get(b)?.position ?? names.indexOf(b) + 1),
    );
    const featured = ordered
      .filter((n) => records.get(n)?.active !== false)
      .slice(0, 9);
    const editor = (name: string) => {
      const c = workspace.find((r: any) => r.data.name === name)?.data;
      return (
        <Form
          kind="categories"
          submit={name ? "Save category" : "Create category"}
        >
          <Field name="name" value={name} readOnly={!!name} />
          <Field
            name="parent"
            optional
            options={names.filter((n) => n !== name)}
            value={c?.parent || ""}
          />
          <Field
            name="position"
            label="Display order"
            type="number"
            value={c?.position ?? names.indexOf(name) + 1}
          />
          <Field name="description" optional value={c?.description} />
          <CategoryPhotoField
            current={c?.image}
            fallback={fallback(name)}
            initial={c?.frame}
            canBrowse={allowed(user, "gallery") || allowed(user, "products")}
          />
          <label className="editSwitch">
            <input
              name="active"
              type="checkbox"
              defaultChecked={c?.active ?? true}
            />
            Show in category navigation
          </label>
        </Form>
      );
    };
    return (
      <div className="editStack">
        <details className="workPanel">
          <summary>Add category</summary>
          {editor("")}
        </details>
        <div className="workBar">
          <h3>Shop by Category</h3>
          <a href="/" target="_blank" rel="noopener">
            View homepage <ExternalLink size={15} />
          </a>
        </div>
        <p>
          Choose a category to change its photo. The first nine visible
          categories appear on the homepage.
        </p>
        <Strip
          placeholder="Search categories"
          items={ordered}
          render={(n: string) => {
            const c = workspace.find((r: any) => r.data.name === n)?.data;
            return (
              <details
                key={n}
                className="workPanel categoryRecord"
                name="category"
              >
                <summary>
                  <div className="categoryFrame">
                    <img
                      src={c?.image || fallback(n)}
                      style={frameStyle(c?.frame)}
                      alt=""
                      loading="lazy"
                    />
                  </div>
                  <span>
                    {c?.parent && c.parent + " / "}
                    {n}
                    <small>
                      {c?.active === false
                        ? "Hidden"
                        : featured.includes(n)
                          ? "Homepage · " + (featured.indexOf(n) + 1)
                          : "All categories"}{" "}
                      · {products.filter((p: any) => p.category === n).length}{" "}
                      products
                    </small>
                  </span>
                  <span>Edit photo</span>
                </summary>
                {editor(n)}
              </details>
            );
          }}
        />
      </div>
    );
  }
  if (page === "notifications") {
    const pending = orders.filter((o: any) =>
      ["Payment pending", "Placed", "Packed", "Handed to courier"].includes(
        o.status,
      ),
    );
    return (
      <div className="editStack">
        <div className="workPanel">
          <h3>Dispatch notification</h3>
          <Form
            kind="notifyTemplate"
            extra={{ key: "dispatch" }}
            submit="Save template"
          >
            <Field
              name="text"
              label="Message before courier and tracking number"
              wide
              value={
                workspace.find((r: any) => r.kind === "notifyTemplate")?.data
                  .text || "Dispatched"
              }
            />
          </Form>
        </div>
        <h3>Orders & deliveries</h3>
        <Report
          rows={pending.map((o: any) => ({
            Invoice: o.id,
            Status: o.status,
            Date: day(o.created),
            Payment: o.info.payment,
          }))}
        />
        <h3>Stock alerts</h3>
        <Report
          rows={products
            .filter((p: any) => p.stock <= (p.plan.threshold || 5))
            .map((p: any) => ({
              Product: p.name,
              Code: p.id,
              Available: p.stock,
            }))}
        />
        <h3>Returns</h3>
        <Report
          rows={workspace
            .filter((r: any) => r.kind === "return")
            .map((r: any) => ({
              Order: r.data.id,
              Status: r.data.status,
              Date: day(r.created),
            }))}
        />
      </div>
    );
  }
  const marketing = page === "marketing";
  const section = marketing ? "promo" : key;
  const record = workspace.find((r: any) => r.data.key === section)?.data;
  const draft = record?.draft;
  const options: any = {
    hero: "Homepage banners",
    sections: "Homepage sections",
    footer: "Footer description",
    navigation: "Navigation links",
    ...Object.fromEntries(Object.keys(pages).map((k) => [k, pages[k][0]])),
    ...Object.fromEntries(
      workspace
        .filter((r: any) => r.data.key?.startsWith("blog-"))
        .map((r: any) => [r.data.key, r.data.draft.title]),
    ),
    blog: "New blog post",
  };
  return (
    <div className="editStack">
      <section className="workPanel">
        <h3>
          {marketing ? "Storefront campaign" : "Website content"}
          <small>{record?.state || "Default"}</small>
        </h3>
        {!marketing && (
          <div className="workBar">
            <select
              aria-label="Content section"
              value={key}
              onChange={(e) => pick(e.target.value)}
            >
              {Object.keys(options).map((k) => (
                <option value={k} key={k}>
                  {options[k]}
                </option>
              ))}
            </select>
            {allowed(user, "categories") && (
              <a href="/admin/categories">
                Shop by Category photos <ArrowUpRight size={15} />
              </a>
            )}
          </div>
        )}
        {section === "hero" ? (
          <BannerEditor
            record={record}
            config={config}
            say={say}
            canBrowse={allowed(user, "gallery") || allowed(user, "products")}
          />
        ) : (
          <ContentForm
            key={section}
            {...{ marketing, section, draft, config, pages, Field, Form }}
          />
        )}
      </section>
      {marketing && (
        <>
          <h3>Newsletter subscribers</h3>
          <small>
            Export for your mailing provider. Publishing a campaign displays it
            on the homepage.
          </small>
          <Report
            rows={shop.recipients.map((x: any) => ({
              Email: x.email,
              Segment: x.segment,
            }))}
          />
        </>
      )}
    </div>
  );
}
function ContentForm({
  marketing,
  section,
  draft,
  config,
  pages,
  Field,
  Form,
}: any) {
  const special = ["footer", "sections", "navigation"].includes(section);
  const [title, set] = useState(
    draft?.title ??
      pages[section]?.[0] ??
      (section === "hero" ? config.title : ""),
  );
  const [copy, type] = useState(
    draft?.copy ??
      pages[section]?.[1] ??
      (section === "hero"
        ? "Genuine smartphones and accessories, delivered islandwide."
        : section === "navigation"
          ? "Home|/\nShop|/shop\nDeals|/deals\nSupport|/support"
          : section === "sections"
            ? "Featured smartphones\nBest sellers\nNew arrivals\nSpecial offers"
            : ""),
  );
  const [preview, see] = useState(draft?.image);
  return (
    <Form
      kind={marketing ? "marketing" : "cms"}
      extra={section === "blog" ? {} : { key: section }}
      submit="Save content"
    >
      {section === "blog" && (
        <Field
          name="key"
          label="Post key, starting with blog-"
          pattern="blog-[a-z0-9\\-]+"
          placeholder="blog-phone-guide"
        />
      )}
      {!special && (
        <Field
          name="title"
          wide
          value={title}
          onChange={(e: any) => set(e.target.value)}
        />
      )}
      <label className="wide">
        {section === "navigation"
          ? "One label and local link per line, separated by |"
          : section === "sections"
            ? "Section titles in order, one per line. Use a dash to hide a section."
            : "Content"}
        <textarea
          rows={5}
          required
          name="copy"
          value={copy}
          onChange={(e) => type(e.target.value)}
        />
      </label>
      {!special && (
        <>
          <Field
            name="file"
            type="file"
            label="Image · 2 MB"
            accept="image/*"
            onChange={(e: any) =>
              see(
                e.target.files[0]
                  ? URL.createObjectURL(e.target.files[0])
                  : draft?.image,
              )
            }
            optional
          />
          {(marketing || section === "hero") && (
            <Field
              name="link"
              label="Local link"
              value={draft?.link || "/shop"}
            />
          )}{" "}
          {draft?.image && (
            <label>
              <input name="clear" type="checkbox" />
              Remove image
            </label>
          )}
        </>
      )}
      <details className="wide">
        <summary>Preview</summary>
        {preview && (
          <img
            style={{ maxHeight: 230, maxWidth: "100%" }}
            src={preview}
            alt=""
          />
        )}
        <h3>{title}</h3>
        <p style={{ whiteSpace: "pre-wrap" }}>{copy}</p>
      </details>
      <Field
        name="state"
        label="Publication"
        value="Draft"
        options={["Draft", "Publish", "Unpublish"]}
      />
    </Form>
  );
}
