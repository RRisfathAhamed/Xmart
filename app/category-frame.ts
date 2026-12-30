export type CategoryFrame = { zoom: number; x: number; y: number };
export const center: CategoryFrame = { zoom: 1, x: 50, y: 50 };
export function frameStyle(frame?: CategoryFrame) {
  if (!frame) return undefined;
  const position = frame.x + "% " + frame.y + "%";
  return {
    objectPosition: position,
    transformOrigin: position,
    transform: "scale(" + frame.zoom + ")",
  };
}
export function readFrame(d: Record<string, unknown>): CategoryFrame {
  const zoom = Number(d.cropZoom),
    x = Number(d.cropX),
    y = Number(d.cropY);
  if (!(zoom >= 1 && zoom <= 4 && x >= 0 && x <= 100 && y >= 0 && y <= 100))
    throw Error("Invalid photo crop.");
  return { zoom, x, y };
}
