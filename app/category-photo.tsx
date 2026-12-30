"use client";
import { useEffect, useRef, useState } from "react";
import { usePhotoCrop } from "./photo-crop";
import { Images, Upload, Crop } from "lucide-react";
import Picker from "./photo-picker";
import { center, type CategoryFrame } from "./category-frame";

type Props = {
  current?: string;
  fallback: string;
  initial?: CategoryFrame;
  canBrowse: boolean;
};
export function CategoryPhotoField({
  current,
  fallback,
  initial,
  canBrowse,
}: Props) {
  const field = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState("");
  const [gallery, showGallery] = useState(false);
  const [reset, setReset] = useState(false);
  const [error, setError] = useState("");
  const [frame, setFrame] = useState(initial ?? center);
  const [editing, edit] = useState(false);
  useEffect(
    () => () => {
      if (preview.startsWith("blob:")) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const src = preview || (reset ? fallback : current || fallback);
  const changed = !!preview || reset || frame !== (initial ?? center);
  function choose(next: string, restore = false) {
    if (field.current && !next.startsWith("blob:")) field.current.value = "";
    setPreview(next);
    setError("");
    setReset(restore);
    setFrame(next || restore ? center : (initial ?? center));
    edit(!!next);
  }
  const { stage, sliders } = usePhotoCrop(src, frame, setFrame, editing, edit);
  return (
    <>
      <section className="wide categoryPhotoField">
        {stage}
        <div className="cropSettings">
          <b>Shop by Category photo</b>
          <small>
            JPG, PNG, WebP or AVIF up to 2 MB. Recommended size 1180 × 1000 px.
          </small>
          <input type="hidden" name="resetImage" value={reset ? "yes" : "no"} />
          <input
            type="hidden"
            name="galleryImage"
            value={preview.startsWith("/") ? preview : ""}
          />
          <input type="hidden" name="cropZoom" value={frame.zoom} />
          <input type="hidden" name="cropX" value={frame.x} />
          <input type="hidden" name="cropY" value={frame.y} />
          <input
            hidden
            type="file"
            ref={field}
            name="file"
            aria-label="Category image"
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              if (!file) {
                choose("");
                return;
              }
              if (
                !file.size ||
                file.size > 2097152 ||
                ![
                  "image/jpeg",
                  "image/png",
                  "image/webp",
                  "image/avif",
                ].includes(file.type)
              ) {
                choose("");
                setError("Choose a JPG, PNG, WebP or AVIF file up to 2 MB.");
                return;
              }
              choose(URL.createObjectURL(file));
            }}
          />
          <div className="workBar">
            {canBrowse && (
              <button type="button" onClick={() => showGallery(true)}>
                <Images />
                Image gallery
              </button>
            )}
            <button type="button" onClick={() => field.current?.click()}>
              <Upload />
              Upload photo
            </button>
            {src !== "/missing.svg" && (
              <button
                type="button"
                aria-expanded={editing}
                onClick={() => edit(!editing)}
              >
                <Crop />
                Crop & reposition
              </button>
            )}
          </div>
          {sliders}
          <div className="workBar">
            {changed ? (
              <button type="button" onClick={() => choose("")}>
                Undo
              </button>
            ) : (
              current && (
                <button type="button" onClick={() => choose("", true)}>
                  Restore default
                </button>
              )
            )}
          </div>
          {error && <small role="alert">{error}</small>}
          {changed && (
            <small role="status">
              Preview only. Save the category to publish.
            </small>
          )}
        </div>
      </section>
      {gallery && (
        <Picker
          single
          photos={[]}
          onChange={(rows) => choose(rows[0].src)}
          close={() => showGallery(false)}
        />
      )}
    </>
  );
}
