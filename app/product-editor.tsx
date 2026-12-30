"use client";
import { useEffect, useState, useRef } from "react";
import {
  Images,
  UploadCloud,
  ArrowLeft,
  ArrowRight,
  X,
  Star,
  Save,
  ImagePlus,
} from "lucide-react";
import { action } from "./action";

import Picker, { type Photo } from "./photo-picker";
export default function ProductEditor({
  p,
  brands,
  categories,
  taxRules,
  variantGroups,
  manage,
  config,
  Field,
}: any) {
  const existing = Array.from(
    new Set<string>(
      [p.image, ...(p.photos || [])].filter((x) => x && x !== "/missing.svg"),
    ),
  );
  const [photos, change] = useState<Photo[]>(existing.map((src) => ({ src }))),
    [picker, show] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [warning, warn] = useState("");
  const urls = useRef(new Set<string>()),
    drag = useRef<number | null>(null);
  useEffect(() => {
    const all = urls.current;
    return () => all.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  function add(files: FileList | null) {
    if (!files?.length) return;
    const batch = Array.from(files);
    if (batch.length + photos.length > 6)
      return warn("Each product can have up to six photos.");
    if (
      batch.some(
        (f) =>
          !f.size ||
          f.size > 2097152 ||
          !/^image\/(jpeg|webp|png|avif|gif)$/.test(f.type),
      )
    )
      return warn("Select JPG, PNG, WebP, AVIF or GIF files up to 2 MB each.");
    change([
      ...photos,
      ...batch.map((file) => {
        const src = URL.createObjectURL(file);
        urls.current.add(src);
        return { src, file };
      }),
    ]);
    warn("");
  }
  function move(i: number, to: number) {
    const next = [...photos];
    next.splice(to, 0, ...next.splice(i, 1));
    change(next);
  }
  function plan(k: string, label: string, numeric = false) {
    return (
      <Field
        name={k}
        label={label}
        type={numeric ? "number" : "text"}
        optional
        value={p.plan?.[k === "lowStock" ? "threshold" : k]}
        min={numeric ? 0 : undefined}
        step={["volumePrice", "dealer"].includes(k) ? ".01" : undefined}
      />
    );
  }
  return (
    <form
      className="productEdit"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const changed =
          photos.length !== existing.length ||
          photos.some((x, i) => x.src !== existing[i]);
        if (!photos.length && (!p.id || changed))
          return fail("Choose at least one product photo.");
        const values = Object.fromEntries(new FormData(e.currentTarget)),
          uploads = new FormData();
        const pictures = photos.map(({ src, file }, i) => {
          if (file) uploads.set("photo" + i, file);
          return file ? null : src;
        });
        wait(true);
        fail("");
        try {
          const result = await action(
            "product",
            {
              ...values,
              create: !p.id,
              ...(changed ? { pictures, previous: p.photos || [] } : {}),
            },
            uploads,
          );
          if (result.error) fail(result.error);
          else {
            sessionStorage.setItem("flash", "Product saved");
            location.assign("/admin/products");
          }
        } catch {
          fail("Could not save this product. Check your files and connection.");
        } finally {
          wait(false);
        }
      }}
    >
      <div className="editStack">
        <section className="editPanel">
          <h3>Product information</h3>
          <Field
            name="name"
            wide
            label="Product name"
            value={p.name}
            placeholder="Enter product name"
          />
          <Field
            name="id"
            label="Product code"
            value={p.id}
            readOnly={!!p.id}
            pattern={"[A-Za-z0-9_\\-]+"}
          />
          <Field name="barcode" label="Barcode" value={p.barcode} />
          <Field
            name="brand"
            options={Array.from(
              new Set([
                ...brands.map((x: any) => x.name),
                ...(p.brand ? [p.brand] : []),
              ]),
            )}
            value={p.brand}
          />
          <Field name="category" list="editCategories" value={p.category} />
          <datalist id="editCategories">
            {categories.map((c: string) => (
              <option key={c}>{c}</option>
            ))}
          </datalist>
          {manage && (
            <a
              className="wide"
              href="/admin/brands"
              target="_blank"
              rel="noopener"
            >
              Manage brands and logos ↗
            </a>
          )}
          <Field
            wide
            name="details"
            label="Short description"
            value={p.details}
          />
          <label className="wide">
            Full description
            <textarea
              name="description"
              defaultValue={p.plan?.description}
              rows={3}
            />
          </label>
        </section>
        <section className="editPanel">
          <h3>
            Pricing <small>LKR</small>
          </h3>
          {[
            ["price", "Retail price"],
            ["trade", "Wholesale price"],
            ["minimum", "Minimum price"],
            ["cost", "Cost price"],
          ].map(([k, label]) => (
            <Field
              key={k}
              name={k}
              label={label}
              value={p[k] ?? (k === "minimum" ? 0 : "")}
              type="number"
              min="0"
              step=".01"
            />
          ))}
          {plan("dealer", "Dealer price", true)}
          {plan("volumePrice", "Volume price per unit", true)}
          {plan("volumeQty", "Volume quantity", true)}
        </section>
        <section className="editPanel">
          <h3>Specifications & inventory</h3>
          {plan("sku", "SKU")}
          {plan("model", "Model")}
          {plan("manufacturer", "Manufacturer")}
          {plan("origin", "Country of origin")}
          {plan("condition", "Condition")}
          {plan("tags", "Tags")}
          <Field
            name="group"
            label="Compatibility group"
            optional
            value={p.group}
          />
          {plan("lowStock", "Low stock threshold", true)}
          {plan("weight", "Weight (g)", true)}
          {plan("dimensions", "Dimensions (cm)")}
          <Field
            name="taxClass"
            optional
            label="Tax class"
            value={p.plan?.taxClass || ""}
            options={Array.from(
              new Set([
                ...taxRules.map((x: any) => x.name),
                ...(p.plan?.taxClass ? [p.plan.taxClass] : []),
              ]),
            )}
          />
          <Field
            name="variantGroup"
            label="Variant group"
            optional
            list="variantGroups"
            value={p.plan?.variantGroup}
          />
          <datalist id="variantGroups">
            {variantGroups.map((x: string) => (
              <option key={x}>{x}</option>
            ))}
          </datalist>
          <small className="wide">
            Give each option a unique product code and barcode. Use the same
            variant group for related options. Stock is counted independently.
          </small>
          {plan("variations", "Variation details")}
          {plan("seoTitle", "SEO title")}
          {plan("seoDescription", "SEO description")}
          <label className="wide">
            Technical specifications
            <textarea name="specs" rows={3} defaultValue={p.plan?.specs} />
          </label>
        </section>
      </div>
      <div className="editStack">
        <section className="editPanel photoEdit">
          <h3>
            Product images <small>{photos.length} / 6</small>
          </h3>
          {photos.length > 0 ? (
            <div className="mainShot">
              <img src={photos[0].src} alt="Main product" />
              <b>
                <Star /> Main image
              </b>
            </div>
          ) : (
            <div className="mainShot">
              <ImagePlus />
              <span>Choose a main image</span>
            </div>
          )}
          {photos.length > 0 && (
            <>
              <div className="editThumbs">
                {photos.map((photo, i) => (
                  <div
                    key={photo.src}
                    draggable
                    onDragStart={() => (drag.current = i)}
                    onDragEnd={() => (drag.current = null)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (drag.current !== null) move(drag.current, i);
                      drag.current = null;
                    }}
                  >
                    <img
                      src={photo.src}
                      draggable={false}
                      alt={"Image " + (i + 1)}
                    />
                    <div>
                      {[
                        ["Move left", ArrowLeft, i - 1],
                        ["Make main", Star, 0],
                        ["Move right", ArrowRight, i + 1],
                        ["Remove", X, -1],
                      ].map(([name, Icon, to]: any) => (
                        <button
                          type="button"
                          key={name}
                          aria-label={name + " " + (i + 1)}
                          title={name}
                          disabled={
                            name !== "Remove" &&
                            (to < 0 || to === i || to >= photos.length)
                          }
                          onClick={() => {
                            warn("");
                            if (name === "Remove")
                              change(photos.filter((x) => x !== photo));
                            else move(i, to);
                          }}
                        >
                          <Icon />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <small>
                Drag or use the arrows to reorder. Select the star to set the
                main image.
              </small>
            </>
          )}
          {photos.length < 6 && (
            <>
              <button
                className="outline"
                type="button"
                onClick={() => {
                  warn("");
                  show(true);
                }}
              >
                <Images />
                Choose from gallery
              </button>
              <label
                className="libDrop"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  add(e.dataTransfer.files);
                }}
              >
                <UploadCloud />
                <b>Drop images or browse files</b>
                <small>Up to 2 MB each</small>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                  aria-label="Upload product photos"
                  onChange={(e) => {
                    add(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
            </>
          )}
          {warning && <p role="alert">{warning}</p>}
        </section>
        <section className="editPanel">
          <h3>Visibility</h3>
          {[
            ["active", "Active in store"],
            ["featured", "Featured product"],
            ["deal", "Special offer"],
          ].map(([k, label]) => (
            <label key={k} className="editSwitch">
              <input
                type="checkbox"
                name={k}
                defaultChecked={p[k] ?? k === "active"}
              />
              {label}
            </label>
          ))}
        </section>
        <section className="editPanel">
          <h3>Warranty</h3>
          <Field
            name="warranty"
            label="Warranty days"
            type="number"
            min={1}
            value={p.warranty ?? config.defaultWarranty}
          />
          {plan("extraDays", "Extra days included", true)}
          <label className="editSwitch">
            <input
              type="checkbox"
              name="allowExtension"
              defaultChecked={p.allowExtension}
            />
            Offer 3 extra months for 30% more
          </label>
        </section>
      </div>
      <div className="editSave">
        {error && <span role="alert">{error}</span>}
        <a href="/admin/products">Cancel</a>
        <button className="solid" disabled={busy}>
          <Save />
          {busy ? "Saving…" : "Save product"}
        </button>
      </div>
      {picker && (
        <Picker photos={photos} onChange={change} close={() => show(false)} />
      )}
    </form>
  );
}
