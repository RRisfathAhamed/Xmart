"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUp,
  ArrowDown,
  Trash2,
  Plus,
  Upload,
  Images,
  Monitor,
  Smartphone,
  Crop,
  ArrowUpRight,
} from "lucide-react";
import { action } from "./action";
import { bannerSettings, validateCarousel, type Banner } from "./banners";

import Picker from "./photo-picker";
import { usePhotoCrop } from "./photo-crop";
import { artworkAspect } from "./banners";
import { center, type CategoryFrame } from "./category-frame";

export function BannerEditor({ record, config, say, canBrowse }: any) {
  const router = useRouter();
  const [model, set] = useState(() =>
    bannerSettings(record?.draft || record?.live, config),
  );
  const [index, select] = useState(0),
    [busy, wait] = useState(""),
    [error, warn] = useState(""),
    [dirty, mark] = useState(false);
  const { banners, seconds, autoplay } = model;
  const current = banners[index];
  const [mobile, device] = useState(false);
  const [editing, edit] = useState(false);
  const [gallery, browse] = useState(false);
  const [previous, remember] = useState<Partial<Banner> | null>(null);
  const custom = mobile && !!current?.mobileImage;
  const src = (custom ? current?.mobileImage : current?.image) || "";
  const frame = custom ? current?.mobileFrame : current?.frame;
  const aspect =
    mobile && (custom || editing)
      ? artworkAspect.mobile
      : artworkAspect.desktop;
  function snapshot() {
    return mobile
      ? { mobileImage: current.mobileImage, mobileFrame: current.mobileFrame }
      : { image: current.image, frame: current.frame };
  }
  function switchDevice(next: boolean) {
    device(next);
    edit(false);
    remember(null);
  }
  function choosePhoto(image: string) {
    remember(snapshot());
    patch(
      mobile
        ? { mobileImage: image, mobileFrame: center }
        : { image, frame: center },
    );
    edit(true);
  }
  function adjust(value: CategoryFrame) {
    if (!previous) remember(snapshot());
    patch(mobile ? { mobileImage: src, mobileFrame: value } : { frame: value });
  }
  const { stage, sliders } = usePhotoCrop(
    src,
    frame ?? center,
    adjust,
    editing,
    edit,
    aspect,
    "Banner artwork",
  );

  function change(patch: Partial<typeof model>) {
    set((prev) => ({ ...prev, ...patch }));
    mark(true);
    warn("");
  }
  function patch(fields: Partial<Banner>) {
    change({
      banners: banners.map((b, i) => (i === index ? { ...b, ...fields } : b)),
    });
  }
  function add() {
    switchDevice(false);
    const id = crypto.randomUUID();
    change({
      banners: [
        ...banners,
        {
          id,
          label: "",
          headline: "",
          copy: "",
          image: "",
          accent: "",
          link: "/shop",
        },
      ],
    });
    select(banners.length);
  }
  function move(from: number, to: number) {
    switchDevice(mobile);
    const next = [...banners];
    next.splice(to, 0, ...next.splice(from, 1));
    change({ banners: next });
    select(to);
  }
  function remove() {
    if (
      !confirm(
        "Remove this banner from the carousel? Publish to apply the change.",
      )
    )
      return;
    switchDevice(false);
    change({ banners: banners.filter((_, i) => i !== index) });
    select(Math.max(0, Math.min(index, banners.length - 2)));
  }
  async function upload(file?: File) {
    if (!file) return;
    if (file.size > 2097152) return warn("Choose an image up to 2 MB.");
    const fd = new FormData();
    fd.set("file", file);
    wait("Uploading image…");
    warn("");
    try {
      const result = await action("bannerImage", {}, fd);
      if (result.error) return warn(result.error);
      choosePhoto(result.image);
    } catch {
      warn("Upload failed. Please try again.");
    } finally {
      wait("");
    }
  }
  async function save(state: string) {
    warn("");
    try {
      const value = validateCarousel(model);
      if (
        (state === "Unpublish" || (!banners.length && state === "Publish")) &&
        !confirm("Hide the homepage carousel?")
      )
        return;
      wait("Saving…");
      const result = await action("cms", { ...value, key: "hero", state });
      if (result.error) return warn(result.error);
      set(value);
      mark(false);
      remember(null);
      edit(false);
      say(
        state === "Draft"
          ? "Banner draft saved"
          : state === "Publish"
            ? "Homepage banners published"
            : "Carousel hidden",
      );
      router.refresh();
    } catch (e) {
      warn(e instanceof Error ? e.message : "Could not save the banners.");
    } finally {
      wait("");
    }
  }
  return (
    <fieldset disabled={!!busy} className="bannerEditor">
      <div className="beToolbar">
        <label>
          <input
            type="checkbox"
            checked={autoplay}
            onChange={(e) => change({ autoplay: e.target.checked })}
          />{" "}
          Autoplay
        </label>
        <label>
          Seconds per slide
          <input
            type="number"
            min="2"
            max="120"
            step=".1"
            value={seconds || ""}
            onChange={(e) => change({ seconds: Number(e.target.value) })}
          />
        </label>
        <a href="/" target="_blank" rel="noopener noreferrer">
          View homepage <ArrowUpRight size={15} />
        </a>
      </div>
      <div className="beLayout">
        <div className="beList">
          <strong>Slide order · {banners.length}</strong>
          {banners.map((b, i) => (
            <div className="beRow" key={b.id} data-selected={i === index}>
              <button
                className="bePick"
                type="button"
                aria-pressed={i === index}
                onClick={() => {
                  switchDevice(mobile);
                  select(i);
                }}
              >
                {b.image && <img src={b.image} alt="" />}
                <span>
                  {i + 1}. {b.label || "New banner"}
                </span>
              </button>
              {[-1, 1].map((dir) => (
                <button
                  type="button"
                  key={dir}
                  aria-label={
                    "Move banner " + (i + 1) + (dir === 1 ? " down" : " up")
                  }
                  disabled={!banners[i + dir]}
                  onClick={() => move(i, i + dir)}
                >
                  {dir < 0 ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
                </button>
              ))}
            </div>
          ))}
          <button type="button" disabled={banners.length >= 20} onClick={add}>
            <Plus size={17} />
            Add banner
          </button>
        </div>
        {current ? (
          <div className="beFields" key={current.id}>
            <section className="beArtwork">
              <div
                className="beDevices"
                aria-label="Artwork layout"
                role="group"
              >
                <button
                  type="button"
                  aria-pressed={!mobile}
                  onClick={() => switchDevice(false)}
                >
                  <Monitor size={17} />
                  Desktop
                </button>
                <button
                  type="button"
                  aria-pressed={mobile}
                  onClick={() => switchDevice(true)}
                >
                  <Smartphone size={17} />
                  Mobile
                </button>
              </div>
              <small>
                {mobile
                  ? custom
                    ? "Independent mobile artwork"
                    : "Uses the desktop artwork until you choose a photo or adjust the crop."
                  : "Desktop artwork · Mobile follows by default"}
              </small>
              <div
                className="bePreview"
                data-mobile={mobile}
                data-fit={!editing && !frame}
              >
                <div>
                  <small>{current.label}</small>
                  <strong>{current.headline || "Your headline"}</strong>
                  <p>{current.copy}</p>
                </div>
                {stage}
              </div>
              <div className="bePhotoActions">
                {canBrowse && (
                  <button type="button" onClick={() => browse(true)}>
                    <Images size={16} />
                    Image gallery
                  </button>
                )}
                <label className="beUpload">
                  <Upload size={16} />
                  Upload image
                  <input
                    aria-label={mobile ? "Mobile banner image" : "Banner image"}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/avif"
                    onChange={(e) => {
                      void upload(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                {src && (
                  <button
                    type="button"
                    aria-expanded={editing}
                    onClick={() => edit(!editing)}
                  >
                    <Crop size={16} />
                    Crop & reposition
                  </button>
                )}
              </div>
              <small>PNG, JPG, WebP or AVIF · 2 MB max</small>
              {sliders}
              <div className="bePhotoActions">
                {previous && (
                  <button
                    type="button"
                    onClick={() => {
                      patch(previous);
                      remember(null);
                      edit(false);
                    }}
                  >
                    Undo
                  </button>
                )}
                {custom && (
                  <button
                    type="button"
                    onClick={() => {
                      remember(snapshot());
                      patch({ mobileImage: undefined, mobileFrame: undefined });
                      edit(false);
                    }}
                  >
                    Use desktop image
                  </button>
                )}
                {frame && (
                  <button
                    type="button"
                    onClick={() => {
                      remember(snapshot());
                      patch(
                        mobile
                          ? { mobileFrame: undefined }
                          : { frame: undefined },
                      );
                      edit(false);
                    }}
                  >
                    Fit whole image
                  </button>
                )}
              </div>
              {gallery && (
                <Picker
                  single
                  photos={[]}
                  onChange={(rows) => choosePhoto(rows[0].src)}
                  close={() => browse(false)}
                />
              )}
            </section>
            <div className="beActions">
              <button type="button" className="beRemove" onClick={remove}>
                <Trash2 size={16} />
                Remove banner
              </button>
            </div>
            <label>
              Category label
              <input
                value={current.label}
                maxLength={60}
                onChange={(e) => patch({ label: e.target.value })}
              />
            </label>
            <label>
              Headline
              <textarea
                rows={2}
                value={current.headline}
                maxLength={150}
                onChange={(e) => patch({ headline: e.target.value })}
              />
            </label>
            <label>
              Orange ending (optional)
              <input
                placeholder="Last word or phrase"
                value={current.accent}
                onChange={(e) => patch({ accent: e.target.value })}
              />
            </label>
            <label>
              Description
              <textarea
                rows={2}
                value={current.copy}
                maxLength={500}
                onChange={(e) => patch({ copy: e.target.value })}
              />
            </label>
            <label>
              Shop Now link
              <input
                placeholder="/shop"
                value={current.link}
                maxLength={500}
                onChange={(e) => patch({ link: e.target.value })}
              />
            </label>
          </div>
        ) : (
          <p>No slides. Add a banner or publish to hide the carousel.</p>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="beActions">
        <span role="status">{busy || (dirty ? "Unsaved changes" : "")}</span>
        <button type="button" onClick={() => save("Unpublish")}>
          Unpublish
        </button>
        <button type="button" onClick={() => save("Draft")}>
          Save draft
        </button>
        <button
          type="button"
          className="bePrimary"
          onClick={() => save("Publish")}
        >
          Publish banners
        </button>
      </div>
    </fieldset>
  );
}
