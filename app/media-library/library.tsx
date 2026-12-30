"use client";
import { useEffect, useRef, useState } from "react";
import {
  UploadCloud,
  Search,
  Grid2X2,
  List,
  Images,
  ImagePlus,
  ChevronLeft,
  ChevronRight,
  X,
  Download,
  ArrowUpRight,
  Plus,
  Check,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { action } from "../action";

type Item = {
  id: string;
  name: string | null;
  brand: string;
  category: string;
  slots: Record<string, string>;
  n: number;
};
type Data = {
  total: number;
  missing: number;
  multiple: number;
  unlinked: number;
  matches: number;
  items: Item[];
};
const tabs = [
  ["total", "All"],
  ["multiple", "Multiple photos"],
  ["missing", "Missing photos"],
  ["unlinked", "Unlinked"],
] as const;
const slots = ["001", "002", "003", "004", "005", "006"];
type Entry = { file: File; code: string; error?: string; saved?: boolean };
function problem(e: Entry, rows: Entry[]) {
  if (!/^[\w-]+_00[1-6]$/.test(e.code)) return "Use CODE_001 to CODE_006";
  if (rows.some((r) => r !== e && r.code === e.code))
    return "Duplicate image name";
  if (e.file.size > 2097152 || !e.file.size)
    return "Choose a nonempty file up to 2 MB";
  if (!/^image\/(jpeg|png|webp|avif|gif)$/i.test(e.file.type))
    return "Unsupported format";
  return e.error;
}
function Thumb({ file }: { file: File }) {
  const [src, set] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(file);
    set(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return src ? <img src={src} alt="" /> : null;
}
export default function MediaLibrary({ edit }: { edit: boolean }) {
  const [q, search] = useState(""),
    [filter, tab] = useState("total"),
    [sort, order] = useState("recent"),
    [page, jump] = useState(1),
    [list, view] = useState(false);
  const [data, show] = useState<Data>(),
    [error, fail] = useState(false),
    [loading, wait] = useState(true),
    [version, refresh] = useState(0);
  const [item, select] = useState<Item>(),
    [slot, choose] = useState("001"),
    [zoom, enlarge] = useState(false),
    [queue, set] = useState<Entry[]>([]),
    [busy, saving] = useState(false),
    [message, tell] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const c = new AbortController();
    wait(true);
    fail(false);
    const timer = setTimeout(
      async () => {
        try {
          const r = await fetch(
            "/media-library?" +
              new URLSearchParams({ q, filter, sort, page: String(page) }),
            { signal: c.signal },
          );
          if (!r.ok) throw Error();
          const result: Data = await r.json();
          if (!c.signal.aborted) {
            show(result);
            if (page > 1 && !result.items.length)
              jump(Math.max(1, Math.ceil(result.matches / 24)));
          }
        } catch {
          if (!c.signal.aborted) fail(true);
        } finally {
          if (!c.signal.aborted) wait(false);
        }
      },
      q ? 240 : 0,
    );
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [q, filter, sort, page, version]);
  function open(x?: Item) {
    select(x);
    choose(x ? Object.keys(x.slots).sort()[0] || "001" : "001");
    enlarge(false);
    set([]);
    tell("");
    dialog.current?.showModal();
  }
  function add(files: FileList | null) {
    if (!files?.length || busy) return;
    const rows = Array.from(files, (file) => ({
      file,
      code: item ? item.id + "_" + slot : file.name.replace(/\.[^.]+$/, ""),
    }));
    set(item ? rows.slice(0, 1) : [...queue, ...rows]);
  }
  async function upload() {
    saving(true);
    const rows = [...queue];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (row.saved) continue;
      const form = new FormData();
      form.append("file", row.file);
      try {
        const r = await action("gallery", { code: row.code }, form);
        rows[i] = { ...row, saved: !r.error, error: r.error };
      } catch {
        rows[i] = { ...row, error: "Upload failed. Check the connection." };
      }
      set([...rows]);
    }
    saving(false);
    refresh((v) => v + 1);
    if (rows.every((r) => r.saved)) {
      dialog.current?.close();
      tell(
        rows.length === 1
          ? rows[0].code + " saved"
          : rows.length + " photos saved",
      );
      set([]);
    }
  }
  const src = item?.slots[slot],
    pages = Math.ceil((data?.matches || 0) / 24),
    saved = queue.filter((e) => e.saved).length;
  return (
    <div className="lib">
      <div className="libHead">
        <label>
          <Search />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              search(e.target.value);
              jump(1);
            }}
            placeholder="Search products, codes or brands"
            aria-label="Search gallery"
          />
        </label>
        <select
          aria-label="Sort images"
          value={sort}
          onChange={(e) => {
            order(e.target.value);
            jump(1);
          }}
        >
          <option value="recent">Latest first</option>
          <option value="name">Product name</option>
          <option value="code">Product code</option>
        </select>
        <div className="libToggle">
          {[Grid2X2, List].map((Icon, i) => (
            <button
              key={i}
              aria-label={i ? "List view" : "Grid view"}
              aria-pressed={list === !!i}
              onClick={() => view(!!i)}
            >
              <Icon />
            </button>
          ))}
        </div>
        <button className="solid" onClick={() => open()}>
          <UploadCloud /> Upload images
        </button>
      </div>
      <div className="libTabs">
        {tabs.map(([k, label]) => (
          <button
            key={k}
            aria-pressed={filter === k}
            onClick={() => {
              tab(k);
              jump(1);
            }}
          >
            {label} <small>{data?.[k] ?? "…"}</small>
          </button>
        ))}
      </div>
      {message && (
        <div className="libNotice" role="status">
          <Check />
          {message}
          <button aria-label="Dismiss" onClick={() => tell("")}>
            <X />
          </button>
        </div>
      )}
      {error ? (
        <button onClick={() => refresh((v) => v + 1)}>
          Gallery unavailable. Retry
        </button>
      ) : !data ? (
        <p>Loading images…</p>
      ) : !data.matches ? (
        <div className="libEmpty">
          <Images />
          <h3>No matching images</h3>
          <button
            onClick={() => {
              search("");
              tab("total");
              jump(1);
            }}
          >
            Show all products
          </button>
        </div>
      ) : (
        <>
          <div
            className={"libGrid" + (list ? " libList" : "")}
            aria-busy={loading}
          >
            {data.items.map((x) => {
              const photo = x.slots[Object.keys(x.slots).sort()[0]];
              return (
                <button className="libCard" key={x.id} onClick={() => open(x)}>
                  <span className="libPhoto">
                    {photo ? (
                      <img loading="lazy" src={photo} alt="" />
                    ) : (
                      <ImagePlus />
                    )}
                  </span>
                  <span className="libText">
                    <strong>{x.name || x.id}</strong>
                    <small>
                      {x.name ? x.id + "  ·  " + x.brand : "Awaiting product"}
                    </small>
                  </span>
                  <span className="libCount">
                    <Images />
                    {x.n || "Add"}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="libPager">
            {(page - 1) * 24 + 1}–{Math.min(page * 24, data.matches)} of{" "}
            {data.matches}
            <button
              aria-label="Previous page"
              disabled={page <= 1}
              onClick={() => jump(page - 1)}
            >
              <ChevronLeft />
            </button>
            {page} / {pages}
            <button
              aria-label="Next page"
              disabled={page >= pages}
              onClick={() => jump(page + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        </>
      )}
      <dialog
        className="libModal"
        ref={dialog}
        aria-labelledby="libTitle"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => set([])}
      >
        <div className="libTitle">
          <h2 id="libTitle">{item?.name || item?.id || "Upload images"}</h2>
          <button
            disabled={busy}
            aria-label="Close gallery dialog"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        {item && (
          <>
            <div className="libMeta">
              <b>
                {item.id}_{slot}
              </b>
              {edit && item.name && (
                <a href={"/admin/product?id=" + encodeURIComponent(item.id)}>
                  Edit product <ArrowUpRight />
                </a>
              )}
            </div>
            {!queue.length && (
              <>
                <div className={"libPreview" + (zoom ? " enlarged" : "")}>
                  {src ? (
                    <>
                      <img src={src} alt={item.name || item.id} />
                      <button
                        aria-label="Toggle zoom"
                        onClick={() => enlarge(!zoom)}
                      >
                        {zoom ? <ZoomOut /> : <ZoomIn />}
                      </button>
                      <a
                        download={item.id + "_" + slot}
                        href={src}
                        aria-label="Download image"
                      >
                        <Download />
                      </a>
                    </>
                  ) : (
                    <span>
                      {slot === "001" ? "Main image" : "Additional photo"} ·
                      Empty
                    </span>
                  )}
                </div>
                <div className="libSlots">
                  {slots.map((k) => (
                    <button
                      key={k}
                      aria-label={"Image " + k}
                      aria-pressed={slot === k}
                      onClick={() => {
                        choose(k);
                        enlarge(false);
                      }}
                    >
                      {item.slots[k] ? (
                        <img src={item.slots[k]} alt="" />
                      ) : (
                        <Plus />
                      )}
                      <small>{k === "001" ? "Main" : k}</small>
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}
        {(!item || !queue.length) && (
          <label
            className="libDrop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              add(e.dataTransfer.files);
            }}
          >
            <UploadCloud />
            <b>
              {item
                ? src
                  ? "Choose replacement"
                  : "Add image"
                : "Drop photos here or browse files"}
            </b>
            <small>JPG, PNG, WebP, AVIF or GIF · 2 MB each</small>
            <input
              type="file"
              aria-label="Choose images"
              accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
              disabled={busy}
              multiple={!item}
              onChange={(e) => {
                add(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        )}
        {!item && (
          <p>
            Use the exact product code followed by _001 to _006. The first slot
            is the main photo. Unlinked photos appear automatically when the
            product is added.
          </p>
        )}
        {queue.map((row, i) => (
          <div key={i} className="libEntry">
            <Thumb file={row.file} />
            <div>
              <input
                aria-label={"Image name " + (i + 1)}
                value={row.code}
                readOnly={!!item || busy || row.saved}
                onChange={(e) =>
                  set(
                    queue.map((r) =>
                      r === row
                        ? {
                            ...r,
                            code: e.target.value.trim(),
                            error: undefined,
                          }
                        : r,
                    ),
                  )
                }
              />
              <small className={problem(row, queue) ? "libError" : ""}>
                {row.saved ? "Saved" : problem(row, queue) || row.file.name}
              </small>
            </div>
            {!row.saved && (
              <button
                disabled={busy}
                aria-label="Remove from queue"
                onClick={() => set(queue.filter((r) => r !== row))}
              >
                <X />
              </button>
            )}
          </div>
        ))}
        {!!queue.length && (
          <div className="libSave">
            {(!item || src) && (
              <p>
                Saving replaces any existing photo with the same image name.
              </p>
            )}
            {busy && <progress value={saved} max={queue.length} />}
            <button
              className="solid"
              disabled={
                busy ||
                queue.some(
                  (e) =>
                    !!problem(
                      { ...e, error: undefined },
                      queue.filter((r) => r !== e),
                    ),
                )
              }
              onClick={upload}
            >
              {busy
                ? "Saving " + saved + " / " + queue.length
                : src
                  ? "Replace image"
                  : "Save images (" + (queue.length - saved) + ")"}
            </button>
          </div>
        )}
      </dialog>
    </div>
  );
}
