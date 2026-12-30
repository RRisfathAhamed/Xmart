"use client";
import { useState, useRef, useEffect } from "react";
import { Search, ChevronLeft, ChevronRight, X, Check } from "lucide-react";
export type Photo = { src: string; file?: File };
export default function Picker({
  single = false,
  photos,
  onChange,
  close,
}: {
  single?: boolean;
  photos: Photo[];
  onChange: (rows: Photo[]) => void;
  close: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [q, search] = useState(""),
    [page, go] = useState(1),
    [data, load] = useState<any>(),
    [failed, fail] = useState(false),
    [picks, pick] = useState<string[]>([]);
  useEffect(() => {
    modal.current?.showModal();
  }, []);
  useEffect(() => {
    const abort = new AbortController();
    load(null);
    fail(false);
    const t = setTimeout(async () => {
      try {
        const r = await fetch(
          "/media-library?" +
            new URLSearchParams({ q, page: String(page), filter: "available" }),
          { signal: abort.signal },
        );
        if (!r.ok) throw Error();
        const result = await r.json();
        if (!abort.signal.aborted) load(result);
      } catch {
        if (!abort.signal.aborted) fail(true);
      }
    }, 200);
    return () => {
      clearTimeout(t);
      abort.abort();
    };
  }, [q, page]);
  return (
    <dialog
      ref={modal}
      className="photoPicker"
      onCancel={close}
      aria-label="Choose from gallery"
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement)
          e.preventDefault();
      }}
    >
      <header>
        <h2>Choose from gallery</h2>
        <button type="button" aria-label="Close gallery" onClick={close}>
          <X />
        </button>
      </header>
      <label>
        <Search />
        <input
          autoFocus
          type="search"
          placeholder="Search products, brands or codes"
          value={q}
          onChange={(e) => {
            search(e.target.value);
            go(1);
          }}
        />
      </label>
      <div className="pickerGrid">
        {!data ? (
          <p>
            {failed
              ? "Cannot load images. Close and try again."
              : "Loading gallery…"}
          </p>
        ) : !data.matches ? (
          <p>No images found.</p>
        ) : (
          data.items.flatMap((p: any) =>
            Object.keys(p.slots)
              .sort()
              .map((slot) => {
                const src = p.slots[slot],
                  included = photos.some((x) => x.src === src),
                  selected = picks.includes(src);
                return (
                  <button
                    type="button"
                    key={p.id + slot}
                    aria-pressed={selected || included}
                    disabled={
                      included ||
                      (!single &&
                        !selected &&
                        photos.length + picks.length >= 6)
                    }
                    onClick={() =>
                      pick(
                        selected
                          ? picks.filter((x) => x !== src)
                          : single
                            ? [src]
                            : [...picks, src],
                      )
                    }
                  >
                    <img loading="lazy" src={src} alt={p.name || p.id} />
                    <b>
                      {p.id}_{slot}
                    </b>
                    <small>{p.name || "Unlinked"}</small>
                    {(selected || included) && <Check />}
                  </button>
                );
              }),
          )
        )}
      </div>
      <footer>
        <button
          type="button"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => go(page - 1)}
        >
          <ChevronLeft />
        </button>
        {page} / {Math.ceil((data?.matches || 0) / 24) || 1}
        <button
          type="button"
          aria-label="Next page"
          disabled={!data || data.matches <= page * 24}
          onClick={() => go(page + 1)}
        >
          <ChevronRight />
        </button>
        <button
          className="solid"
          type="button"
          disabled={!picks.length}
          onClick={() => {
            onChange([...photos, ...picks.map((src) => ({ src }))]);
            close();
          }}
        >
          {single ? "Use photo" : "Add selected (" + picks.length + ")"}
        </button>
      </footer>
    </dialog>
  );
}
