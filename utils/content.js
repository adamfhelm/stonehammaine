import site from "~/content/site.json";
import navigation from "~/content/navigation.json";
import pages from "~/content/pages.json";
import businesses from "~/content/businesses.json";
import landmarks from "~/content/landmarks.json";
import events from "~/content/events.json";

export { site, navigation, pages, businesses, landmarks, events };

const sources = { businesses, landmarks };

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

export function listingsFor({ source, categories }) {
  const list = sources[source] || [];
  return categories && categories.length ? list.filter((i) => categories.includes(i.category)) : list;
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
    image: siteUrl + item.photo,
    telephone: item.phone || undefined,
    url: item.website || undefined,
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
  const img = site.url + (image || site.ogImage);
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
