import { readFrame, type CategoryFrame } from "./category-frame";
export const artworkAspect = { desktop: 1.6, mobile: 1.32 };
export type Banner = {
  id: string;
  label: string;
  headline: string;
  accent: string;
  copy: string;
  link: string;
  image: string;
  frame?: CategoryFrame;
  mobileImage?: string;
  mobileFrame?: CategoryFrame;
};
export type Carousel = {
  banners: Banner[];
  seconds: number;
  autoplay: boolean;
};

export function bannerSettings(data: any, config: any): Carousel {
  if (Array.isArray(data?.banners)) return data;
  const title = data?.title || config.title;
  const standard =
    !title ||
    [
      "The Latest Smartphones in Colombo",
      "The latest phones. Here in Colombo.",
    ].includes(title);
  return {
    seconds: 7.5,
    autoplay: true,
    banners: [
      {
        id: "phone",
        label: "Mobile phones & accessories",
        headline: standard ? "The latest phones.\nHere in Colombo." : title,
        accent: standard ? "Colombo." : "",
        copy:
          data?.copy ||
          "Genuine smartphones and accessories, delivered islandwide.",
        link: data?.link || "/shop",
        image: data?.image || "/hero.webp",
      },
      {
        id: "audio",
        label: "Personal audio",
        headline: "Sound on\nthe go.",
        accent: "go.",
        copy: "Find your everyday pair of headphones and earbuds.",
        link: "/shop?category=Headphones",
        image: "/campaign-sound-600.webp",
      },
      {
        id: "power",
        label: "Smart accessories",
        headline: "Power up\nyour devices.",
        accent: "devices.",
        copy: "Discover chargers, cables and essential everyday accessories.",
        link: "/shop?category=Chargers%20%26%20Cables",
        image: "/campaign-power-600.webp",
      },
      {
        id: "protection",
        label: "Phone protection",
        headline: "Protection\nmeets style.",
        accent: "style.",
        copy: "Premium cases and screen protection for your everyday devices.",
        link: "/shop?category=Phone%20Cases",
        image: "/campaign-protection-600.webp",
      },
    ],
  };
}
export function validateCarousel(input: Carousel): Carousel {
  if (!Array.isArray(input?.banners) || input.banners.length > 20)
    throw Error("Use up to 20 banners.");
  if (
    !Number.isFinite(input.seconds) ||
    input.seconds < 2 ||
    input.seconds > 120
  )
    throw Error("Choose an interval from 2 to 120 seconds.");
  const ids = new Set<string>();
  const banners = input.banners.map((b, i) => {
    const field = (v: string, max: number, field: string) => {
      if (typeof v !== "string" || !v.trim() || v.trim().length > max)
        throw Error("Banner " + (i + 1) + " needs a valid " + field + ".");
      return v.trim();
    };
    const id = field(b.id, 60, "identifier"),
      image = field(b.image, 300, "image"),
      link = field(b.link, 500, "shop link");
    if (!/^[a-z0-9-]+$/i.test(id) || ids.has(id))
      throw Error("Duplicate or invalid banner.");
    ids.add(id);
    if (!/^\/(?!\/)[\w/?=.&%#+-]*$/.test(link))
      throw Error(
        "Use a local shop link starting with / on banner " + (i + 1) + ".",
      );
    const mobileImage =
      b.mobileImage == null
        ? undefined
        : field(b.mobileImage, 300, "mobile image");
    for (const src of [image, mobileImage]) {
      if (
        src &&
        !/^\/(?:file\?id=public-[\da-f]{32}\.webp|(?:preview-assets\/|photography\/)?[\w-]+\.(?:webp|png|jpeg|jpg|avif))$/i.test(
          src,
        )
      )
        throw Error("Choose a store image on banner " + (i + 1) + ".");
    }
    function crop(f: CategoryFrame) {
      return readFrame({ cropZoom: f.zoom, cropX: f.x, cropY: f.y });
    }
    const headline = field(b.headline, 150, "headline");
    const accent =
      typeof b.accent === "string" && headline.endsWith(b.accent.trim())
        ? b.accent.trim()
        : "";
    return {
      id,
      image,
      ...(b.frame ? { frame: crop(b.frame) } : {}),
      ...(mobileImage
        ? {
            mobileImage,
            ...(b.mobileFrame ? { mobileFrame: crop(b.mobileFrame) } : {}),
          }
        : {}),
      link,
      headline,
      accent,
      label: field(b.label, 60, "category label"),
      copy: field(b.copy, 500, "description"),
    };
  });
  return { seconds: input.seconds, autoplay: !!input.autoplay, banners };
}
