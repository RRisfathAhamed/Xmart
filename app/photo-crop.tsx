"use client";
import { useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { center, frameStyle, type CategoryFrame } from "./category-frame";
export function usePhotoCrop(
  src: string,
  frame: CategoryFrame,
  setFrame: (f: CategoryFrame) => void,
  editing: boolean,
  edit: (v: boolean) => void,
  aspect = 1.18,
  alt = "Category photo preview",
) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const drag = useRef<{
    x: number;
    y: number;
    id: number;
    start: CategoryFrame;
  } | null>(null);
  const clamp = (n: number) =>
    Math.min(100, Math.max(0, Math.round(n * 100) / 100));
  const ratio = size.h ? size.w / size.h : aspect;
  const extentX = Math.max(1, ratio / aspect) * frame.zoom - 1;
  const extentY = Math.max(1, aspect / ratio) * frame.zoom - 1;
  const stage = src ? (
    <div
      className={"categoryFrame cropStage" + (editing ? " cropping" : "")}
      style={{ aspectRatio: aspect }}
      onPointerDown={(e) => {
        if (!editing || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          start: frame,
        };
      }}
      onLostPointerCapture={() => {
        drag.current = null;
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId || !editing) return;
        const rect = e.currentTarget.getBoundingClientRect();
        setFrame({
          ...d.start,
          x:
            extentX > 0.001
              ? clamp(
                  d.start.x -
                    ((e.clientX - d.x) * 100) / (rect.width * extentX),
                )
              : d.start.x,
          y:
            extentY > 0.001
              ? clamp(
                  d.start.y -
                    ((e.clientY - d.y) * 100) / (rect.height * extentY),
                )
              : d.start.y,
        });
      }}
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        style={frameStyle(frame)}
        onLoad={(e) =>
          setSize({
            w: e.currentTarget.naturalWidth,
            h: e.currentTarget.naturalHeight,
          })
        }
      />
    </div>
  ) : null;
  const sliders = editing && (
    <div className="cropSliders">
      <small>
        Drag the photo to position it. Zoom in for more room to move.
      </small>
      {(["zoom", "x", "y"] as const).map((key) => (
        <label key={key}>
          {key === "zoom" ? "Zoom" : key === "x" ? "Horizontal" : "Vertical"}
          <input
            type="range"
            min={key === "zoom" ? 1 : 0}
            max={key === "zoom" ? 4 : 100}
            step={key === "zoom" ? 0.01 : 1}
            disabled={
              key === "x"
                ? extentX < 0.001
                : key === "y"
                  ? extentY < 0.001
                  : false
            }
            value={frame[key]}
            onChange={(e) =>
              setFrame({ ...frame, [key]: Number(e.target.value) })
            }
          />
          <output>
            {Math.round(frame[key] * (key === "zoom" ? 100 : 1))}%
          </output>
        </label>
      ))}
      <div className="workBar">
        <button type="button" onClick={() => setFrame(center)}>
          <RotateCcw />
          Reset crop
        </button>
        <button type="button" onClick={() => edit(false)}>
          Done
        </button>
      </div>
    </div>
  );
  return { stage, sliders };
}
