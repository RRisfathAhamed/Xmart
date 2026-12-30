import { snapshot } from "../deposits";
import { modules as erpModules, bookData, policy } from "../books";
import { publicSetup } from "../automation";
import { backups, mailReady, audience } from "../control";
import { brandList, courierList } from "../directory";
import { db, session, settings, trade, staff, clean } from "../db";
import { browse, facets } from "../catalog";
import { allowed, firstDesk, adminKey, firstAdmin } from "../access";
import { supplierKinds, points } from "../operations";
import Store from "../store";
import { redirect, notFound } from "next/navigation";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params, searchParams }: any) {
  const parts = (await params).path || [];
  if (parts[0] === "product" && parts[1]) {
    const row = await db.recordEntry.findUnique({
      where: { id: "merch-" + parts[1] },
    });
    const p = row?.data as any;
    return {
      ...(p?.seoTitle ? { title: p.seoTitle } : {}),
      ...(p?.seoDescription ? { description: p.seoDescription } : {}),
    };
  }
  if (parts[0] === "shop") {
    const brand = (await searchParams).brand;
    const b: any = brand && (await brandList()).find((x) => x.name === brand);
    if (b)
      return {
        ...(b.seo ? { title: b.seo } : {}),
        ...(b.description ? { description: b.description } : {}),
      };
  }
  return {};
}
export default async function Page({ params, searchParams }: any) {
  const path = "/" + ((await params).path || []).join("/"),
    query = await searchParams;
  const u = await session(),
    admin = u?.role === "Admin",
    work = staff(u?.role);
  if (!u && (path.startsWith("/invoice/") || path === "/warranty"))
    redirect(
      "/login?next=" +
        encodeURIComponent(
          path +
            (path === "/warranty" && typeof query.id === "string"
              ? "?id=" + encodeURIComponent(query.id)
              : ""),
        ),
    );
  const office = path.startsWith("/admin"),
    moduleName = path.split("/")[2] || "home";
  const inOffice = office && work && allowed(u, adminKey(moduleName));
  if (office && path !== "/admin/login" && !inOffice) redirect("/admin/login");
  if (path === "/admin/login" && firstAdmin(u)) redirect(firstAdmin(u)!);
  const manageClients = inOffice && moduleName === "customers",
    billing = inOffice && moduleName === "finance";
  const costing =
    inOffice && ["product", "products", "bulk"].includes(moduleName);
  if ((path.startsWith("/account") || path === "/checkout") && !u) redirect("/login?next=" + path);
  const config = await settings();
  const [brands, services] = await Promise.all([
    brandList(),
    courierList(config),
  ]);
  const desk = inOffice || (work && path.startsWith("/pos"));
  if (
    path.startsWith("/pos") &&
    u?.role === "Sales" &&
    (!["home", "orders", "new", "reports", "drawer", "collections"].includes(
      moduleName,
    ) ||
      !allowed(u, moduleName))
  ) {
    const route = firstDesk(u);
    if (!route) {
      if (firstAdmin(u)) redirect(firstAdmin(u)!);
      notFound();
    }
    redirect(route === "home" ? "/pos" : "/pos/" + route);
  }
  const listing = ["/shop", "/search", "/deals"].includes(path);
  const large =
    !desk && (await db.product.count({ where: { active: true } })) > 96;
  const filterData = listing || large ? await facets(u?.role) : null;
  const initial = listing
    ? await browse(
        new URLSearchParams({
          ...query,
          ...(path === "/deals" ? { deals: "1" } : {}),
        }),
        u?.role,
      )
    : null;
  const target = path.startsWith("/product/")
    ? await db.product.findFirst({
        where: { id: path.slice(9), active: true },
        select: { id: true, category: true, brand: true, group: true },
      })
    : null;
  const sample =
    large && !listing
      ? await db.product.findMany({
          where: { active: true },
          select: { id: true },
          take: 40,
          orderBy: [{ featured: "desc" }, { created: "desc" }],
        })
      : [];
  const relatives =
    target && large
      ? await db.product.findMany({
          where: {
            category: target.category,
            brand: target.brand,
            active: true,
          },
          select: { id: true },
          take: 24,
        })
      : [];
  const counts = new Map<string, number>(),
    recentSales = new Map<string, number>();
  if (path === "/" || path === "/shop") {
    const ranked = await db.$queryRaw<
      { id: string; units: bigint; recent: bigint }[]
    >`SELECT line->>'id' AS id,SUM((line->>'qty')::int) AS units,COALESCE(SUM((line->>'qty')::int) FILTER(WHERE "created">=NOW()-INTERVAL '30 days'),0) AS recent FROM "Sale" CROSS JOIN LATERAL jsonb_array_elements(lines) line WHERE paid AND status='Delivered' GROUP BY 1 ORDER BY units DESC`;
    for (const row of ranked) {
      counts.set(row.id, Number(row.units));
      recentSales.set(row.id, Number(row.recent));
    }
  }
  const collections =
    large && path === "/"
      ? await Promise.all([
          db.product.findMany({
            where: { active: true },
            select: { id: true },
            orderBy: { created: "desc" },
            take: 4,
          }),
          db.product.findMany({
            where: { active: true, deal: true },
            select: { id: true },
            orderBy: { created: "desc" },
            take: 4,
          }),
          db.product.findMany({
            where: { active: true, category: "Mobile Phones" },
            select: { id: true },
            orderBy: [{ featured: "desc" }, { created: "desc" }],
            take: 4,
          }),
        ])
      : [];
  const subset = [...sample, ...relatives, ...collections.flat()]
    .map((p) => p.id)
    .concat(["iphone", "case", "cable", "adapter", target?.id || ""]);
  if (path === "/" && large)
    subset.push(
      ...Array.from(counts.keys()).slice(0, 8),
      ...Array.from(recentSales)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([id]) => id),
    );
  if (target && large) {
    const plan = await db.recordEntry.findUnique({
      where: { id: "merch-" + target.id },
    });
    const group = (plan?.data as any)?.variantGroup;
    if (group)
      for (const sibling of await db.recordEntry.findMany({
        where: {
          kind: "merch",
          data: { path: ["variantGroup"], equals: group },
        },
        select: { id: true },
      }))
        subset.push(sibling.id.slice(6));
  }
  const all = await db.product.findMany({
    where:
      path === "/admin/gallery"
        ? { id: { in: [] } }
        : desk
          ? {}
          : { active: true, ...(large ? { id: { in: subset } } : {}) },
    orderBy: [{ featured: "desc" }, { barcode: "asc" }],
    include: {
      inventory: true,
      reviews: {
        select: {
          stars: true,
          buyer: true,
          text: true,
          customer: { select: { name: true } },
        },
      },
    },
  });
  const media = await db.recordEntry.findMany({
    where: {
      kind: "gallery",
      ...(path === "/admin/gallery" ? { id: { in: [] } } : {}),
      ...(large
        ? {
            OR: subset.map((id) => ({
              data: { path: ["product"], equals: id },
            })),
          }
        : {}),
    },
    orderBy: { id: "asc" },
  });
  const galleries = new Map<string, string[]>();
  for (const r of media) {
    const { product, image } = r.data as any;
    galleries.set(product, [...(galleries.get(product) || []), image]);
  }
  const requests =
    u &&
    (path === "/account/returns" || (inOffice && path === "/admin/returns"))
      ? await db.recordEntry.findMany({
          where: { kind: "return", ...(inOffice ? {} : { actor: u.id }) },
          orderBy: { created: "desc" },
        })
      : [];
  if (path === "/account/returns" && query.parcel) {
    const parcel = requests.find(
      (r) => r.id === query.parcel && r.actor === u?.id,
    );
    if (!parcel) notFound();
    const sale = await db.sale.findFirstOrThrow({
      where: { id: (parcel.data as any).id, buyer: u!.id },
    });
    const info = sale.info as any,
      shop = info.config || (await settings()),
      qr = await import("qrcode");
    return (
      <main className="invoice">
        <article className="sticker panel stack">
          <h1>Return parcel</h1>
          <b>{parcel.id}</b>
          <p>Invoice {sale.id}</p>
          <img alt="Return QR code" src={await qr.toDataURL(parcel.id)} />
          <h3>From</h3>
          {info.name} · {info.address || (u!.profile as any).address} ·{" "}
          {info.phone}
          <h3>To</h3>
          {shop.name} · {shop.address} · {shop.phone}
          <p>Return shipping paid by {shop.name}</p>
          <a href="/account/returns" className="noPrint">
            Back to returns
          </a>
          <p className="noPrint">
            Use Print in your browser to print this label.
          </p>
        </article>
      </main>
    );
  }
  const available = new Map<string, number>();
  for (const x of all) {
    if (!x.active) continue;
    const k = x.group ? "group:" + x.group : x.id;
    available.set(
      k,
      (available.get(k) || 0) +
        x.inventory
          .filter((s) => s.warehouse !== "Damaged")
          .reduce((a, s) => a + s.qty, 0),
    );
  }
  if (large) {
    const groups = Array.from(new Set(all.map((p) => p.group).filter(Boolean)));
    if (groups.length) {
      const others = await db.product.findMany({
        where: { active: true, group: { in: groups }, id: { notIn: subset } },
        select: {
          group: true,
          inventory: { where: { warehouse: { not: "Damaged" } } },
        },
      });
      for (const p of others)
        available.set(
          "group:" + p.group,
          (available.get("group:" + p.group) || 0) +
            p.inventory.reduce((s, x) => s + x.qty, 0),
        );
    }
  }
  const merch = new Map(
    (
      await db.recordEntry.findMany({
        where: {
          kind: "merch",
          ...(large ? { id: { in: all.map((x) => "merch-" + x.id) } } : {}),
        },
      })
    ).map((m) => [m.id, m.data as any]),
  );
  const ownPoints = u ? await points(db, u.id) : 0;
  const accountHistory =
    u && path.startsWith("/account")
      ? await db.recordEntry.findMany({
          where: {
            OR: [
              { kind: "points", actor: u.id },
              { kind: "collection", data: { path: ["buyer"], equals: u.id } },
            ],
          },
          orderBy: { created: "desc" },
        })
      : [];
  const suppliers =
    inOffice && path === "/admin/suppliers"
      ? await db.recordEntry.findMany({
          where: { kind: { in: supplierKinds } },
          orderBy: { created: "desc" },
        })
      : [];
  const moderation = new Map(
    (
      await db.recordEntry.findMany({
        where: {
          kind: "moderate",
          id: {
            in: all.flatMap((p) =>
              p.reviews.map((r) => "review:" + r.buyer + ":" + p.id),
            ),
          },
        },
      })
    ).map((r) => [r.id, r.data as any]),
  );
  const reviewing = inOffice && moduleName === "reviews";
  const products = all.map(({ cost, trade: wh, minimum, inventory, ...p }) => ({
    ...p,
    rank: counts.get(p.id) || 0,
    recentUnits: recentSales.get(p.id) || 0,
    ...(trade(u?.role) && !desk ? { retailReference: Number(p.price) } : {}),
    reviews: p.reviews
      .filter(
        (r) =>
          reviewing ||
          (moderation.get("review:" + r.buyer + ":" + p.id)?.status ||
            "Approved") === "Approved",
      )
      .map(({ buyer, ...r }) => ({
        ...(reviewing
          ? {
              buyer,
              status:
                moderation.get("review:" + buyer + ":" + p.id)?.status ||
                "Approved",
            }
          : {}),
        reply: moderation.get("review:" + buyer + ":" + p.id)?.reply || "",
        ...r,
        mine: buyer === u?.id,
      })),
    photos: galleries.get(p.id) || [],
    ...(path === "/admin/product" && query.id === p.id
      ? { originalImage: p.image }
      : {}),
    image:
      p.image === "/missing.svg"
        ? galleries.get(p.id)?.[0] || p.image
        : p.image,
    allowExtension: merch.get("merch-" + p.id)?.allowExtension === true,
    plan: {
      ...merch.get("merch-" + p.id),
      ...(!costing ? { dealer: undefined } : {}),
    },
    price: Number(
      trade(u?.role) && !desk
        ? (u?.role === "Dealer" && merch.get("merch-" + p.id)?.dealer) || wh
        : p.price,
    ),
    stock: available.get(p.group ? "group:" + p.group : p.id),
    ...(desk ? { inventory } : {}),
    ...(costing ? { cost, minimum, trade: wh } : {}),
  }));
  const orders =
    u && (desk || path.startsWith("/account") || path.startsWith("/invoice"))
      ? await db.sale.findMany({
          where:
            admin ||
            (inOffice &&
              [
                "home",
                "reports",
                "payments",
                "taxes",
                "reconciliation",
                "notifications",
              ].includes(moduleName))
              ? {}
              : inOffice && moduleName === "returns"
                ? { id: { in: requests.map((r) => (r.data as any).id) } }
                : work
                  ? {
                      OR: [
                        ...(allowed(u, "orders") &&
                        (path === "/pos/orders" || path.startsWith("/invoice/"))
                          ? [{ channel: "Web" }]
                          : []),
                        ...(!inOffice &&
                        (allowed(u, "home") ||
                          allowed(u, "reports") ||
                          allowed(u, "drawer"))
                          ? [{ agent: u.id }]
                          : []),
                      ],
                    }
                  : { buyer: u.id },
          orderBy: { created: "desc" },
          include: { customer: { select: { name: true, code: true } } },
        })
      : [];
  if (orders.length) {
    const labels = await db.recordEntry.findMany({
      where: {
        id: {
          in: orders
            .filter((x) => (x.info as any).delivery === "Courier")
            .map((x) => "tracking-" + x.id),
        },
      },
    });
    const byOrder = new Map(
      labels.map((r) => [r.id, (r.data as any).tracking]),
    );
    for (const o of orders)
      (o.info as any).tracking = byOrder.get("tracking-" + o.id) || null;
  }
  const customers =
    desk &&
    (admin ||
      manageClients ||
      billing ||
      [
        "/pos",
        "/pos/home",
        "/pos/collections",
        "/pos/orders",
        "/pos/reports",
      ].includes(path))
      ? await db.customer.findMany({
          ...(manageClients || billing
            ? { where: { role: { notIn: ["Admin", "Sales"] } } }
            : {}),
          select: {
            id: true,
            created: true,
            name: true,
            code: true,
            alias: true,
            role: true,
            ...(admin ||
            manageClients ||
            path === "/pos" ||
            path === "/pos/home"
              ? { phone: true, email: true }
              : {}),
            ...(admin ||
            manageClients ||
            billing ||
            path === "/pos/collections" ||
            path === "/pos" ||
            path === "/pos/home"
              ? { credit: true, balance: true }
              : {}),
            ...(admin || manageClients ? { profile: true } : {}),
          },
        })
      : [];
  const records = desk
    ? await db.recordEntry.findMany({
        where: {
          kind: {
            in: admin
              ? [
                  "purchase",
                  "coupon",
                  "return",
                  "audit",
                  "subscriber",
                  "support",
                  "drawer",
                  "collection",
                ]
              : inOffice
                ? (
                    {
                      support: ["support"],
                      purchase: ["purchase"],
                      finance: ["collection", "drawer"],
                      activity: ["audit"],
                      coupon: ["coupon"],
                    } as Record<string, string[]>
                  )[moduleName] || []
                : path === "/pos/collections"
                  ? ["collection"]
                  : path === "/pos/drawer"
                    ? ["drawer"]
                    : [],
          },
          ...(!admin && !inOffice ? { actor: u!.id } : {}),
        },
        orderBy: { created: "desc" },
        take: 200,
      })
    : [];
  const ledger: never[] = [];
  let print = {};
  if (path.startsWith("/invoice/")) {
    const o = orders.find((x) => x.id === path.split("/")[2]);
    if (!o) notFound();
    const qr = await import("qrcode"),
      bw = (await import("bwip-js/node")).default;
    const shipping =
      query.label === "1" &&
      allowed(u, "tracking") &&
      o.status !== "Cancelled" &&
      (o.paid || (o.info as any).payment === "COD") &&
      (o.info as any).tracking;
    if (query.label === "1" && !shipping) notFound();
    const bundle: { id: string; bar: string }[] = [];
    if (shipping) {
      const ids =
        typeof query.batch === "string" ? query.batch.split(",") : [o.id];
      if (
        ids.length > 200 ||
        ids[0] !== o.id ||
        new Set(ids).size !== ids.length
      )
        notFound();
      const lookup = new Map(orders.map((item) => [item.id, item]));
      for (const id of ids) {
        const item = lookup.get(id),
          info = item?.info as any;
        if (
          !item ||
          !info?.tracking ||
          info.delivery !== "Courier" ||
          (!item.paid && info.payment !== "COD") ||
          ![
            "Confirmed",
            "Picking",
            "Packed",
            "Handed to courier",
            "Delivered",
          ].includes(item.status)
        )
          notFound();
        const code = await bw.toBuffer({
          bcid: "code128",
          text: info.tracking,
          scale: 4,
          paddingwidth: 12,
          height: 10,
        });
        bundle.push({
          id,
          bar: "data:image/png;base64," + code.toString("base64"),
        });
      }
      await db.recordEntry.createMany({
        data: ids.map((id) => ({
          actor: u!.id,
          kind: "audit",
          data: { kind: "Courier label opened", id, batchSize: ids.length },
        })),
      });
    }
    print = {
      shipping: !!shipping,
      bundle,
      qr: await qr.toDataURL(
        (process.env.STORE_URL || "http://127.0.0.1:3017") +
          "/warranty?id=" +
          o.id,
      ),
      bar: shipping
        ? bundle[0].bar
        : "data:image/png;base64," +
          (
            await bw.toBuffer({
              bcid: "code128",
              text: shipping || o.id,
              scale: shipping ? 4 : 2,
              paddingwidth: shipping ? 12 : 0,
              height: 10,
            })
          ).toString("base64"),
    };
  }
  return (
    <Store
      key={path + JSON.stringify(query)}
      data={clean({
        path,
        onlineUsers:
          admin && path === "/admin"
            ? (
                await db.session.findMany({
                  where: { expires: { gt: new Date() } },
                  select: { user: true },
                  distinct: ["user"],
                })
              ).length
            : 0,
        enabled: {
          card: !!(
            process.env.PAYHERE_ID &&
            process.env.PAYHERE_SECRET &&
            process.env.STORE_URL?.startsWith("https://")
          ),
          email: !!process.env.EMAIL_WEBHOOK,
          sms: !!process.env.SMS_WEBHOOK,
        },
        social: {
          Instagram: process.env.INSTAGRAM_URL,
          Facebook: process.env.FACEBOOK_URL,
          WhatsApp: process.env.WHATSAPP_URL,
        },
        query,
        erp:
          inOffice && erpModules.includes(moduleName)
            ? await bookData(moduleName)
            : null,
        bookPolicy: inOffice ? await policy() : {},
        automation:
          admin && moduleName === "automation" ? await publicSetup() : null,
        archives: admin && path === "/admin/backups" ? await backups() : [],
        recipients:
          inOffice && ["marketing", "campaigns"].includes(moduleName)
            ? await audience()
            : [],
        mailEnabled:
          inOffice && moduleName === "campaigns" && (await mailReady()),
        taxRules:
          inOffice && ["taxes", "product"].includes(moduleName)
            ? (
                await db.recordEntry.findMany({ where: { kind: "taxRule" } })
              ).map(({ id, data }: any) => ({ ...data, id }))
            : [],
        zones:
          ["/checkout", "/pos", "/pos/home", "/cart"].includes(path) ||
          (inOffice && moduleName === "zones")
            ? (await db.recordEntry.findMany({ where: { kind: "zone" } }))
                .map(({ id, data }: any) => ({ ...data, id }))
                .filter((x) => x.active || inOffice)
            : [],
        taxAdjustments:
          inOffice && moduleName === "taxes"
            ? (
                await db.recordEntry.findMany({
                  where: {
                    kind: "return",
                    data: { path: ["taxRefund"], gt: 0 },
                  },
                  select: { id: true, data: true },
                })
              ).map(({ id, data }: any) => ({
                Return: id,
                Invoice: data.id,
                Decision: data.status,
                Tax: data.taxRefund,
              }))
            : [],
        callbacks:
          inOffice && moduleName === "reconciliation"
            ? (
                await db.recordEntry.findMany({
                  where: {
                    kind: "audit",
                    OR: [
                      "Card payment received",
                      "Late payment — reconcile",
                    ].map((status) => ({
                      data: { path: ["status"], equals: status },
                    })),
                  },
                })
              ).map(({ data }: any) => ({
                invoice: data.id,
                status: data.status,
                reference: data.reference,
              }))
            : [],
        emailStats:
          inOffice && moduleName === "campaigns"
            ? (
                await db.recordEntry.findMany({
                  where: {
                    kind: {
                      in: [
                        "queuedEmail",
                        "failedEmail",
                        "sendingEmail",
                        "acceptedEmail",
                        "skippedEmail",
                      ],
                    },
                  },
                })
              ).map(({ kind, data }: any) => ({
                kind,
                campaign: data.campaign,
              }))
            : [],
        content: (
          await db.recordEntry.findMany({
            where: { kind: { in: ["cms", "marketing", "categories"] } },
            orderBy: { created: "desc" },
          })
        ).flatMap(({ data: v, kind }: any) =>
          kind === "categories"
            ? [{ ...v, kind }]
            : v.live
              ? [{ ...v.live, key: v.key, kind }]
              : [],
        ),
        workspace: inOffice
          ? await db.recordEntry.findMany({
              where: {
                kind: {
                  in:
                    (
                      {
                        cms: ["cms"],
                        categories: ["categories"],
                        marketing: ["marketing"],
                        backups: ["verified"],
                        campaigns: ["campaign", "queuedCampaign"],
                        reconciliation: ["reconciled", "reversedMatch"],
                        notifications: ["notifyTemplate", "return"],
                        coupon: ["coupon"],
                        orders: ["orderNote", "audit"],
                        home: admin ? ["audit"] : [],
                      } as Record<string, string[]>
                    )[moduleName] || [],
                },
              },
              orderBy: { created: "desc" },
              ...(moduleName === "home" ? { take: 6 } : {}),
            })
          : [],
        products,
        large,
        filterData,
        initial,
        messages:
          u && !desk
            ? await db.recordEntry.findMany({
                where: { actor: u.id, kind: "notice" },
                orderBy: { created: "desc" },
                take: 100,
              })
            : [],
        alerts:
          u && !desk
            ? await db.sale
                .findMany({
                  where: { buyer: u.id },
                  orderBy: { updated: "desc" },
                  take: 100,
                  select: {
                    id: true,
                    status: true,
                    updated: true,
                    total: true,
                    paid: true,
                    info: true,
                  },
                })
                .then(async (rows) => {
                  const labels = await db.recordEntry.findMany({
                    where: { id: { in: rows.map((o) => "tracking-" + o.id) } },
                  });
                  const ids = new Map(
                    labels.map((x) => [x.id, (x.data as any).tracking]),
                  );
                  return rows.map(({ info, ...o }) => ({
                    ...o,
                    tracking: ids.get("tracking-" + o.id),
                    courier: (info as any).courier,
                  }));
                })
            : [],
        roles:
          admin && path === "/admin/staff"
            ? await db.recordEntry.findMany({
                where: { kind: "deskRole" },
                orderBy: { created: "asc" },
                select: { id: true, data: true },
              })
            : [],
        orders:
          !admin && inOffice
            ? orders.map((o) => ({
                id: o.id,
                channel: o.channel,
                total: o.total,
                status: o.status,
                created: o.created,
                paid: o.paid,
                lines:
                  moduleName === "returns"
                    ? (o.lines as any[]).map((l) => ({
                        name: l.name,
                        id: l.id,
                      }))
                    : [],
                info: {
                  payment: (o.info as any).payment,
                  ...(moduleName === "taxes"
                    ? {
                        tax: (o.info as any).tax,
                        includedTax: (o.info as any).includedTax,
                      }
                    : {}),
                  ...(moduleName === "reconciliation" ||
                  moduleName === "payments"
                    ? { reference: (o.info as any).reference }
                    : {}),
                  slip: Boolean((o.info as any).slip),
                },
              }))
            : orders,
        customers:
          !admin && manageClients
            ? customers.map((c: any) => ({
                ...c,
                profile: Object.fromEntries(
                  [
                    "business",
                    "disabled",
                    "address",
                    "city",
                    "district",
                    "br",
                    "type",
                    "interests",
                    "volume",
                    "document",
                  ].map((k) => [k, c.profile[k]]),
                ),
              }))
            : customers,
        records:
          admin || inOffice
            ? records
            : records.filter((x) => x.actor === u?.id),
        ledger,
        requests,
        print,
        suppliers,
        account:
          u &&
          !work &&
          (path.startsWith("/account") ||
            path.startsWith("/invoice/") ||
            path === "/checkout" ||
            path === "/cart")
            ? await snapshot(db, u.id)
            : null,
        parcels:
          u && !work && path === "/checkout"
            ? (
                await db.sale.findMany({
                  where: {
                    buyer: u.id,
                    channel: "Web",
                    status: {
                      in: ["Placed", "Payment pending", "Confirmed", "Picking"],
                    },
                    info: { path: ["delivery"], equals: "Courier" },
                  },
                  orderBy: { created: "desc" },
                })
              )
                .filter(
                  (o) =>
                    !(o.info as any).combinedWith &&
                    (!o.paid ||
                      o.created.toLocaleDateString("en-GB", {
                        timeZone: "Asia/Colombo",
                      }) ===
                        new Date().toLocaleDateString("en-GB", {
                          timeZone: "Asia/Colombo",
                        })),
                )
                .map((o) => ({
                  id: o.id,
                  courier: (o.info as any).courier,
                  address: (o.info as any).address,
                  district: (o.info as any).district,
                }))
            : [],
        proofs:
          u &&
          orders.length &&
          (!work || (allowed(u, "orders") && allowed(u, "slips")))
            ? (
                await db.recordEntry.findMany({
                  where: {
                    kind: "bankProof",
                    ...(work ? {} : { actor: u.id }),
                  },
                  orderBy: { created: "desc" },
                })
              )
                .filter((p) =>
                  orders.some(
                    (o) =>
                      o.id === (p.data as any).invoice &&
                      (!work || admin || !o.agent || o.agent === u.id),
                  ),
                )
                .map((p) => ({
                  id: p.id,
                  buyer: p.actor,
                  ...(p.data as any),
                  digest: undefined,
                  slip: work ? (p.data as any).slip : undefined,
                }))
            : [],
        banks:
          (u && orders.length && (!work || allowed(u, "slips"))) ||
          (inOffice && path === "/admin/settings") ||
          (u && path === "/checkout") ||
          (work && path === "/pos" && allowed(u, "home"))
            ? await db.recordEntry.findMany({
                where: { kind: "bank" },
                select: { id: true, data: true },
                orderBy: { created: "asc" },
              })
            : [],
        ownPoints,
        supportRequests:
          u && !work && path === "/account/support"
            ? (
                await db.recordEntry.findMany({
                  where: { kind: "support", actor: u.id },
                  orderBy: { created: "desc" },
                  take: 50,
                })
              ).map((r) => ({
                id: r.id,
                created: r.created,
                message: (r.data as any).message,
              }))
            : [],
        accountHistory,
        user: u ? { ...u, hash: undefined } : null,
        config,
        brandRecords: brands,
        services: services.filter(
          (s) =>
            s.active ||
            (inOffice && ["zones", "couriers"].includes(moduleName)),
        ),
      })}
    />
  );
}
