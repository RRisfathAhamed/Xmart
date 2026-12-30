import { readFrame } from "./category-frame";
import { validateCarousel } from "./banners";
import { db } from "./db";
import { allowed } from "./access";
import { createHash } from "node:crypto";
export const modules = {
  categories: "categories",
  cms: "cms",
  marketing: "marketing",
  moderate: "reviews",
  orderNote: "orders",
  publishProducts: "products",
  couponStatus: "coupon",
  notifyTemplate: "notifications",
  customerAccess: "customers",
};
export async function manage(
  kind: string,
  d: any,
  user: any,
  f: File | null,
  upload: (f: File, pub: boolean) => Promise<string>,
) {
  const grant = modules[kind as keyof typeof modules];
  if (!allowed(user, grant)) throw Error("Permission denied");
  const actor = user.id;
  const str = (value: any, max = 200) =>
    String(value || "")
      .trim()
      .slice(0, max);
  function requireValue(v: any, message = "Check the details") {
    if (!v) throw Error(message);
  }
  let target = str(d.id);
  const idFor = (key: string) =>
    kind + ":" + createHash("sha256").update(key).digest("hex");
  let id = "",
    data: any = {};
  if (kind === "orderNote") {
    const sale = await db.sale.findUniqueOrThrow({ where: { id: target } });
    requireValue(
      user.role === "Admin" ||
        (sale.channel === "Web" && (!sale.agent || sale.agent === actor)),
    );
    const note = str(d.note, 1500);
    requireValue(note);
    await db.recordEntry.create({
      data: { kind, actor, data: { order: target, note } },
    });
  } else if (kind === "publishProducts") {
    const ids = Array.from(new Set<string>(d.ids));
    requireValue(
      ids.length &&
        ids.length <= 100 &&
        ["active", "featured", "deal"].includes(d.field) &&
        typeof d.value === "boolean",
    );
    await db.product.updateMany({
      where: { id: { in: ids } },
      data: { [d.field]: d.value },
    });
    target = ids.join(",");
  } else if (kind === "customerAccess") {
    const client = await db.customer.findUniqueOrThrow({
      where: { id: Number(target) },
    });
    requireValue(
      ["Retail", "Wholesale", "Dealer", "Pending"].includes(client.role) &&
        typeof d.block === "boolean",
    );
    await db.$transaction([
      db.customer.update({
        where: { id: client.id },
        data: { profile: { ...(client.profile as object), disabled: d.block } },
      }),
      db.session.deleteMany({ where: { user: client.id } }),
    ]);
  } else if (kind === "couponStatus") {
    const coupon = await db.recordEntry.findFirstOrThrow({
      where: { id: target, kind: "coupon" },
    });
    await db.recordEntry.update({
      where: { id: target },
      data: { data: { ...(coupon.data as object), paused: !!d.paused } },
    });
  } else if (kind === "moderate") {
    const buyer = Number(d.buyer),
      product = target;
    await db.review.findUniqueOrThrow({
      where: { buyer_product: { buyer, product } },
    });
    requireValue(["Approved", "Rejected", "Pending"].includes(d.status));
    id = "review:" + buyer + ":" + product;
    data = { status: d.status, reply: str(d.reply, 1000) };
  } else if (kind === "categories") {
    const name = str(d.name, 120),
      parent = str(d.parent, 120);
    requireValue(
      name && name !== parent,
      "Enter a category and a different parent",
    );
    id = idFor(name.toLowerCase());
    target = name;
    const list = await db.recordEntry.findMany({ where: { kind } });
    const tree = new Map(list.map(({ data: r }: any) => [r.name, r.parent]));
    let ancestor = parent;
    const seen = new Set([name]);
    while (ancestor) {
      requireValue(
        !seen.has(ancestor),
        "Categories cannot contain their parents",
      );
      seen.add(ancestor);
      ancestor = tree.get(ancestor);
    }
    const old: any = list.find((x) => x.id === id)?.data;
    if (f?.size)
      requireValue(
        f.size <= 2097152 &&
          ["image/jpeg", "image/webp", "image/png", "image/avif"].includes(
            f.type,
          ),
        "Choose a JPG, PNG, WebP or AVIF up to 2 MB.",
      );
    const selected = str(d.galleryImage, 512);
    if (selected) {
      requireValue(
        allowed(user, "gallery") || allowed(user, "products"),
        "Gallery permission required",
      );
      requireValue(
        !f?.size &&
          /^\/(?:file\?id=public-[a-f0-9]{32}\.webp|[\w/-]+\.(?:webp|png|jpe?g|avif))$/i.test(
            selected,
          ),
        "Select a public gallery photo.",
      );
      const found =
        (await db.product.findFirst({
          where: { image: selected },
          select: { id: true },
        })) ||
        (await db.recordEntry.findFirst({
          where: {
            kind: "gallery",
            data: { path: ["image"], equals: selected },
          },
          select: { id: true },
        }));
      requireValue(
        found,
        "This photo is no longer available. Choose another photo.",
      );
    }
    const frame = d.cropZoom !== undefined ? readFrame(d) : old?.frame || null;
    data = {
      name,
      frame,
      parent,
      description: str(d.description, 2000),
      position: Number(d.position) || 0,
      active: d.active === "on",
      image: f?.size
        ? await upload(f, true)
        : d.resetImage === "yes"
          ? ""
          : selected || old?.image || "",
    };
  } else if (kind === "cms" || kind === "marketing") {
    const key = kind === "marketing" ? "promo" : str(d.key);
    requireValue(
      /^(hero|footer|navigation|sections|\/[a-z-]+|blog-[a-z0-9-]+)$/.test(
        key,
      ) || kind === "marketing",
      "Use a valid page identifier",
    );
    id = idFor(key);
    target = key;
    const old: any = (await db.recordEntry.findUnique({ where: { id } }))?.data;
    if (key === "hero") {
      requireValue(["Draft", "Publish", "Unpublish"].includes(d.state));
      const draft = validateCarousel(d);
      data = {
        key,
        draft,
        state: d.state,
        live:
          d.state === "Publish"
            ? draft
            : d.state === "Draft"
              ? old?.live || null
              : { ...draft, banners: [] },
      };
    } else {
      const link = str(d.link, 250);
      requireValue(
        !link || (/^\/[\w/?=.&%#+-]*$/.test(link) && !link.startsWith("//")),
        "Use a local link starting with /",
      );
      const image = f?.size
        ? await upload(f, true)
        : d.clear
          ? ""
          : old?.draft?.image || "";
      const draft = {
        title: str(d.title, 150),
        copy: str(d.copy, 10000),
        image,
        link,
      };
      if (key === "navigation")
        requireValue(
          draft.copy
            .split("\n")
            .every((x) => /^[^|]+\|\/(?!\/)[\w/?=.&%#+-]*$/.test(x.trim())),
          "Enter one Label|/path per line",
        );
      requireValue(["Draft", "Publish", "Unpublish"].includes(d.state));
      data = {
        key,
        draft,
        live:
          d.state === "Publish"
            ? draft
            : d.state === "Draft"
              ? old?.live || null
              : null,
        state: d.state,
      };
    }
  } else if (kind === "notifyTemplate") {
    target = str(d.key, 80);
    requireValue(target && str(d.text));
    id = idFor(target);
    data = { key: target, text: str(d.text, 1000) };
  }
  if (id)
    await db.recordEntry.upsert({
      where: { id },
      create: { actor, id, kind, data },
      update: { actor, data, created: new Date() },
    });
  await db.recordEntry.create({
    data: {
      kind: "audit",
      actor,
      data: { kind, id: target, change: d.status || d.state || d.field || "" },
    },
  });
}
