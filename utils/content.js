import site from "~/content/site.json";
import navigation from "~/content/navigation.json";
import pages from "~/content/pages.json";
import businesses from "~/content/businesses.json";
import landmarks from "~/content/landmarks.json";
import events from "~/content/events.json";

export { site, navigation, pages, businesses, landmarks, events };

const sources = { businesses, landmarks };

// Images and videos stored in the Linode Object Storage bucket are written in
// content files as "media/<path>", matching the local media/ folder that
// `npm run media:upload` sends to the bucket. Anything else (an absolute URL,
// or a /path served from static/) is returned unchanged.
// NUXT_ENV_MEDIA_BASE_URL overrides the bucket address, e.g. for a CDN.
const MEDIA_BASE = (process.env.NUXT_ENV_MEDIA_BASE_URL || site.mediaBaseUrl || "").replace(/\/+$/, "");

export function mediaUrl(path) {
  if (!path || !path.startsWith("media/")) return path;
  return `${MEDIA_BASE}/${path.slice("media/".length).split("/").map(encodeURIComponent).join("/")}`;
}

/** Build an <img srcset> string from [{ src, width }], resolving media/ paths. */
export function mediaSrcset(sources) {
  if (!Array.isArray(sources) || !sources.length) return undefined;
  return sources.map((s) => `${mediaUrl(s.src)} ${s.width}w`).join(", ");
}

// Absolute URL for <meta> tags and structured data.
export function absoluteUrl(path) {
  const url = mediaUrl(path);
  return /^https?:\/\//.test(url) ? url : site.url + url;
}

export const CATEGORY_LABELS = {
  shop: "Shop",
  dining: "Dining",
  lodging: "Lodging",
  outfitter: "Outfitter",
  summit: "Summit",
  trail: "Trail",
  lake: "Lake",
  scenic: "Scenic spot",
};

export function normalizePath(path) {
  const p = (path || "/").split(/[?#]/)[0].replace(/\/+$/, "");
  return p || "/";
}

export function getPage(path) {
  return pages[normalizePath(path)] || null;
}

// Businesses that get a page of their own, under their category's listing page:
// /eat-stay/lodging/meadowbrook. Other categories are listed on their pages only.
const DETAIL_BASES = { lodging: "/eat-stay/lodging" };

/** The business's own page, or null if its category doesn't have them. Samples never do. */
export function businessPath(item) {
  const base = item && !item.placeholder && DETAIL_BASES[item.category];
  return base ? `${base}/${item.slug || item.id}` : null;
}

/** The business whose own page is at this path, or null. */
export function getBusiness(path) {
  const p = normalizePath(path);
  return businesses.find((b) => businessPath(b) === p) || null;
}

export function listingsFor({ source, categories, exclude, only }) {
  let list = sources[source] || [];
  // only: a hand-picked list of ids, shown in that order (e.g. Places to See's mix of places).
  if (only && only.length) return only.map((id) => list.find((i) => i.id === id)).filter(Boolean);
  // exclude: ids that belong on another page (e.g. summits listed under Things to Do, not Places to See).
  if (exclude && exclude.length) list = list.filter((i) => !exclude.includes(i.id));
  return categories && categories.length ? list.filter((i) => categories.includes(i.category)) : list;
}

/** mailto: link to the site owner, with an optional subject. */
export function contactHref(subject) {
  const query = typeof subject === "string" ? `?subject=${encodeURIComponent(subject)}` : "";
  return `mailto:${site.footer.contactEmail}${query}`;
}

export function mapUrl({ lat, lng }) {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=14/${lat}/${lng}`;
}

export function localBusinessJsonLd(item, siteUrl) {
  return {
    "@context": "https://schema.org",
    "@type": item.category === "lodging" ? "LodgingBusiness" : item.category === "dining" ? "Restaurant" : "LocalBusiness",
    name: item.name,
    description: item.description,
    image: item.photos ? item.photos.map((p) => absoluteUrl(p.srcset[p.srcset.length - 1].src)) : absoluteUrl(item.photo),
    telephone: item.phone || undefined,
    url: businessPath(item) ? siteUrl + businessPath(item) : item.website || undefined,
    sameAs: businessPath(item) && item.website ? [item.website] : undefined,
    address: item.address,
    geo: item.coordinates
      ? { "@type": "GeoCoordinates", latitude: item.coordinates.lat, longitude: item.coordinates.lng }
      : undefined,
  };
}

// Build <head> tags shared by every visitor page.
export function seoHead({ title, description, path, image }) {
  const fullTitle = title ? `${title} | ${site.name}` : `${site.name} | Lakes, Mountains & Wilderness`;
  const desc = description || site.description;
  const url = site.url + normalizePath(path);
  const img = absoluteUrl(image || site.ogImage);
  return {
    title: fullTitle,
    meta: [
      { hid: "description", name: "description", content: desc },
      { hid: "og:type", property: "og:type", content: "website" },
      { hid: "og:site_name", property: "og:site_name", content: site.name },
      { hid: "og:title", property: "og:title", content: fullTitle },
      { hid: "og:description", property: "og:description", content: desc },
      { hid: "og:url", property: "og:url", content: url },
      { hid: "og:image", property: "og:image", content: img },
      { hid: "twitter:card", name: "twitter:card", content: "summary_large_image" },
    ],
    link: [{ hid: "canonical", rel: "canonical", href: url }],
  };
}

// The month (1-12) in Maine right now, whatever time zone the server or visitor is in.
export function maineMonth(date = new Date()) {
  const m = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "numeric" }).format(date);
  return Number(m);
}

// The home slideshow for this time of year: site.json hero.carousels, each with the months it runs.
export function heroCarousel(hero, date = new Date()) {
  const carousels = hero.carousels || [];
  const month = maineMonth(date);
  return carousels.find((c) => c.months.includes(month)) || carousels[0] || { id: "default", slides: hero.slides || [] };
}
