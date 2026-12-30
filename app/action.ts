"use server";
import { marketAction } from "./market-services";
import { scan, depositAction, allocatePayment, snapshot } from "./deposits";
import { control, isControl } from "./control";
import {
  blankAddress,
  fullAddress,
  validateBook,
  type DeliveryAddress,
} from "./address-book";
import { districts, districtRate, calculateTax } from "./commerce";
import { manage, modules } from "./management";
import { courierList, brandList } from "./directory";
import {
  allowed,
  warrantyInfo,
  firstDesk,
  firstAdmin,
  salesPath,
} from "./access";
import {
  operate,
  points,
  postPoints,
  rewardReturn,
  supplierKinds,
} from "./operations";
import {
  db,
  session,
  resolveStaff,
  hash,
  password,
  staff,
  trade,
  settings,
  clean,
} from "./db";
import { cookies, headers } from "next/headers";
import { randomBytes, timingSafeEqual } from "crypto";
import { sendCode, verifyCode } from "./codes";
import { checkout, configured } from "./gateway";
import sharp from "sharp";
import { writeFile } from "fs/promises";
import { Prisma } from "@prisma/client";
function check(ok: any, message = "Check the details and try again") {
  if (!ok) throw new Error(message);
}
const num = (n: any) => {
  check(Number.isFinite(+n) && +n >= 0);
  return +n;
};
const qty = (n: any) => {
  check(Number.isInteger(+n) && +n > 0 && +n <= 100000);
  return +n;
};
async function file(f: File, pub = false) {
  check(
    f?.size > 0 && f.size <= (pub ? 2 : 5) * 1048576,
    "Choose a smaller file",
  );
  const b = Buffer.from(await f.arrayBuffer()),
    pdf = !pub && b.toString("ascii", 0, 5) === "%PDF-";
  const id =
    (pub ? "public-" : "private-") +
    randomBytes(16).toString("hex") +
    (pdf ? ".pdf" : ".webp");
  await writeFile(
    "private/" + id,
    pdf
      ? b
      : await sharp(b, { limitInputPixels: 30000000 })
          .resize({ width: 1800, withoutEnlargement: true })
          .webp()
          .toBuffer(),
  );
  return "/file?id=" + id;
}
async function certificate(f: File) {
  check(f?.size > 0 && f.size <= 5242880, "Choose a file up to 5 MB");
  const h = Buffer.from(await f.slice(0, 16).arrayBuffer());
  const magic = h.toString("ascii");
  check(
    ["255044462d", "ffd8ff", "89504e470d0a1a0a"].some((s) =>
      h.toString("hex").startsWith(s),
    ) ||
      (magic.startsWith("RIFF") && magic.slice(8, 12) === "WEBP") ||
      /^ftyp(avi[fs]|mif1)/.test(magic.slice(4)),
    "Use PDF, JPEG, PNG, WebP or AVIF",
  );
  return file(f);
}
async function code(t = false) {
  return (
    (t ? "WH" : "RT") +
    (await db.$queryRaw<any[]>`SELECT nextval('codes') n`)[0].n
  );
}
import {
  movement as move,
  policy,
  bookAction,
  isERP,
  salePosting,
  cents,
  journal,
  asset,
} from "./books";
import { automationAction } from "./automation";
async function checkUpgrade(
  tx: Prisma.TransactionClient,
  buyer: number,
  threshold: number,
) {
  await tx.$queryRaw(
    Prisma.sql`SELECT id FROM "Customer" WHERE id=${buyer} FOR UPDATE`,
  );
  const account = await tx.customer.findUniqueOrThrow({ where: { id: buyer } });
  if (account.role !== "Retail" || !threshold) return;
  const paid = await tx.sale.findMany({
    where: { buyer, status: "Delivered", paid: true },
    select: { id: true, info: true },
  });
  const returns = await tx.recordEntry.findMany({
    where: { actor: buyer, kind: "return" },
    select: { data: true },
  });
  const ids = new Set(paid.map((x) => x.id));
  const returned = returns.reduce((a, { data }) => {
    const r = data as any;
    return (
      a +
      (ids.has(r.id) &&
      ["Refund approved", "Replacement approved", "Credit"].includes(r.status)
        ? Math.round(((r.amount || 0) - (r.addedTaxRefund || 0)) * 100)
        : 0)
    );
  }, 0);
  const spend =
    (paid.reduce((a, { info }) => {
      const t = info as any;
      return (
        a +
        Math.round(
          (t.subtotal - t.coupon - t.discount - (t.rewards || 0)) * 100,
        )
      );
    }, 0) -
      returned) /
    100;
  if (spend < threshold) return;
  const upgraded = await tx.customer.updateMany({
    where: { id: buyer, role: "Retail" },
    data: { role: "Wholesale", code: await code(true), alias: account.code },
  });
  if (upgraded.count)
    await tx.recordEntry.create({
      data: {
        actor: buyer,
        kind: "notice",
        data: {
          text: "You’ve qualified for wholesale pricing. Your trade prices are active.",
          href: "/account/wholesale",
        },
      },
    });
  if (upgraded.count)
    await tx.recordEntry.create({
      data: {
        kind: "audit",
        actor: buyer,
        data: { event: "Trade pricing enabled", spend },
      },
    });
}
export async function action(
  kind: string,
  d: any = {},
  upload?: FormData,
): Promise<any> {
  try {
    const h = await headers();
    check(
      new URL(h.get("origin") || "").host === h.get("host"),
      "Invalid origin",
    );
    const jar = await cookies(),
      u = await session(),
      actor = u?.id || 0,
      admin = u?.role === "Admin",
      work = staff(u?.role);
    if (
      [
        "discover",
        "productDiscussion",
        "askProduct",
        "publishAnswer",
        "watchPrice",
      ].includes(kind)
    )
      return await marketAction(kind, d, u);
    if (kind === "automate" || kind === "runJob")
      return await automationAction(kind, d, u);
    if (isERP(kind)) return await bookAction(kind, d, u);
    if (isControl(kind)) return await control(kind, d, u);
    if (kind === "unsubscribe") {
      check(typeof d.token === "string" && d.token.length === 36);
      const item = await db.recordEntry.findFirstOrThrow({
        where: {
          kind: { in: ["sendingEmail", "acceptedEmail", "failedEmail"] },
          data: { path: ["token"], equals: d.token },
        },
      });
      const id = "unsubscribe:" + hash((item.data as any).email);
      await db.recordEntry.upsert({
        where: { id },
        create: { id, actor, kind: "unsubscribe", data: {} },
        update: {},
      });
      return {};
    }
    if (kind === "cartActivity") {
      check(u && !work);
      const id = "cartActivity:" + actor;
      if (!d.items) await db.recordEntry.deleteMany({ where: { id } });
      else if (
        await db.recordEntry.findFirst({
          where: {
            kind: "subscriber",
            data: { path: ["email"], equals: u!.email },
          },
        })
      ) {
        const data = { items: qty(d.items) };
        await db.recordEntry.upsert({
          where: { id },
          create: { kind: "openCart", actor, id, data },
          update: { created: new Date(), data },
        });
      }
      return {};
    }
    const config = await settings();
    if (u?.role === "Sales") {
      const grant = (
        {
          tracking: "tracking",
          status: d.status === "Cancelled" ? "cancel" : "orders",
          collection: allowed(u, "finance") ? "finance" : "collections",
          newCustomer: "new",
          drawer: "drawer",
        } as Record<string, string>
      )[kind];
      if (grant)
        check(
          allowed(u, grant) &&
            ((kind !== "tracking" && kind !== "status") ||
              allowed(u, "orders")),
          "Permission denied",
        );
      if (["quote", "order"].includes(kind))
        check(d.pos === true && allowed(u, "home"), "POS permission required");
    }
    if (
      ["permissions", "deskRole", "removeRole"].includes(kind) ||
      supplierKinds.includes(kind)
    ) {
      check(
        admin || (supplierKinds.includes(kind) && allowed(u, "suppliers")),
        "Administrator required",
      );
      await operate(kind, d, actor);
      return {};
    }
    const record = (kind: string, data: any) =>
      db.recordEntry.create({ data: { actor, kind, data } });
    const email = String(d.email || "")
        .trim()
        .toLowerCase(),
      f = upload?.get("file") as File;
    if (kind === "bannerImage") {
      check(allowed(u, "cms"), "Permission denied");
      check(
        f?.size &&
          f.size <= 2097152 &&
          ["image/png", "image/jpeg", "image/webp", "image/avif"].includes(
            f.type,
          ),
        "Choose a PNG, JPEG, WebP or AVIF up to 2 MB.",
      );
      const image = await file(f, true);
      await record("audit", { kind, image });
      return { image };
    }
    if (Object.hasOwn(modules, kind)) {
      await manage(kind, d, u, f, file);
      return kind === "categories" ? { message: "Category saved" } : {};
    }
    if (kind === "brand" || kind === "courier") {
      check(
        allowed(u, kind === "brand" ? "brands" : "couriers"),
        "Permission denied",
      );
      const name = String(d.name || "")
        .trim()
        .replace(/\s+/g, " ");
      check(
        name && name.length <= 80 && !name.includes(","),
        "Enter a name up to 80 characters without commas",
      );
      const id = kind + "-" + hash(name.toLowerCase());
      const all =
        kind === "brand" ? await brandList() : await courierList(config);
      const old = all.find((x) => x.name.toLowerCase() === name.toLowerCase());
      check(
        d.edit ? old?.name === name : !old,
        old
          ? "This name already exists. Edit the existing entry."
          : "Entry not found",
      );
      let details = {};
      if (kind === "courier") {
        const charge = Number(d.charge),
          tracking = String(d.tracking || "").trim();
        check(
          String(d.charge ?? "").trim() &&
            Number.isFinite(charge) &&
            charge >= 0 &&
            charge <= 10000000 &&
            Math.abs(charge * 100 - Math.round(charge * 100)) < 0.00001,
          "Enter a valid delivery charge",
        );
        if (tracking) {
          let link;
          try {
            link = new URL(tracking);
          } catch {}
          check(
            link?.protocol === "https:" &&
              !link.username &&
              !link.password &&
              tracking.length <= 1000 &&
              !link.host.includes("{"),
            "Use an HTTPS tracking link. Put {tracking} in the path or query.",
          );
        }
        if (!d.active && config.deliveryMethods.trim() === "Courier")
          check(
            (await courierList(config)).some(
              (c) => c.active && c.name !== name,
            ),
            "Enable another delivery method before hiding the last courier",
          );
        details = { charge, tracking, active: d.active === "on" };
      }
      const logo = f?.size ? await file(f, true) : old?.logo || "";
      check(kind !== "brand" || logo, "A brand logo is required");
      const data = {
        name,
        logo,
        ...details,
        ...(kind === "brand"
          ? {
              description: String(d.description || "").slice(0, 500),
              seo: String(d.seo || "").slice(0, 120),
            }
          : {}),
      };
      await db.$transaction(async (tx) => {
        if (!d.edit)
          await tx.recordEntry.create({ data: { kind, id, data, actor } });
        else
          await tx.recordEntry.upsert({
            where: { id },
            create: { kind, id, data, actor },
            update: { actor, data },
          });
        await tx.recordEntry.create({
          data: { kind: "audit", actor, data: { kind, id, name } },
        });
      });
      return {};
    }
    if (kind === "bank" || kind === "removeBank") {
      check(allowed(u, "settings"), "Permission denied");
      if (kind === "bank") {
        const fields = ["bankName", "accountName", "accountNumber"] as const;
        check(
          fields.every(
            (k) =>
              typeof d[k] === "string" && d[k].trim() && d[k].length <= 100,
          ),
          "Enter the bank and account details",
        );
        const existing = d.id
          ? await db.recordEntry.findFirstOrThrow({
              where: { id: d.id, kind: "bank" },
            })
          : null;
        const logo = f?.size
          ? await file(f, true)
          : (existing?.data as any)?.logo || "";
        const data = {
          bankName: d.bankName.trim(),
          accountNumber: d.accountNumber.trim(),
          accountName: d.accountName.trim(),
          branch: String(d.branch || "")
            .trim()
            .slice(0, 100),
          logo,
        };
        if (existing)
          await db.recordEntry.update({
            where: { id: existing.id },
            data: { data, actor },
          });
        else await record("bank", data);
      } else {
        check(typeof d.id === "string" && d.id);
        await db.recordEntry.deleteMany({ where: { kind: "bank", id: d.id } });
      }
      await record("audit", { kind, id: d.id || "" });
      return {};
    }
    if (
      ["deposit", "scanDeposit", "verifyDeposit", "rejectDeposit"].includes(
        kind,
      )
    )
      return await depositAction(kind, d, f, u, file);
    if (kind === "contact") {
      check(
        d.name &&
          email.includes("@") &&
          d.message?.trim() &&
          d.message.length <= 2500,
      );
      await record("support", { name: d.name, email, message: d.message });
      return {};
    }
    if (kind === "recover" || kind === "resetPassword") {
      const customer = await db.customer.findUnique({ where: { email } });
      if (kind === "recover") {
        if (customer && !staff(customer.role))
          await sendCode(customer, "reset");
        return {};
      }
      check(
        customer && !staff(customer.role) && d.password === d.confirm,
        "Check the email and password confirmation",
      );
      await verifyCode(customer, "reset", d.otp);
      await db.customer.update({
        where: { email },
        data: { hash: password(d.password), sessions: { deleteMany: {} } },
      });
      return {};
    }
    if (kind === "logout") {
      await db.session.deleteMany({
        where: { id: hash(jar.get("xmart")?.value || "") },
      });
      jar.delete("xmart");
      return {};
    }
    if (kind === "login" || kind === "register") {
      let user;
      if (kind === "login") {
        check(!d.area || ["admin", "pos"].includes(d.area));
        const key = "attempt:" + hash(email);
        check(
          (await db.recordEntry.count({
            where: {
              kind: key,
              created: { gt: new Date(Date.now() - 600000) },
            },
          })) < 8,
          "Too many attempts. Try again in ten minutes.",
        );
        await record(key, {});
        user = await db.customer.findFirst({
          where: { OR: [{ email }, { phone: email }] },
        });
        if (user) user = await resolveStaff(user);
        if (
          !user ||
          (user.profile as any).disabled ||
          !timingSafeEqual(
            Buffer.from(user.hash),
            Buffer.from(password(d.password, user.hash.split(":")[0])),
          ) ||
          (d.area === "admin" && !firstAdmin(user)) ||
          (d.area === "pos" && !staff(user.role)) ||
          (!d.area && staff(user.role))
        )
          throw Error("Check your sign-in details");
        if ((user.profile as any)?.twoFactor) {
          if (!d.otp) {
            await sendCode(user, "login");
            return { challenge: true };
          }
          await verifyCode(user, "login", d.otp);
        }
        await db.recordEntry.deleteMany({ where: { kind: key } });
      } else {
        check(
          /^[^@ ]+@[^@ ]+\.[^@ ]+$/.test(email) &&
            d.password === d.confirm &&
            d.first &&
            d.last &&
            d.address &&
            d.district,
          "Check your contact details and matching passwords",
        );
        for (const n of [d.phone, d.whatsapp])
          check(/^\+94\d{9}$/.test(n), "Enter +94 and nine digits");
        if (d.nic || d.business)
          check(/^(\d{9}[vVxX]|\d{12})$/.test(d.nic), "Enter a valid NIC");
        const pass = d.password,
          profile: any = {};
        for (const key of [
          "business",
          "interests",
          "volume",
          "type",
          "tax",
          "br",
          "address",
          "city",
          "district",
          "postal",
          "billing",
          "whatsapp",
          "nic",
        ])
          if (d[key]) profile[key] = String(d[key]);
        if (d.postal)
          check(/^\d{5}$/.test(d.postal), "Postal code must have five digits");
        if (d.business) profile.document = await certificate(f);
        user = await db.customer.create({
          data: {
            name: d.first + " " + d.last,
            email,
            phone: d.phone,
            code: await code(),
            hash: password(pass),
            role: d.business ? "Pending" : "Retail",
            profile,
          },
        });
      }
      const token = randomBytes(32).toString("hex"),
        expires = new Date(Date.now() + 86400000 * 7);
      await db.session.create({
        data: { id: hash(token), expires, user: user.id },
      });
      jar.set("xmart", token, {
        expires,
        httpOnly: true,
        sameSite: "lax",
        secure: h.get("x-forwarded-proto") === "https",
      });
      return {
        role: user.role,
        profile: user.profile,
        workspace: firstDesk(user),
        landing:
          d.area === "admin"
            ? firstAdmin(user)
            : d.area === "pos"
              ? (salesPath(user) ?? firstAdmin(user))
              : undefined,
      };
    }
    if (kind === "subscribe") {
      check(email.includes("@"));
      await record("subscriber", { email });
      return {};
    }
    if (kind === "warranty") {
      check(
        u && !work,
        "Sign in with the purchasing account to check warranty.",
      );
      const id = String(d.id || "").trim();
      check(id.length > 0 && id.length <= 64, "Enter an invoice number.");
      const sale = await db.sale.findFirst({
        where: { buyer: actor, id: { equals: id, mode: "insensitive" } },
      });
      check(sale, "No matching invoice in your account.");
      return {
        invoice: sale!.id,
        items: (sale!.lines as any[]).map((l) => ({
          name: l.name,
          days: l.warranty,
          extraMonths: l.extraMonths,
          extraDays: l.extraDays,
          deduction: l.deduction,
          start: sale!.status === "Delivered" ? sale!.updated : null,
          cancelled: sale!.status === "Cancelled",
          expiry:
            sale!.status === "Delivered"
              ? new Date(warrantyInfo(l, sale!.updated).end).toISOString()
              : null,
        })),
      };
    }
    if (kind === "quote" || kind === "order") {
      const pos = d.pos === true;
      check(!pos || work);
      const buyer = pos ? Number(d.buyer) : actor;
      if (kind === "order") {
        check(u && !d.guest, "Sign in before checkout.");
        check(
          buyer && d.name && d.phone && d.accept,
          "Complete your contact and accept the terms",
        );
      }
      const ids = Object.keys(d.cart);
      check(ids.length > 0 && ids.length <= 500);
      const scanned =
        kind === "order" && pos && d.payment === "Bank Transfer"
          ? await scan(f, file)
          : null;
      const slip = scanned?.slip || null;
      return await db.$transaction(async (tx) => {
        if (kind === "order") {
          await tx.$queryRaw(
            Prisma.sql`SELECT "id" FROM "Customer" WHERE "id"=${buyer} FOR UPDATE`,
          );
          await tx.$queryRaw(
            Prisma.sql`SELECT s."product" FROM "Stock" s JOIN "Product" p ON s."product"=p."id" WHERE p."id" IN (${Prisma.join(ids)}) OR (p."group" <> '' AND p."group" IN (SELECT "group" FROM "Product" WHERE "id" IN (${Prisma.join(ids)}))) ORDER BY s."product",s."warehouse" FOR UPDATE OF s`,
          );
        }
        const customer = buyer
          ? await tx.customer.findUniqueOrThrow({ where: { id: buyer } })
          : null;
        if (kind === "order")
          check(
            customer?.phone &&
              (customer.profile as any)?.whatsapp &&
              (customer.profile as any)?.address,
            "Complete your account profile before checkout",
          );
        if (pos && customer)
          check(!staff(customer.role), "Select a customer account");
        // Check each compatible pool once, including when multiple SKUs use it.
        const inventory = await tx.$queryRaw<
          { id: string; pool: string; available: number }[]
        >(Prisma.sql`
          WITH wanted AS (
            SELECT id, "group" FROM "Product" WHERE active AND id IN (${Prisma.join(ids)})
          ), balances AS (
            SELECT CASE WHEN p."group"='' THEN 'i'||p.id ELSE 'g'||p."group" END AS pool,
                   SUM(s.qty)::int AS available
            FROM "Product" p JOIN "Stock" s ON s.product=p.id
            WHERE p.active AND s.warehouse<>'Damaged' AND
              (p.id IN (SELECT id FROM wanted) OR (p."group"<>'' AND p."group" IN (SELECT "group" FROM wanted)))
            GROUP BY 1
          )
          SELECT w.id,b.pool,b.available FROM wanted w JOIN balances b ON b.pool=
          CASE WHEN w."group"='' THEN 'i'||w.id ELSE 'g'||w."group" END
        `);
        const remaining = new Map(inventory.map((x) => [x.pool, x.available]));
        for (const id of ids) {
          const item = inventory.find((x) => x.id === id);
          const available = item ? (remaining.get(item.pool) ?? 0) : 0;
          const requested = qty(d.cart[id]);
          check(
            item && requested <= available,
            id + " has insufficient stock. Available quantity: " + available,
          );
          remaining.set(item!.pool, available - requested);
        }
        const plans = await tx.recordEntry.findMany({
          where: {
            kind: "merch",
            id: { in: Object.keys(d.cart).map((id) => "merch-" + id) },
          },
        });
        const byProduct = new Map(plans.map((x) => [x.id, x.data as any]));
        const lines: any[] = [];
        let subtotal = 0,
          discount = 0;
        for (const [id, count] of Object.entries(d.cart)) {
          const n = qty(count),
            p = await tx.product.findFirstOrThrow({
              where: { id, active: true },
            });
          const plan = byProduct.get("merch-" + id);
          const baseUnit = Number(
            customer?.role === "Dealer" && plan?.dealer
              ? plan.dealer
              : trade(customer?.role)
                ? p.trade
                : p.price,
          );
          const baseRate = Math.min(
            baseUnit,
            n >= config.threshold ? +p.trade : baseUnit,
            plan?.volumeQty && n >= plan.volumeQty
              ? plan.volumePrice
              : baseUnit,
          );
          const extended = !pos && d.extensions?.[id] === true;
          check(
            !extended || plan?.allowExtension === true,
            p.name +
              " is not eligible for paid warranty extension. Refresh the cart.",
          );
          const fee = (v: number) =>
            extended ? Math.round(Math.round(v * 100) * 0.3) / 100 : 0;
          const unit = baseUnit + fee(baseUnit),
            rate = baseRate + fee(baseRate);
          check(baseRate >= +p.minimum, "Price requires manager approval");
          check(rate >= +p.minimum, "Price requires manager approval");
          subtotal += Math.round(unit * 100) * n;
          discount += Math.round((unit - rate) * 100) * n;
          let left = n;
          const picks = [];
          if (kind === "order") {
            const stocks = await tx.stock.findMany({
              where: {
                qty: { gt: 0 },
                warehouse: { not: "Damaged" },
                OR: [
                  { product: id },
                  ...(p.group
                    ? [{ item: { group: p.group, active: true } }]
                    : []),
                ],
              },
            });
            for (const s of stocks.sort(
              (a, b) => Number(b.product === id) - Number(a.product === id),
            )) {
              const take = Math.min(s.qty, left);
              const issued = await move(
                tx,
                s.product,
                s.warehouse,
                -take,
                actor,
                "Sale of " + id,
                {
                  type: pos ? "POS issue" : "Online reservation",
                  sale: true,
                  contra: "Reserved",
                },
              );
              picks.push({
                movement: issued.movement,
                id: s.product,
                warehouse: s.warehouse,
                qty: take,
              });
              left -= take;
              if (!left) break;
            }
            check(!left, p.name + " has insufficient stock");
          }
          lines.push({
            id,
            image: p.image,
            name: p.name,
            category: p.category,
            taxClass: plan?.taxClass || "",
            floor: Number(p.minimum),
            qty: n,
            unit,
            discount: (Math.round((unit - rate) * 100) * n) / 100,
            warranty: p.warranty,
            extraDays: extended ? 0 : Math.min(90, plan?.extraDays || 0),
            extraMonths: extended ? 3 : 0,
            warrantyFee: fee(baseRate),
            deduction: config.extendedDeduction,
            picks,
          });
        }
        check(lines.length, "Your cart is empty");
        const eligibleIds = new Set<string>();
        let coupon = 0;
        let promo = "";
        if (d.coupon) {
          const c = await tx.recordEntry.findFirst({
            where: {
              kind: "coupon",
              data: { path: ["code"], equals: d.coupon.toUpperCase() },
            },
            orderBy: { created: "desc" },
          });
          const rule = c?.data as any;
          check(
            rule &&
              !rule.paused &&
              subtotal >= rule.min * 100 &&
              (!discount || rule.combine) &&
              (!rule.start ||
                Date.parse(rule.start + "T00:00:00+05:30") <= Date.now()) &&
              Date.parse(rule.until + "T23:59:59+05:30") > Date.now(),
            "Coupon expired or not applicable",
          );
          promo = rule.code;
          if (kind === "order")
            await tx.$queryRaw(
              Prisma.sql`SELECT id FROM "RecordEntry" WHERE id=${c!.id} FOR UPDATE`,
            );
          const applied = {
            status: { not: "Cancelled" },
            info: { path: ["couponCode"], equals: promo },
          };
          if (rule.uses)
            check(
              (await tx.sale.count({ where: applied })) < +rule.uses,
              "This coupon has reached its usage limit",
            );
          check(buyer || !rule.perCustomer, "Sign in for this account coupon");
          if (rule.perCustomer && buyer)
            check(
              (await tx.sale.count({ where: { ...applied, buyer } })) <
                +rule.perCustomer,
              "Coupon already used",
            );
          if (rule.audience && rule.audience !== "Everyone")
            check(
              (customer?.role || "Retail") === rule.audience,
              "Coupon not available for this account",
            );
          const eligible = lines.filter(
            (l) =>
              (!rule.products ||
                rule.products
                  .split(",")
                  .map((x: string) => x.trim())
                  .includes(l.id)) &&
              (!rule.category || l.category === rule.category),
          );
          eligible.forEach((l) => eligibleIds.add(l.id));
          const base = eligible.reduce(
            (s, l) => s + Math.round((l.unit * l.qty - l.discount) * 100),
            0,
          );
          coupon = Math.min(
            base,
            rule.cap ? Math.round(+rule.cap * 100) : base,
            rule.fixed
              ? Math.round(+rule.fixed * 100)
              : Math.round((base * rule.percent) / 100),
          );
          check(coupon > 0, "Coupon not valid for these items");
          for (const l of eligible) {
            const net = l.unit * l.qty - l.discount;
            check(
              net * (1 - coupon / base) + 0.00001 >= l.floor * l.qty,
              "Coupon would reduce a product below its minimum price",
            );
          }
        }
        const redeemed = Number(d.points || 0),
          net = subtotal - discount - coupon;
        check(
          Number.isSafeInteger(redeemed) && redeemed >= 0,
          "Invalid points",
        );
        const rewards = Math.round(redeemed * config.pointValue * 100);
        if (redeemed) {
          check(
            !pos &&
              buyer &&
              config.pointValue > 0 &&
              redeemed <= (await points(tx, buyer)),
            "Insufficient reward points",
          );
          check(
            rewards < net &&
              rewards <= Math.floor((net * config.redeemLimit) / 100),
            "Redemption exceeds permitted amount",
          );
          for (const l of lines)
            check(
              ((l.unit * l.qty - l.discount) * (net - rewards)) /
                (subtotal - discount) >=
                l.floor * l.qty - 0.000001,
              "Redemption below minimum price",
            );
        }
        const earned =
          config.earnEvery > 0 && d.payment !== "Credit"
            ? Math.floor((net - rewards) / Math.round(config.earnEvery * 100))
            : 0;
        for (const l of lines) {
          delete l.floor;
          delete l.category;
        }
        const courier =
          d.delivery === "Courier"
            ? (await courierList(config, tx)).find(
                (c) => c.active && c.name === d.courier,
              )
            : undefined;
        if (d.delivery === "Courier")
          check(courier, "Choose an available courier");
        const rules = (
          await tx.recordEntry.findMany({
            where: { kind: { in: ["taxRule", "zone"] } },
          })
        )
          .map((r) => ({ ...(r.data as any), kind: r.kind }))
          .filter((x) => x.active);
        const zones = rules.filter((x) => x.kind === "zone");
        const { tax, includedTax } = calculateTax(
          lines,
          rules.filter((x) => x.kind === "taxRule"),
          coupon,
          rewards,
          eligibleIds,
        );
        const destination = String(d.district || "");
        const service = courier?.name || d.delivery;
        if (kind === "order" && d.delivery !== "Pickup" && zones.length)
          check(
            districts.includes(destination),
            "Choose the delivery district",
          );
        const balance = buyer
          ? await snapshot(tx, buyer)
          : { due: 0, credit: 0, bills: [] };
        const combinedWith =
          !pos && d.delivery === "Courier" && typeof d.combine === "string"
            ? d.combine
            : "";
        if (combinedWith) {
          if (kind === "order")
            await tx.$queryRaw`SELECT id FROM "Sale" WHERE id=${combinedWith} FOR UPDATE`;
          const parent = await tx.sale.findFirst({
            where: {
              id: combinedWith,
              buyer,
              channel: "Web",
              status: {
                in: ["Placed", "Payment pending", "Confirmed", "Picking"],
              },
            },
          });
          const p = parent?.info as any;
          check(
            buyer &&
              p &&
              p.delivery === "Courier" &&
              !p.combinedWith &&
              p.courier === service &&
              p.address === d.address &&
              p.district === destination &&
              (parent!.created.toLocaleDateString("en-GB", {
                timeZone: "Asia/Colombo",
              }) ===
                new Date().toLocaleDateString("en-GB", {
                  timeZone: "Asia/Colombo",
                }) ||
                !parent!.paid),
            "Choose an open parcel with the same address, district and courier.",
          );
        }
        const direct =
          !pos &&
          d.delivery === "Courier" &&
          !combinedWith &&
          d.customerPays === true;
        const packing = d.delivery === "Courier" ? +config.packing : 0,
          delivery =
            d.delivery === "Pickup" ||
            combinedWith ||
            direct ||
            (pos && d.shopPays)
              ? 0
              : districtRate(
                  zones,
                  destination,
                  service,
                  courier?.charge ?? +config.delivery,
                );
        if (kind === "order" && d.quotedDelivery !== undefined)
          check(
            Number(d.quotedDelivery) === delivery,
            "The delivery charge has changed. Refresh checkout to review the new total.",
          );
        const total =
          (subtotal -
            discount -
            coupon -
            rewards +
            tax +
            Math.round((packing + delivery) * 100)) /
          100;
        if (kind === "order" && d.quotedTotal !== undefined)
          check(
            Math.round(Number(d.quotedTotal) * 100) === Math.round(total * 100),
            "The order total changed. Refresh and review it before confirming.",
          );
        const totals = {
          subtotal: subtotal / 100,
          discount: discount / 100,
          coupon: coupon / 100,
          rewards: rewards / 100,
          ...(tax ? { tax: tax / 100 } : {}),
          ...(includedTax ? { includedTax: includedTax / 100 } : {}),
          packing,
          delivery,
          total,
        };
        if (kind === "quote")
          return {
            ...totals,
            accountDue: balance.due / 100,
            units: Object.fromEntries(lines.map((l) => [l.id, l.unit])),
          };
        check(
          config.deliveryMethods
            .split(",")
            .map((s) => s.trim())
            .includes(d.delivery) &&
            (d.delivery === "Pickup" || d.address) &&
            [
              "Cash",
              "Bank Transfer",
              ...(!pos && configured ? ["PayHere"] : []),
              "COD",
              "Credit",
              ...(pos ? ["Card terminal", "Split"] : []),
            ].includes(d.payment),
        );
        check(
          (pos ? config.posPayments : config.onlinePayments)
            .split(",")
            .map((s) => s.trim())
            .includes(d.payment),
          "Payment method is not available",
        );
        if (d.payment === "Credit") {
          check(
            trade(customer?.role) &&
              +customer!.balance + total <= +customer!.credit,
            "Insufficient credit",
          );
          await tx.customer.update({
            where: { id: buyer },
            data: { balance: { increment: total } },
          });
        }
        const paid =
          pos && ["Cash", "Card terminal", "Split"].includes(d.payment);
        if (d.payment === "Split")
          check(
            pos && num(d.cash) > 0 && num(d.cash) < total && d.reference,
            "Enter the cash amount and card reference",
          );
        if (d.payment === "Card terminal")
          check(pos && d.reference, "Enter the terminal reference");
        if (balance.credit < 0 && d.payment !== "Bank Transfer")
          check(
            false,
            "Please settle the previous shortfall by bank transfer before using another payment method.",
          );
        let bank = null;
        if (d.payment === "Bank Transfer") {
          const accounts = await tx.recordEntry.findMany({
            where: { kind: "bank" },
          });
          if (accounts.length) {
            bank = accounts.find((b) => b.id === d.bankId)?.data || null;
            check(bank, "Select an available deposit account");
          }
        }
        // Serialize number allocation with the sale. A rolled-back sale consumes no number.
        const [counter] = await tx.$queryRaw<{ number: string }[]>`
          INSERT INTO "RecordEntry" (id, kind, actor, data)
          VALUES ('sequence:invoice','sequence',${actor},
            jsonb_build_object('number',CASE
              WHEN EXISTS (SELECT 1 FROM "RecordEntry" WHERE id='sequence:invoice') THEN 1
              ELSE COALESCE((SELECT MAX(substr(id,4)::bigint)
                FROM "Sale" WHERE id ~ '^INV[0-9]{7,}$'),0)+1 END))
          ON CONFLICT (id) DO UPDATE SET data=jsonb_build_object('number',("RecordEntry".data->>'number')::bigint+1)
          RETURNING data->>'number' AS number`;
        const sale = await tx.sale.create({
          data: {
            id: "INV" + counter.number.padStart(7, "0"),
            buyer,
            channel: pos ? "POS" : "Web",
            agent: pos ? actor : null,
            status:
              paid && d.delivery === "Pickup"
                ? "Delivered"
                : pos && d.payment !== "Bank Transfer"
                  ? "Confirmed"
                  : d.payment === "Bank Transfer" || d.payment === "PayHere"
                    ? "Payment pending"
                    : "Placed",
            paid,
            total,
            lines,
            info: {
              ...totals,

              combinedWith,
              customerPaysCourier: direct,
              fresh:
                balance.credit === 0 &&
                !balance.bills.length &&
                !Number(customer!.balance),
              previousBankDue: balance.due / 100,
              couponCode: promo,
              earned,
              redeemed,
              ...(d.payment === "PayHere"
                ? { reserveUntil: new Date(Date.now() + 900000).toISOString() }
                : {}),
              bank,
              city: d.city ?? (customer!.profile as any).city ?? "",
              district: d.district ?? (customer!.profile as any).district ?? "",
              postal: d.postal ?? "",
              whatsapp: (customer!.profile as any).whatsapp || "",
              name: d.name,
              address: d.address,
              delivery: d.delivery,
              courier: courier?.name || "",
              courierLogo: courier?.logo || "",
              trackingLink: courier?.tracking || "",
              charge: delivery,
              reference: pos ? d.reference || "" : "",
              cash:
                d.payment === "Split"
                  ? num(d.cash)
                  : d.payment === "Cash"
                    ? total
                    : 0,
              payment: d.payment,
              phone: d.phone,
              slip,
              config,
              shopPays: pos && !!d.shopPays,
            },
          },
        });
        await tx.recordEntry.create({
          data: {
            kind: "audit",
            actor,
            data: { id: sale.id, status: sale.status },
          },
        });
        if (!pos)
          await tx.recordEntry.deleteMany({
            where: { id: "cartActivity:" + buyer },
          });
        await salePosting(tx, sale, actor, true);
        if (scanned) {
          const proof = await tx.recordEntry.create({
            data: {
              actor: buyer,
              kind: "bankProof",
              data: {
                ...scanned,
                invoice: sale.id,
                uploader: actor,
                status: scanned.bank ? "pending" : "mismatch",
              },
            },
          });
          await tx.recordEntry.create({
            data: {
              id: "digest:" + scanned.digest,
              actor,
              kind: "receiptDigest",
              data: { proof: proof.id },
            },
          });
        } else if (
          d.payment === "Bank Transfer" &&
          balance.credit > 0 &&
          balance.due + Math.round(total * 100) <= 0
        ) {
          await allocatePayment(tx, buyer, actor, 0, "wallet-" + sale.id);
        }
        await postPoints(tx, buyer, sale.id, "redeemed", -redeemed, actor);
        if (sale.status === "Delivered")
          await postPoints(tx, buyer, sale.id, "earned", earned, actor);
        if (sale.status === "Delivered")
          await checkUpgrade(tx, buyer, config.upgrade);
        return {
          id: sale.id,
          ...(d.payment === "PayHere"
            ? { gateway: checkout(sale.id, total, customer, d) }
            : {}),
        };
      });
    }
    check(u, "Please sign in");
    const profile = u!.profile as any;
    if (kind === "verify") {
      check(["email", "mobile"].includes(d.purpose));
      if (!d.otp) {
        await sendCode(u, d.purpose);
        return { challenge: true };
      }
      await verifyCode(u, d.purpose, d.otp);
      await db.customer.update({
        where: { id: actor },
        data: {
          profile: {
            ...profile,
            [d.purpose + "Verified"]:
              d.purpose === "email" ? u!.email : u!.phone,
          },
        },
      });
    } else if (kind === "preferences") {
      const patch: any = {};
      if (d.payment) {
        check(["COD", "Cash", "Bank Transfer"].includes(d.payment));
        patch.payment = d.payment;
      }
      for (const k of ["read", "dismissed"])
        if (d[k]) {
          const ids = Array.isArray(d[k]) ? d[k] : [d[k]];
          check(
            ids.length <= 500 &&
              ids.every(
                (id: any) => typeof id === "string" && id.length <= 256,
              ),
          );
          patch[k] = Array.from(new Set([...(profile[k] || []), ...ids])).slice(
            -500,
          );
        }
      if (typeof d.twoFactor === "boolean") {
        check(
          profile.emailVerified === u!.email &&
            password(d.password, u!.hash.split(":")[0]) === u!.hash,
          "Verify email and enter your password",
        );
        patch.twoFactor = d.twoFactor;
      }
      if (f?.size) patch.avatar = await file(f, true);
      await db.customer.update({
        where: { id: actor },
        data: { profile: { ...profile, ...patch } },
      });
    } else if (kind === "newCustomer") {
      check(
        allowed(u, "new") && (!d.role || d.role === "Retail") && !d.business,
        "Only retail customers can be registered at the till",
      );
      check(
        d.address &&
          d.name &&
          d.city &&
          d.district &&
          /^[^@ ]+@[^@ ]+\.[^@ ]+$/.test(email) &&
          /^\+94\d{9}$/.test(d.phone) &&
          /^\+94\d{9}$/.test(d.whatsapp),
        "Enter the customer's full contact and delivery details",
      );
      const created = await db.customer.create({
        data: {
          role: "Retail",
          name: d.name,
          email,
          code: await code(),
          phone: d.phone,
          hash: password(d.password),
          profile: {
            address: d.address,
            city: d.city,
            district: d.district,
            whatsapp: d.whatsapp,
          },
        },
      });
      await record("audit", { kind, id: created.id });
      return { customerId: created.id };
    } else if (kind === "drawer") {
      check(work);
      await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Customer" WHERE "id"=${actor} FOR UPDATE`;
        const latest = await tx.recordEntry.findFirst({
          where: { kind, actor },
          orderBy: { created: "desc" },
        });
        const opening = (latest?.data as any)?.event === "Open";
        check(
          (opening ? "Close" : "Open") === d.event,
          "Drawer status changed",
        );
        const amount = num(d.amount);
        let expected = amount;
        if (opening) {
          const paid = await tx.sale.findMany({
            where: {
              agent: actor,
              channel: "POS",
              paid: true,
              created: { gte: latest!.created },
            },
          });
          expected =
            (latest!.data as any).amount +
            paid.reduce((a, b) => a + Number((b.info as any).cash || 0), 0);
        }
        await tx.recordEntry.create({
          data: {
            actor,
            kind,
            data: {
              event: d.event,
              amount,
              expected,
              difference: Math.round((amount - expected) * 100) / 100,
            },
          },
        });
      });
    } else if (kind === "collection") {
      check(allowed(u, "collections") || allowed(u, "finance"));
      await db.$transaction(async (tx) => {
        const amount = num(d.amount);
        const result = await tx.customer.updateMany({
          where: { id: +d.buyer, balance: { gte: amount } },
          data: { balance: { decrement: amount } },
        });
        check(
          result.count === 1 && amount > 0,
          "Payment exceeds the current balance",
        );
        if ((await policy(tx)).enabled) {
          check(
            String(d.reference || "").trim(),
            "Enter a unique collection reference",
          );
          await journal(
            tx,
            actor,
            "collection:" + String(d.reference).trim().toUpperCase(),
            d.reference,
            "Customer collection",
            { [asset(d.method)]: cents(amount), Receivables: -cents(amount) },
            "Customer " + d.buyer,
          );
        }
        await tx.recordEntry.create({
          data: {
            actor,
            kind,
            data: {
              buyer: +d.buyer,
              amount,
              reference: d.reference,
              method: d.method,
            },
          },
        });
      });
    } else if (kind === "addressBook") {
      const rows: DeliveryAddress[] = d.rows;
      const problem = validateBook(rows);
      check(!problem, problem);
      const normalized = rows.map(({ address, city, district, postal }) => ({
        address: address.trim(),
        city: city.trim(),
        district,
        postal: postal.trim(),
      }));
      const [primary = blankAddress, ...rest] = normalized;
      await db.customer.update({
        where: { id: actor },
        data: {
          profile: {
            ...profile,
            ...primary,
            addresses: rest.map(fullAddress),
            deliveryDetails: rest,
          },
        },
      });
    } else if (kind === "profile") {
      const { name, phone, whatsapp, address, addresses, wishlist, prefs } = d;
      if (d.email !== undefined) {
        check(/^[^@ ]+@[^@ ]+\.[^@ ]+$/.test(email), "Enter a valid email");
        check(
          !profile.twoFactor || email === u!.email,
          "Disable email two-factor before changing your email",
        );
      }
      if (whatsapp)
        check(/^\+94\d{9}$/.test(whatsapp), "Enter a valid WhatsApp number");
      if (phone) check(/^\+94\d{9}$/.test(phone));
      await db.customer.update({
        where: { id: actor },
        data: {
          name,
          phone,
          ...(d.email !== undefined ? { email } : {}),
          profile: {
            ...profile,
            ...clean({ whatsapp, address, addresses, wishlist, prefs }),
            ...(f?.size
              ? { avatar: await file(f, true) }
              : d.removeAvatar === "on"
                ? { avatar: "" }
                : {}),
          },
        },
      });
    } else if (kind === "upgrade") {
      check(u!.role === "Retail" && d.business);
      await db.customer.update({
        where: { id: actor },
        data: {
          role: "Pending",
          profile: {
            ...profile,
            business: d.business,
            document: await certificate(f),
            br: d.br,
            type: d.type,
            interests: d.interests,
            volume: d.volume,
            tax: d.tax,
            businessAddress: d.address,
            businessCity: d.city,
            businessDistrict: d.district,
          },
        },
      });
    } else if (kind === "password") {
      check(
        password(d.old, u!.hash.split(":")[0]) === u!.hash &&
          d.password === d.confirm,
        "Check your passwords",
      );
      await db.customer.update({
        where: { id: actor },
        data: {
          hash: password(d.password),
          sessions: {
            deleteMany: { id: { not: hash(jar.get("xmart")?.value || "") } },
          },
        },
      });
    } else if (kind === "review") {
      const data = {
        buyer: actor,
        product: d.id,
        stars: qty(d.stars),
        text: d.text,
      };
      check(data.stars <= 5 && data.text);
      await db.$transaction([
        db.review.upsert({
          where: { buyer_product: { buyer: actor, product: d.id } },
          create: data,
          update: data,
        }),
        db.recordEntry.deleteMany({
          where: { id: "review:" + actor + ":" + d.id, kind: "moderate" },
        }),
      ]);
    } else if (kind === "return") {
      await db.sale.findFirstOrThrow({
        where: { buyer: actor, id: d.id, status: "Delivered" },
      });
      const sale = await db.sale.findUniqueOrThrow({ where: { id: d.id } });
      const item = (sale.lines as any[]).find((l) => l.id === d.item);
      check(
        item && qty(d.qty) <= item.qty,
        "Check the item and return quantity",
      );
      const coverage = warrantyInfo(item, sale.updated);
      const warranty = d.claim === "Warranty";
      check(
        warranty
          ? coverage.active
          : Date.now() - sale.updated.getTime() <= 7 * 86400000,
        warranty
          ? "Warranty expired"
          : "Seven-day return period closed. Choose Warranty for a covered fault.",
      );
      const data = {
        claim: warranty ? "Warranty" : "Return",
        deduction: warranty ? coverage.rate : 0,
        extended: warranty && coverage.extended,
        id: d.id,
        reason: d.reason,
        photo: await file(f),
        status: "Requested",
        item: d.item,
        qty: +d.qty,
      };
      await db.recordEntry.create({
        data: {
          id: "return-" + d.id + "-" + d.item,
          actor,
          kind: "return",
          data,
        },
      });
    } else if (kind === "returnHandover") {
      const r = await db.recordEntry.findFirstOrThrow({
        where: { actor, kind: "return", id: d.id },
      });
      const data = r.data as any;
      check(data.status === "Requested" && !data.handedAt);
      const result = await db.recordEntry.updateMany({
        where: { id: r.id, data: { equals: r.data as Prisma.InputJsonValue } },
        data: { data: { ...data, handedAt: new Date().toISOString() } },
      });
      check(result.count === 1);
    } else if (kind === "returnStatus") {
      const review = await db.$transaction(async (tx) => {
        const r = await tx.recordEntry.findFirstOrThrow({
            where: { id: d.id, kind: "return" },
          }),
          data = r.data as any;
        await tx.$queryRaw(
          Prisma.sql`SELECT id FROM "Customer" WHERE id=${r.actor} FOR UPDATE`,
        );
        const sale = await tx.sale.findUniqueOrThrow({
          where: { id: data.id },
        });
        if (d.status === "Shipped") {
          check(
            r.actor === actor &&
              data.status === "Requested" &&
              (!data.handedAt ||
                Date.now() - Date.parse(data.handedAt) < 259200000) &&
              d.tracking &&
              d.courier &&
              d.date,
          );
          check(
            Date.parse(d.date) <= Date.now() + 19800000 &&
              Date.now() - Date.parse(d.date) <= 3 * 86400000,
            "Tracking is required within three days of handover",
          );
          Object.assign(data, {
            tracking: d.tracking,
            courier: d.courier,
            date: d.date,
          });
        } else {
          check(allowed(u, "returns"));
          check(
            (data.status === "Shipped" && d.status === "Received") ||
              (data.status === "Received" &&
                [
                  "Rejected",
                  "Refund approved",
                  "Replacement approved",
                  "Credit",
                ].includes(d.status)),
          );
          check(d.notes, "Add inspection notes");
          if (
            ["Credit", "Refund approved", "Replacement approved"].includes(
              d.status,
            ) &&
            (await policy(tx)).approvals
          ) {
            const ref = d.id,
              entry =
                "refundRequest:" + hash([ref, d.status, !!d.damaged].join("|"));
            const decision = await tx.recordEntry.findUnique({
              where: { id: "decision:" + entry },
            });
            if (!decision) {
              await tx.recordEntry.upsert({
                where: { id: entry },
                create: {
                  id: entry,
                  actor,
                  kind: "refundRequest",
                  data: {
                    ref,
                    invoice: data.id,
                    item: data.item,
                    qty: data.qty,
                    status: d.status,
                    damaged: !!d.damaged,
                    note: String(d.notes),
                  },
                },
                update: {},
              });
              return {
                message:
                  "Submitted for approval. Finalize here after authorization.",
              };
            }
            check(
              (decision.data as any).approved,
              "This resolution was rejected",
            );
          }
          data.notes = d.notes;
          if (
            ["Credit", "Replacement approved", "Refund approved"].includes(
              d.status,
            )
          ) {
            const l = (sale.lines as any[]).find((x) => x.id === data.item);
            let left = data.qty;
            for (const pick of l.picks) {
              const n = Math.min(left, pick.qty);
              if (n)
                await move(
                  tx,
                  pick.id,
                  d.damaged ? "Damaged" : pick.warehouse,
                  n,
                  actor,
                  "Return " + d.id,
                  {
                    source: pick.movement,
                    ref: d.id,
                    type: d.damaged ? "Damaged return" : "Sales return",
                    contra: pick.movement ? "COGS" : "Variance",
                  },
                );
              left -= n;
            }
            const info = sale.info as any;
            const amount =
              l.netAmount != null
                ? Math.round(
                    (((Number(l.netAmount) +
                      (l.taxIncluded ? 0 : Number(l.tax || 0))) *
                      data.qty) /
                      l.qty) *
                      (1 - (data.deduction || 0) / 100) *
                      100,
                  ) / 100
                : Math.round(
                    (((l.unit * l.qty - (l.discount || 0)) * data.qty) /
                      l.qty) *
                      (1 -
                        (info.coupon + (info.rewards || 0)) /
                          Math.max(0.01, info.subtotal - info.discount)) *
                      (1 - (data.deduction || 0) / 100) *
                      100,
                  ) / 100;
            data.amount = amount;
            data.taxRefund =
              Math.round(
                ((Number(l.tax || 0) * data.qty) / l.qty) *
                  (1 - (data.deduction || 0) / 100) *
                  100,
              ) / 100;
            data.addedTaxRefund = l.taxIncluded ? 0 : data.taxRefund;
            if (
              (await policy(tx)).enabled &&
              d.status !== "Replacement approved"
            )
              await journal(
                tx,
                actor,
                "return:" + d.id,
                d.id,
                "Credit note " + sale.id,
                {
                  Returns: cents(amount) - cents(data.taxRefund),
                  Tax: cents(data.taxRefund),
                  [d.status === "Credit" ? "Receivables" : "Refunds"]:
                    -cents(amount),
                },
                "Customer " + sale.buyer,
              );
            await rewardReturn(tx, sale, l, data.qty, d.id);
            if (d.status === "Credit")
              await tx.customer.update({
                where: { id: sale.buyer },
                data: { balance: { decrement: amount } },
              });
          }
        }
        const result = await tx.recordEntry.updateMany({
          where: { id: d.id, data: { path: ["status"], equals: data.status } },
          data: { data: { ...data, status: d.status } },
        });
        check(result.count === 1, "Return already processed");
      });
      if (review) return review;
    } else if (kind === "reassign") {
      check(admin);
      await db.$transaction(async (tx) => {
        const agent = await tx.customer.findUniqueOrThrow({
          where: { id: qty(d.agent) },
        });
        check(
          allowed(await resolveStaff(agent), "orders"),
          "Choose a staff member with order access",
        );
        const o = await tx.sale.findUniqueOrThrow({ where: { id: d.id } });
        check(
          o.channel === "Web" &&
            o.agent &&
            !["Delivered", "Cancelled"].includes(o.status),
        );
        const claimed = await tx.sale.updateMany({
          where: { id: o.id, agent: o.agent, status: o.status },
          data: { agent: agent.id },
        });
        check(claimed.count === 1, "Order has already changed");
        await tx.recordEntry.create({
          data: {
            kind: "audit",
            actor,
            data: { id: o.id, previous: o.agent, assigned: agent.id },
          },
        });
      });
    } else if (kind === "tracking") {
      check(
        work && /^[A-Za-z0-9_-]{3,45}$/.test(d.tracking),
        "Enter a valid tracking number",
      );
      const o = await db.sale.findUniqueOrThrow({ where: { id: d.id } });
      check(admin || o.agent === actor);
      check(
        (o.info as any).delivery === "Courier" &&
          !["Placed", "Payment pending", "Cancelled"].includes(o.status),
      );
      await db.recordEntry.upsert({
        where: { id: "tracking-" + o.id },
        create: {
          id: "tracking-" + o.id,
          kind,
          actor,
          data: { tracking: d.tracking },
        },
        update: { actor, data: { tracking: d.tracking } },
      });
      await record("audit", { kind, id: o.id, tracking: d.tracking });
    } else if (kind === "scanPick") {
      check(work && allowed(u, "orders"));
      return await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Sale" WHERE id=${d.id} FOR UPDATE`;
        const order = await tx.sale.findUniqueOrThrow({ where: { id: d.id } });
        check(
          order.status === "Picking" && (admin || order.agent === actor),
          "Order unavailable for picking",
        );
        const items = (order.lines as any[]).flatMap((l) => l.picks);
        const match = await tx.product.findFirst({
          where: {
            id: { in: items.map((p) => p.id) },
            barcode: String(d.code).trim(),
          },
        });
        check(match, "Scan the physical product on this pick list");
        const info = order.info as any;
        const picked: string[] = info.picked || [];
        const expected = items
          .filter((p) => p.id === match!.id)
          .reduce((n, p) => n + p.qty, 0);
        check(
          picked.filter((id) => id === match!.id).length < expected,
          "All units of this product have already been scanned",
        );
        picked.push(match!.id);
        await tx.sale.update({
          where: { id: order.id },
          data: { info: { ...info, picked } },
        });
        await tx.recordEntry.create({
          data: {
            actor,
            kind: "audit",
            data: { kind, order: order.id, item: match!.id },
          },
        });
        return { picked };
      });
    } else if (kind === "status") {
      check(work);
      await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Sale" WHERE id=${d.id} FOR UPDATE`;
        const o = await tx.sale.findUniqueOrThrow({ where: { id: d.id } });
        check(
          admin ||
            (o.channel === "Web" && (!o.agent || o.agent === actor)) ||
            (o.agent === actor && allowed(u, "home")),
          "Assigned to another salesperson",
        );
        check(
          (o.info as any).payment !== "PayHere" ||
            o.paid ||
            d.status === "Cancelled",
          "Awaiting PayHere confirmation",
        );
        const next: any = {
          Placed: "Confirmed",
          "Payment pending": "Confirmed",
          Confirmed: "Picking",
          Picking: "Packed",
          Packed:
            (o.info as any).delivery === "Pickup"
              ? "Delivered"
              : "Handed to courier",
          "Handed to courier": "Delivered",
        };
        check(
          next[o.status] &&
            (next[o.status] === d.status || d.status === "Cancelled"),
          "Order has already changed",
        );
        const shipping = o.info as any;
        if (shipping.payment === "Bank Transfer" && d.status !== "Cancelled")
          check(
            o.paid,
            "Verify the bank transfer before dispatch. Please settle any outstanding due.",
          );
        if (d.status === "Handed to courier" && shipping.combinedWith) {
          const parent = await tx.sale.findUniqueOrThrow({
            where: { id: shipping.combinedWith },
          });
          check(
            ["Packed", "Handed to courier"].includes(parent.status),
            "Pack the original parcel before dispatching combined orders.",
          );
        }
        if (d.status === "Cancelled")
          check(
            !(await tx.sale.findFirst({
              where: {
                status: { not: "Cancelled" },
                info: { path: ["combinedWith"], equals: o.id },
              },
            })),
            "Cancel the combined orders first.",
          );
        if (d.status === "Packed" && shipping.picked?.length)
          check(
            shipping.picked.length ===
              (o.lines as any[]).reduce((n, l) => n + l.qty, 0),
            "Scan the remaining units before packing",
          );
        const label =
          shipping.delivery === "Courier"
            ? await tx.recordEntry.findUnique({
                where: { id: "tracking-" + o.id },
              })
            : null;
        if (d.status === "Handed to courier" && shipping.delivery === "Courier")
          check(
            (label?.data as any)?.tracking,
            "Save a courier tracking number before dispatch",
          );

        const result = await tx.sale.updateMany({
          where: { id: d.id, status: o.status, agent: o.agent },
          data: {
            status: d.status,
            agent: o.agent || actor,
            paid:
              (d.status === "Delivered" &&
                (o.info as any).payment !== "Credit") ||
              (o.paid && d.status !== "Cancelled") ||
              (d.status !== "Cancelled" &&
                (o.info as any).payment === "Bank Transfer"),
          },
        });
        check(result.count === 1, "Already processed");
        if (d.status === "Handed to courier")
          await tx.recordEntry.create({
            data: {
              actor: o.buyer,
              kind: "notice",
              data: {
                id: o.id,
                text:
                  ((
                    (
                      await tx.recordEntry.findFirst({
                        where: {
                          kind: "notifyTemplate",
                          data: { path: ["key"], equals: "dispatch" },
                        },
                      })
                    )?.data as any
                  )?.text || "Dispatched") +
                  " · " +
                  (shipping.courier || shipping.delivery) +
                  " · " +
                  ((label?.data as any)?.tracking || o.id),
                href: "/account/orders#order-" + o.id,
              },
            },
          });
        if (d.status === "Delivered" && shipping.payment !== "Credit")
          await postPoints(tx, o.buyer, o.id, "earned", shipping.earned, actor);
        if (d.status === "Cancelled")
          await postPoints(
            tx,
            o.buyer,
            o.id,
            "cancelled",
            shipping.redeemed,
            actor,
          );
        if (d.status === "Delivered")
          await checkUpgrade(tx, o.buyer, config.upgrade);
        if (d.status === "Cancelled") {
          for (const l of o.lines as any[])
            for (const p of l.picks)
              await move(
                tx,
                p.id,
                p.warehouse,
                p.qty,
                actor,
                "Cancelled " + o.id,
                {
                  source: p.movement,
                  ref: o.id,
                  type: "Reservation release",
                  contra: p.movement ? "Reserved" : "Variance",
                },
              );
          if ((o.info as any).payment === "Credit")
            await tx.customer.update({
              where: { id: o.buyer },
              data: { balance: { decrement: o.total } },
            });
        }
        await salePosting(
          tx,
          await tx.sale.findUniqueOrThrow({ where: { id: o.id } }),
          actor,
        );
        await tx.recordEntry.create({
          data: { actor, kind: "audit", data: { id: o.id, status: d.status } },
        });
      });
    } else {
      const actionGrants: Record<string, string> = {
        reset: "settings",
        bulk: "bulk",
        gallery: "gallery",
        product: "products",
        purchase: "purchase",
        transfer: "inventory",
        adjust: "inventory",
        customer: "customers",
        settings: "settings",
        coupon: "coupon",
      };
      check(
        admin ||
          (Object.hasOwn(actionGrants, kind) && allowed(u, actionGrants[kind])),
        "Administrator required",
      );
      if (kind === "reset") {
        await db.recordEntry.deleteMany({ where: { id: "settings" } });
      } else if (kind === "bulk") {
        check(
          Array.isArray(d.rows) && d.rows.length > 0 && d.rows.length <= 500,
          "Choose 1–500 rows at a time",
        );
        const key = "batch:" + hash(JSON.stringify([d.mode, d.rows]));
        check(
          !(await db.recordEntry.findUnique({ where: { id: key } })),
          "This batch has already been imported.",
        );
        const existing = await db.product.findMany({
          select: { id: true, barcode: true },
        });
        const codes = new Set(existing.map((x) => x.id)),
          bars = new Set(existing.map((x) => x.barcode));
        const registered = new Set((await brandList()).map((b) => b.name));
        const errors: any[] = [],
          valid: any[] = [];
        for (const row of d.rows) {
          const id = String(row.id || "").trim(),
            barcode = String(row.barcode || "").trim();
          try {
            check(/^[a-zA-Z0-9_-]+$/.test(id), "Invalid code");
            if (d.mode === "stock") {
              check(codes.has(id), "Unknown code");
              valid.push({ id, qty: qty(row.qty) });
            } else {
              check(!codes.has(id), "Code already exists");
              check(
                barcode && !bars.has(barcode),
                "Duplicate or missing barcode",
              );
              check(
                row.name &&
                  row.category &&
                  row.brand &&
                  row.price &&
                  row.trade &&
                  row.cost !== undefined,
                "Missing product information",
              );
              check(
                registered.has(String(row.brand).trim()),
                "Add this brand and its logo in Brands before importing",
              );
              const data = {
                id,
                barcode,
                name: String(row.name),
                category: String(row.category),
                brand: String(row.brand).trim(),
                details: String(row.details || row.name),
                price: num(row.price),
                trade: num(row.trade),
                cost: num(row.cost),
                minimum: num(row.minimum || 0),
                warranty: qty(row.warranty || config.defaultWarranty),
                image: "/missing.svg",
              };
              valid.push(data);
              codes.add(id);
              bars.add(barcode);
            }
          } catch (e: any) {
            let n = 1;
            while (codes.has(id + "_" + n)) n++;
            errors.push({
              ...row,
              reason: e.message,
              suggestion: codes.has(id) ? id + "_" + n : "",
            });
          }
        }
        if (d.commit && valid.length)
          await db.$transaction(
            async (tx) => {
              await tx.recordEntry.create({
                data: { id: key, actor, kind, data: { count: valid.length } },
              });
              if (d.mode === "stock") {
                check(d.warehouse, "Choose a warehouse");
                for (const r of valid)
                  await move(
                    tx,
                    r.id,
                    d.warehouse,
                    r.qty,
                    actor,
                    "Stock import " + key.slice(6, 14),
                  );
              } else await tx.product.createMany({ data: valid });
            },
            { timeout: 30000 },
          );
        return { count: valid.length, errors };
      } else if (kind === "gallery") {
        check(
          /^[a-zA-Z0-9_-]+_00[1-6]$/.test(d.code),
          "Use CODE_001 to CODE_006",
        );
        const product = d.code.slice(0, -4),
          image = await file(f, true);
        await db.$transaction(async (tx) => {
          const id = "image:" + d.code;
          if (d.code.endsWith("001")) {
            await tx.product.updateMany({
              where: { id: product },
              data: { image },
            });
          }
          await tx.recordEntry.upsert({
            where: { id },
            create: { id, actor, kind, data: { product, image } },
            update: { actor, created: new Date(), data: { product, image } },
          });
        });
        await record("audit", { kind, id: d.code });
        return {};
      } else if (kind === "product") {
        check(/^[a-zA-Z0-9_-]+$/.test(d.id) && d.name && d.category && d.brand);
        const known = (await brandList()).some((b) => b.name === d.brand);
        if (!known)
          check(
            (
              await db.product.findUnique({
                where: { id: d.id },
                select: { brand: true },
              })
            )?.brand === d.brand,
            "Add the brand and its logo in Brands first",
          );
        const data = {
          name: d.name,
          category: d.category,
          brand: d.brand,
          barcode: d.barcode,
          details: d.details,
          price: num(d.price),
          trade: num(d.trade),
          cost: num(d.cost),
          minimum: num(d.minimum),
          warranty: qty(d.warranty),
          featured: !!d.featured,
          active: !!d.active,
          deal: !!d.deal,
          group: d.group || "",
        };
        const extraDays = num(d.extraDays || 0);
        check(
          Number.isInteger(extraDays) && extraDays <= 90,
          "Included warranty extension cannot exceed 90 days",
        );
        const dealer = d.dealer ? num(d.dealer) : null,
          volumeQty = d.volumeQty ? qty(d.volumeQty) : null,
          volumePrice = d.volumePrice ? num(d.volumePrice) : null;
        check(
          (!dealer || dealer >= data.minimum) &&
            ((!volumeQty && !volumePrice) ||
              (!!volumeQty && !!volumePrice && volumePrice >= data.minimum)),
          "Check tier quantities and minimum prices",
        );
        const merch = {
          allowExtension: d.allowExtension === "on",
          extraDays,
          dealer,
          volumeQty,
          volumePrice,
          sku: d.sku || d.id,
          model: d.model || "",
          origin: d.origin || "",
          manufacturer: d.manufacturer || "",
          specs: d.specs || "",
          condition: d.condition || "",
          tags: d.tags || "",
          weight: num(d.weight || 0),
          dimensions: String(d.dimensions || ""),
          taxClass: String(d.taxClass || ""),
          seoTitle: String(d.seoTitle || ""),
          seoDescription: String(d.seoDescription || ""),
          variantGroup: String(d.variantGroup || "")
            .trim()
            .slice(0, 80),
          variations: String(d.variations || "").trim(),
          description: d.description || "",
          threshold: num(d.lowStock || 5),
        };
        if (merch.variantGroup)
          check(
            merch.variations && !data.group,
            "Enter a variant label and leave the shared compatibility group empty for independent stock.",
          );
        const pictures: string[] = [];
        if (d.pictures !== undefined) {
          check(
            Array.isArray(d.pictures) &&
              d.pictures.length >= 1 &&
              d.pictures.length <= 6,
            "Select one to six images",
          );
          for (const [i, src] of d.pictures.entries()) {
            if (src === null) {
              pictures.push(await file(upload?.get("photo" + i) as File, true));
              continue;
            }
            check(
              typeof src === "string" &&
                src.startsWith("/") &&
                src !== "/missing.svg" &&
                ((await db.product.findFirst({
                  where: { image: src },
                  select: { id: true },
                })) ||
                  (await db.recordEntry.findFirst({
                    where: {
                      kind: "gallery",
                      data: { path: ["image"], equals: src },
                    },
                    select: { id: true },
                  }))),
              "This photo is no longer available. Refresh the gallery.",
            );
            pictures.push(src);
          }
          check(
            new Set(pictures).size === pictures.length,
            "Remove duplicate photos",
          );
        }
        await db.$transaction(async (tx) => {
          if (merch.variantGroup) {
            await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${merch.variantGroup}))`;
            const conflict = await tx.recordEntry.findFirst({
              where: {
                kind: "merch",
                id: { not: "merch-" + d.id },
                AND: [
                  {
                    data: {
                      path: ["variantGroup"],
                      equals: merch.variantGroup,
                    },
                  },
                  { data: { path: ["variations"], equals: merch.variations } },
                ],
              },
            });
            check(
              !conflict,
              "That option already exists in this variant group.",
            );
          }
          if (d.create) {
            check(pictures.length, "Add a main image");
            await tx.product.create({
              data: { ...data, id: d.id, image: pictures[0] },
            });
          } else
            await tx.product.update({
              where: { id: d.id },
              data: {
                ...data,
                ...(pictures.length ? { image: pictures[0] } : {}),
              },
            });
          if (pictures.length) {
            const previous = await tx.recordEntry.findMany({
              where: {
                kind: "gallery",
                data: { path: ["product"], equals: d.id },
              },
              orderBy: { id: "asc" },
            });
            if (d.create)
              check(
                previous.every((r) => pictures.includes((r.data as any).image)),
                "This code already has unlinked photos. Include them from the gallery before saving.",
              );
            else
              check(
                JSON.stringify(previous.map((r) => (r.data as any).image)) ===
                  JSON.stringify(d.previous),
                "Photos changed while editing. Reload before saving.",
              );
            await tx.recordEntry.deleteMany({
              where: { kind: "gallery", id: { in: previous.map((r) => r.id) } },
            });
            await tx.recordEntry.createMany({
              data: pictures.map((image, i) => ({
                id: "image:" + d.id + "_00" + (i + 1),
                kind: "gallery",
                actor,
                data: { product: d.id, image },
              })),
            });
          }
          await tx.recordEntry.upsert({
            where: { id: "merch-" + d.id },
            create: { id: "merch-" + d.id, kind: "merch", actor, data: merch },
            update: { actor, data: merch },
          });
        });
      } else if (["purchase", "transfer", "adjust"].includes(kind)) {
        await db.$transaction(async (tx) => {
          const n = qty(d.qty);
          check(d.warehouse && d.reason);
          const rules = await policy(tx),
            ref = String(d.reference || crypto.randomUUID()).trim();
          if ((rules.approvals || rules.enabled) && kind === "purchase")
            throw Error("Use an approved PO and goods receipt.");
          if (rules.enabled)
            await tx.recordEntry.create({
              data: {
                id: "stockDoc:" + hash(ref),
                actor,
                kind: "stockDoc",
                data: { ref, kind },
              },
            });
          if (["Expired", "Damaged"].includes(d.type))
            check(d.remove, "Choose Remove stock to record a write-off");
          const delta =
            kind === "transfer" || (kind === "adjust" && d.remove) ? -n : n;
          if (rules.approvals && kind === "adjust") {
            await tx.recordEntry.create({
              data: {
                kind: "adjustRequest",
                id: "adjust:" + hash(ref),
                actor,
                data: {
                  product: d.id,
                  warehouse: d.warehouse,
                  ref,
                  delta,
                  reason: d.reason,
                  type: d.type || "Adjustment",
                },
              },
            });
            return;
          }
          const out = await move(
            tx,
            d.id,
            d.warehouse,
            delta,
            actor,
            kind + " " + d.reason,
            {
              ref,
              type: d.type || kind,
              skip: kind === "transfer",
              ...(kind === "purchase"
                ? { unit: cents(d.unit), contra: "Payables" }
                : {}),
            },
          );
          if (kind === "transfer") {
            check(d.to && d.to !== d.warehouse);
            await move(
              tx,
              d.id,
              d.to,
              n,
              actor,
              "Transfer from " + d.warehouse,
              {
                ref,
                type: "Transfer in",
                layers: out.taken,
                value: out.value,
                skip: true,
              },
            );
          }
          if (kind === "purchase")
            await tx.recordEntry.create({
              data: { actor, kind, data: { ...d, total: num(d.unit) * n } },
            });
        });
      } else if (kind === "customer") {
        check(["Wholesale", "Dealer", "Retail"].includes(d.role));
        const c = await db.customer.findUniqueOrThrow({ where: { id: +d.id } });
        check(!staff(c.role));
        await db.customer.update({
          where: { id: c.id },
          data: {
            role: d.role,
            credit: num(d.credit),
            ...(d.role === "Retail" && trade(c.role)
              ? {
                  code: c.alias?.startsWith("RT") ? c.alias : await code(),
                  alias: c.code,
                }
              : {}),
            ...(trade(d.role) && c.code.startsWith("RT")
              ? { alias: c.code, code: await code(true) }
              : {}),
          },
        });
      } else if (kind === "staff") {
        check(
          admin && d.name && d.phone && /^[^@ ]+@[^@ ]+\.[^@ ]+$/.test(email),
        );
        const roleId = d.roleId ? String(d.roleId) : "";
        const staffCode = await code();
        const created = await db.$transaction(async (tx) => {
          if (roleId) {
            await tx.$queryRaw`SELECT id FROM "RecordEntry" WHERE id=${roleId} FOR UPDATE`;
            await tx.recordEntry.findFirstOrThrow({
              where: { kind: "deskRole", id: roleId },
            });
          }
          return tx.customer.create({
            data: {
              name: d.name,
              phone: d.phone,
              hash: password(d.password),
              role: "Sales",
              email,
              code: staffCode,
              profile: roleId ? { roleId } : {},
            },
          });
        });
        await record("audit", { kind, id: created.id, roleId });
        return {};
      } else if (kind === "settings") {
        d.googleReview = String(
          d.googleReview ?? config.googleReview ?? "",
        ).trim();
        if (d.googleReview) {
          const link = URL.canParse(d.googleReview)
            ? new URL(d.googleReview)
            : null;
          check(
            link?.protocol === "https:" &&
              [
                "www.google.com",
                "maps.google.com",
                "search.google.com",
                "maps.app.goo.gl",
                "g.page",
                "google.com",
                "share.google",
              ].includes(link.hostname) &&
              !link.username &&
              !link.password,
            "Use a Google Business Profile review link",
          );
        }
        check(
          num(d.earnEvery) >= 0 &&
            num(d.pointValue) >= 0 &&
            num(d.redeemLimit) <= 100 &&
            num(d.extendedDeduction) <= 100 &&
            qty(d.defaultWarranty) > 0,
          "Check rewards and warranty limits",
        );
        check(
          ["Light", "Dark"].includes(d.theme) &&
            ["A5", "80mm"].includes(d.invoiceSize),
          "Invalid display settings",
        );
        const channels = String(d.deliveryMethods)
          .split(",")
          .map((x) => x.trim());
        const terminal = String(d.posPayments)
          .split(",")
          .map((x) => x.trim());
        check(
          terminal.every((m) =>
            [
              "Cash",
              "COD",
              "Bank Transfer",
              "Card terminal",
              "Split",
              "Credit",
            ].includes(m),
          ) && terminal.some((m) => m !== "Credit"),
          "Choose a POS payment method for retail customers",
        );
        check(
          channels.every((m) => ["Pickup", "Courier", "PickMe"].includes(m)) &&
            (channels.some((m) => m !== "Courier") ||
              (await courierList(config)).some((c) => c.active)),
          "Select an available delivery method",
        );
        const methods = String(d.onlinePayments)
          .split(",")
          .map((s) => s.trim());
        check(
          methods.every((s) =>
            ["Cash", "Bank Transfer", "COD", "PayHere", "Credit"].includes(s),
          ) &&
            methods.some(
              (s) =>
                ["Cash", "Bank Transfer", "COD"].includes(s) ||
                (s === "PayHere" && configured),
            ),
          "Enable at least one available retail payment method",
        );
        check(
          d.synonyms.length <= 600 &&
            d.synonyms
              .split(";")
              .every((s: string) => s.split(",").length <= 12),
          "Use up to 12 synonyms per group",
        );
        check(
          [d.earnEvery, d.pointValue, d.redeemLimit].every((n) =>
            Number.isInteger(+n),
          ),
          "Use whole amounts for points",
        );
        const data = {
          ...config,
          ...Object.fromEntries(
            Object.keys(config)
              .filter((k) => k !== "couriers")
              .map((k) => [
                k,
                typeof (config as any)[k] === "number"
                  ? num(d[k])
                  : String(d[k]),
              ]),
          ),
        };
        await db.recordEntry.upsert({
          where: { id: "settings" },
          create: { id: "settings", actor, kind, data },
          update: { data },
        });
      } else if (kind === "coupon") {
        check(
          !!d.percent !== !!d.fixed,
          "Choose either percentage or fixed discount",
        );
        check(
          (d.fixed ? num(d.fixed) > 0 : qty(d.percent) <= 100) &&
            num(d.min) >= 0 &&
            d.code?.trim() &&
            Date.parse(d.until + "T23:59:59+05:30") > Date.now(),
          "Check coupon amount and expiry",
        );
        if (d.cap) check(num(d.cap) > 0);
        if (d.uses) qty(d.uses);
        if (d.perCustomer) qty(d.perCustomer);
        const coupon = { ...d, code: d.code.toUpperCase() };
        if ((await policy()).approvals) {
          await record("discountRequest", { ref: coupon.code, coupon });
          await record("audit", { kind: "Coupon submitted", id: coupon.code });
          return { message: "Submitted for approval" };
        }
        await record(kind, coupon);
      } else throw Error("Unknown action");
      await record("audit", { kind, id: d.id || "" });
    }
    return {};
  } catch (e: any) {
    return {
      error:
        e.code === "P2002"
          ? "This entry already exists."
          : e.code || e.message.length > 140
            ? "Unable to save. Check the details and try again."
            : e.message,
    };
  }
}
