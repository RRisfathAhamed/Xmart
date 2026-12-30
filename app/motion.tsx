"use client";
import { productPhoto } from "./photography";
import { useEffect, useState } from "react";
import { Moon, Sun, Check, Truck, PackageCheck } from "lucide-react";
const easing = "cubic-bezier(.22,.68,.25,1)";
export function fly(items: Record<string, number>, products: any[]) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cart = document.querySelector<HTMLElement>("header [aria-label=Cart]");
  if (!cart) return;
  const dest = cart.getBoundingClientRect();
  const origin = document.activeElement as HTMLElement | null;
  const box = origin
    ?.closest("article,.bundle,.suggestions .between,.product")
    ?.querySelector("img")
    ?.getBoundingClientRect();
  const source =
    box && box.bottom > 0 && box.top < innerHeight
      ? box
      : origin?.getBoundingClientRect();
  let x = source ? source.x + source.width / 2 : innerWidth / 2,
    y = source ? source.y + source.height / 2 : innerHeight / 2;
  if (!y || y > innerHeight || y < 0) {
    x = innerWidth / 2;
    y = innerHeight * 0.65;
  }
  const ids = Object.keys(items)
    .filter((id) => items[id] > 0)
    .slice(0, 5);
  ids.forEach((id, i) => {
    const p = products.find((p) => p.id === id);
    if (!p) return;
    const img = new Image();
    img.className = "flight";
    img.alt = "";
    img.src = productPhoto(p);
    document.body.appendChild(img);
    const end = dest.x + dest.width / 2;
    const animation = img.animate(
      [
        { transform: "translate(" + x + "px," + y + "px) scale(.82)" },
        {
          offset: 0.48,
          transform:
            "translate(" +
            (x + (end - x) * 0.42) +
            "px," +
            Math.max(36, y * 0.32) +
            "px) scale(1)",
        },
        {
          transform:
            "translate(" +
            end +
            "px," +
            (dest.y + dest.height / 2) +
            "px) scale(.14)",
          opacity: 0.3,
        },
      ],
      { duration: 550, delay: i * 62, fill: "both", easing },
    );
    animation.onfinish = () => {
      img.remove();
      if (i === ids.length - 1)
        cart.animate(
          [
            { transform: "scale(1)" },
            { transform: "scale(1.16)" },
            { transform: "scale(1)" },
          ],
          { duration: 250, easing },
        );
    };
  });
}
export function Theme() {
  const [dark, set] = useState(false);
  useEffect(() => {
    const sync = () => set(document.documentElement.dataset.theme === "dark");
    const observer = new MutationObserver(sync);
    sync();
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);
  return (
    <button
      type="button"
      className="themeSwitch"
      aria-label={dark ? "Use light theme" : "Use dark theme"}
      title={dark ? "Light theme" : "Dark theme"}
      onClick={(event) => {
        const root = document.documentElement;
        const theme = root.dataset.theme === "dark" ? "light" : "dark";
        const apply = () => {
          root.dataset.theme = theme;
          set(theme === "dark");
          try {
            localStorage.setItem("theme", theme);
          } catch {}
        };
        if (
          matchMedia("(prefers-reduced-motion: reduce)").matches ||
          location.pathname.startsWith("/pos")
        )
          return apply();
        if (!document.startViewTransition) {
          root.classList.add("themeFade");
          apply();
          setTimeout(() => root.classList.remove("themeFade"), 400);
          return;
        }
        const rect = event.currentTarget.getBoundingClientRect(),
          x = rect.left + rect.width / 2,
          y = rect.top + rect.height / 2;
        const radius = Math.hypot(
          Math.max(x, innerWidth - x),
          Math.max(y, innerHeight - y),
        );
        const at = " at " + x + "px " + y + "px)";
        root.classList.add("themeReveal");
        const transition = document.startViewTransition(apply);
        transition.ready
          .then(() =>
            root.animate(
              {
                clipPath: [
                  "circle(0px" + at,
                  "circle(" + Math.ceil(radius) + "px" + at,
                ],
                opacity: [0.38, 1],
              },
              {
                duration: 640,
                easing: "cubic-bezier(.22,.72,.22,1)",
                pseudoElement: "::view-transition-new(root)",
              },
            ),
          )
          .catch(() => {});
        transition.finished.finally(() => root.classList.remove("themeReveal"));
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
export function Parcel({
  order,
  preview = false,
}: {
  order: any;
  preview?: boolean;
}) {
  const info = order.info,
    ship = info.delivery === "Courier",
    sent = order.status === "Handed to courier",
    done = order.status === "Delivered";
  const stages = [
    "Placed",
    "Confirmed",
    "Picking",
    "Packed",
    ...(info.delivery === "Pickup" ? [] : ["Handed to courier"]),
    "Delivered",
  ];
  const current = Math.max(0, stages.indexOf(order.status));
  if (order.status === "Cancelled") return null;
  const packing = preview || order.status === "Packed";
  const lines = order.lines as any[];
  return (
    <section className="fulfilment noPrint">
      {(packing || sent || done) && (
        <div
          className={
            "parcelStage " +
            (packing ? "packScene" : sent ? "sendScene" : "doneScene")
          }
          aria-hidden
        >
          {sent && (
            <div className="routeTrace">
              <i />
            </div>
          )}
          <div className="packageShadow" />
          <div className="package3d">
            <div className="face base" />
            <div className="face back" />
            <div className="face leftSide">
              <i />
            </div>
            {packing &&
              lines.map((l, i) => (
                <div
                  key={l.id}
                  className="packItem"
                  style={{
                    animationDelay:
                      Math.min(
                        1.25,
                        (i * 1.25) / Math.max(1, lines.length - 1),
                      ) + "s",
                    left: 25 + (i % 3) * 7 + "px",
                  }}
                >
                  <img alt="" src={l.image || "/logo.webp"} />
                </div>
              ))}
            <div className="face rightSide" />
            <div className="face front">
              <img alt="" src="/logo.webp" />
            </div>
            <div className="face lid">
              <i />
            </div>
          </div>
          {sent && (
            <div className="courierVan">
              <Truck strokeWidth={1.3} />
            </div>
          )}
          {done && !preview && <PackageCheck className="deliveredIcon" />}
        </div>
      )}
      {preview ? (
        <small>
          Packaging preview · Follow the actual progress in My Orders.
        </small>
      ) : (
        <>
          {ship && (
            <div className="between">
              <strong>{info.courier}</strong>
              <span>
                {info.tracking
                  ? "Tracking · " + info.tracking
                  : "Tracking pending"}
              </span>
            </div>
          )}
          <ol className="deliveryLine">
            {stages.map((s, i) => (
              <li
                key={s}
                style={{ animationDelay: i * 75 + "ms" }}
                aria-current={i === current ? "step" : undefined}
                data-reached={i <= current}
              >
                <span>{i < current ? <Check size={13} /> : i + 1}</span>
                {i === 0 && order.status === "Payment pending"
                  ? order.status
                  : s}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

// Ease discrete mouse-wheel steps. Leave continuous trackpad motion, internal
// scrollers, touch, zoom and keyboard navigation to the browser.
export function useWheelMotion(path: string) {
  useEffect(() => {
    if (
      /^\/(admin|pos|invoice|checkout)/.test(path) ||
      !matchMedia("(pointer:fine)").matches
    )
      return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let target = 0,
      frame = 0,
      last = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const step = (now: number) => {
      target = Math.min(
        target,
        Math.max(0, document.documentElement.scrollHeight - innerHeight),
      );
      const delta = target - scrollY;
      const k = 1 - Math.exp(-Math.max(8, Math.min(45, now - last)) / 62);
      last = now;
      const done = Math.abs(delta) < 2;
      window.scrollTo({
        top: done
          ? target
          : scrollY + Math.sign(delta) * Math.max(1, Math.abs(delta) * k),
        behavior: "instant",
      });
      frame = done ? 0 : requestAnimationFrame(step);
    };
    const wheel = (e: WheelEvent) => {
      if (
        e.defaultPrevented ||
        !e.cancelable ||
        e.ctrlKey ||
        e.shiftKey ||
        e.metaKey ||
        reduced.matches ||
        e.deltaX ||
        e.deltaMode === 2 ||
        (!e.deltaMode &&
          (Math.abs(e.deltaY) < 90 || !Number.isInteger(e.deltaY)))
      )
        return stop();
      let el = e.target as HTMLElement | null;
      while (el && el !== document.body && el !== document.documentElement) {
        if (
          el.matches("dialog,input,textarea,select,[contenteditable]") ||
          (el.scrollHeight > el.clientHeight &&
            /(auto|scroll)/.test(getComputedStyle(el).overflowY))
        )
          return stop();
        el = el.parentElement;
      }
      if (
        document.querySelector("dialog[open],.filterOpen") ||
        getComputedStyle(document.body).overflowY === "hidden"
      )
        return stop();
      const max = document.documentElement.scrollHeight - innerHeight;
      if (max <= 0) return;
      e.preventDefault();
      if (!frame || Math.sign(target - scrollY) !== Math.sign(e.deltaY))
        target = scrollY;
      target = Math.max(
        0,
        Math.min(max, target + e.deltaY * (e.deltaMode ? 32 : 1.16)),
      );
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(step);
      }
    };
    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", stop);
    window.addEventListener("pointerdown", stop);
    return () => {
      stop();
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", stop);
      window.removeEventListener("pointerdown", stop);
    };
  }, [path]);
}
