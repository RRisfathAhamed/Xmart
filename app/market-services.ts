import { db, staff, hash } from "./db";
import { allowed } from "./access";
import { browse } from "./catalog";

// Local nearest-neighbour retrieval. Learn document frequencies from active listings.
const terms = (s: string) => [
  ...new Set(
    (
      s
        .toLowerCase()
        .replace(/(\d)\s+(gb|tb|mah|w)\b/g, "$1$2")
        .match(/[a-z0-9]+/g) || []
    )
      .map((t) => t.replace(/([a-z]{3,})s$/, "$1"))
      .filter(
        (t) =>
          !/^(i|the|a|an|and|want|my|for|to|with|need|best|of|on|in|me|show|find|please|only|new|good|buy|can|you|recommend|like)$/.test(
            t,
          ),
      ),
  ),
];
const intents: [RegExp, string][] = [
  [
    /music|listening|workout|audio|earphone/,
    "earbuds headphones headset audio",
  ],
  [/scratch|protect|protection/, "tempered glass protector case"],
  [
    /power cut|portable battery|battery backup|on the go/,
    "power banks powerbank",
  ],
  [/photography|camera|smartphone|\bphones?\b/, "smartphones mobile phones"],
  [/charging|recharge/, "chargers adapter cable"],
  [/fitness|steps|running/, "smartwatches watch wearables"],
];
async function train() {
  const count = new Map<string, number>();
  const docs = (
    await db.product.findMany({
      where: { active: true },
      select: {
        id: true,
        name: true,
        category: true,
        brand: true,
        details: true,
      },
    })
  ).map((p) => {
    const title = terms([p.name, p.brand, p.category, p.id].join(" ")),
      words = terms([...title, p.details.slice(0, 800)].join(" "));
    for (const t of words) count.set(t, (count.get(t) || 0) + 1);
    return { id: p.id, title, words, brand: p.brand.toLowerCase() };
  });
  return { docs, count, until: Date.now() + 60000 };
}
let model: ReturnType<typeof train> | undefined;
async function discover(text: string, role?: string) {
  let max = Infinity,
    min = 0;
  const q = text
    .toLowerCase()
    .replace(/,/g, "")
    .replace(
      /(under|below|up to|less than|budget(?: of)?|over|above|at least|max)\s*(?:rs\.?|lkr)?\s*(\d+(?:\.\d+)?)\s*(k)?\b/g,
      (_, op, n, k) => {
        const value = +n * (k ? 1000 : 1);
        if (["above", "over", "at least"].includes(op)) min = value;
        else max = value;
        return "";
      },
    );
  if (!model || (await model).until < Date.now())
    model = train().catch((e) => {
      model = undefined;
      throw e;
    });
  const { docs, count } = await model;
  const exact = terms(q),
    near = terms(
      intents
        .filter(([re]) => re.test(q))
        .map(([, v]) => v)
        .join(" "),
    );
  const brands = new Set(
    docs
      .map((d) => d.brand)
      .filter((b) => b.length > 1 && terms(b).every((t) => exact.includes(t))),
  );
  const required = exact.filter((t) =>
    /^\d+(gb|tb|mah|w)$|^(iphone|galaxy|ipad|airpods?|black|white|blue|pink|silver|gold|green|purple)$/.test(
      t,
    ),
  );
  const weights = new Map(
    [...near, ...exact].map((t) => [
      t,
      (exact.includes(t) ? 1 : 0.32) *
        Math.log(1 + docs.length / (count.get(t) || 1)),
    ]),
  );
  const ranked = docs
    .filter(
      (d) =>
        (!brands.size || brands.has(d.brand)) &&
        required.every((t) => d.words.includes(t)),
    )
    .map((d) => ({
      id: d.id,
      score:
        d.words.reduce(
          (sum, t) =>
            sum + (weights.get(t) || 0) * (d.title.includes(t) ? 3 : 1),
          0,
        ) / Math.sqrt(8 + d.words.length),
    }))
    .filter((d) => d.score > 0 || (!exact.length && (isFinite(max) || min > 0)))
    .sort((a, b) => b.score - a.score);
  const items: any[] = [];
  for (let i = 0; i < ranked.length && items.length < 4; i += 100) {
    const params = new URLSearchParams({ stock: "yes" });
    const batch = ranked.slice(i, i + 100);
    for (const d of batch) params.append("id", d.id);
    const result = await browse(params, role);
    for (const d of batch) {
      const p = result.items.find((p: any) => p.id === d.id);
      if (p && p.price >= min && p.price <= max) items.push(p);
    }
  }
  return { items: items.slice(0, 4) };
}
function requireValue(ok: unknown, message: string) {
  if (!ok) throw Error(message);
}
export async function marketAction(kind: string, d: any, u: any) {
  if (kind === "discover")
    return discover(
      String(d.query || "")
        .trim()
        .slice(0, 180),
      u?.role,
    );
  const actor = u?.id,
    moderator = !!u && allowed(u, "reviews");
  if (kind === "publishAnswer") {
    requireValue(moderator, "Reviews permission required");
    const answer = String(d.answer || "").trim();
    requireValue(
      answer.length <= 1500,
      "Limit your answer to 1,500 characters.",
    );
    return db.$transaction(async (tx) => {
      const row = await tx.recordEntry.findFirstOrThrow({
        where: { id: String(d.id), kind: "productQuestion" },
      });
      const data = row.data as any;
      await tx.recordEntry.update({
        where: { id: row.id },
        data: { data: { ...data, answer, by: actor } },
      });
      await tx.recordEntry.create({
        data: {
          actor,
          kind: "audit",
          data: {
            action: answer
              ? "Published product answer"
              : "Withdrew product answer",
            reference: row.id,
          },
        },
      });
      return {};
    });
  }
  const product = String(d.product || "");
  if (kind === "productDiscussion" && !product) {
    requireValue(moderator, "Reviews permission required");
    const rows = await db.recordEntry.findMany({
      where: { kind: "productQuestion" },
      orderBy: [{ created: "desc" }, { id: "desc" }],
      take: 31,
      ...(d.after ? { cursor: { id: String(d.after) }, skip: 1 } : {}),
    });
    return {
      rows: rows.slice(0, 30).map((r) => ({ id: r.id, ...(r.data as object) })),
      more: rows.length > 30,
    };
  }
  const p = await db.product.findFirstOrThrow({
    where: { id: product, active: true },
    select: { name: true },
  });
  const id = "watch:" + actor + ":" + product;
  const where = {
    kind: "productQuestion",
    data: { path: ["product"], equals: product },
  };
  if (kind === "productDiscussion") {
    const rows = await db.recordEntry.findMany({
      where: {
        ...where,
        OR: [
          { data: { path: ["answer"], not: "" } },
          ...(actor ? [{ actor }] : []),
        ],
      },
      orderBy: { created: "desc" },
      take: 50,
    });
    return {
      watching:
        !!actor && !!(await db.recordEntry.findUnique({ where: { id } })),
      rows: rows.map((r) => {
        const { question, answer } = r.data as any;
        return { id: r.id, question, answer };
      }),
    };
  }
  requireValue(actor && !staff(u.role), "Sign in with a customer account.");
  if (kind === "askProduct") {
    const question = String(d.question || "").trim();
    requireValue(
      question.length >= 6 && question.length <= 400,
      "Use 6 to 400 characters.",
    );
    requireValue(
      (await db.recordEntry.count({
        where: {
          actor,
          kind: "productQuestion",
          created: { gt: new Date(Date.now() - 3600000) },
        },
      })) < 10,
      "Try again in an hour.",
    );
    const key =
      "question:" +
      hash(JSON.stringify([actor, product, question.toLowerCase()]));
    await db.recordEntry.upsert({
      where: { id: key },
      create: {
        id: key,
        kind: "productQuestion",
        actor,
        data: { product, name: p.name, question, answer: "" },
      },
      update: {},
    });
    return {};
  }
  if (d.on === true) {
    const item = (await browse(new URLSearchParams({ id: product }), u.role))
      .items[0];
    const data = { product, price: item.price, role: u.role };
    await db.recordEntry.upsert({
      where: { id },
      create: { id, kind: "priceWatch", actor, data },
      update: {},
    });
  } else
    await db.recordEntry.deleteMany({
      where: { id, actor, kind: "priceWatch" },
    });
  return { watching: d.on === true };
}

let polling = false;
export async function pollPrices() {
  if (polling) return;
  polling = true;
  try {
    let after = "";
    for (;;) {
      const rows = await db.recordEntry.findMany({
        where: { kind: "priceWatch", id: { gt: after } },
        take: 150,
        orderBy: { id: "asc" },
      });
      if (!rows.length) break;
      after = rows[rows.length - 1].id;
      const users = await db.customer.findMany({
        where: { id: { in: rows.map((r) => r.actor) } },
        select: { id: true, role: true, profile: true },
      });
      for (const role of new Set(users.map((u) => u.role))) {
        const selected = rows.filter((r) =>
          users.some(
            (u) =>
              u.id === r.actor &&
              u.role === role &&
              !(u.profile as any).disabled,
          ),
        );
        if (!selected.length) continue;
        const params = new URLSearchParams();
        for (const r of selected) params.append("id", (r.data as any).product);
        const { items } = await browse(params, role);
        for (const r of selected) {
          const data = r.data as any,
            p = items.find((p: any) => p.id === data.product);
          if (!p || (p.price === data.price && role === data.role)) continue;
          await db.$transaction(async (tx) => {
            const update = await tx.recordEntry.updateMany({
              where: { id: r.id, data: { equals: data } },
              data: { data: { product: p.id, price: p.price, role } },
            });
            if (update.count && role === data.role && p.price < data.price) {
              const text = "Price dropped · " + p.name;
              await tx.recordEntry.createMany({
                data: [
                  {
                    actor: r.actor,
                    kind: "notice",
                    data: { text, href: "/product/" + p.id },
                  },
                  {
                    actor: 0,
                    kind: "audit",
                    data: { action: "Price alert", reference: p.id },
                  },
                ],
              });
            }
          });
        }
      }
    }
  } finally {
    polling = false;
  }
}
