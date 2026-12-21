// Links from listings to their pin on the Explore map (/explore?category=...&place=...),
// so every place opens on the same map as the "Start exploring" button.
import places from "~/content/map-places.json";
import stories from "~/content/photo-stories.json";

// Landmark kinds to the map button that suits them best.
const PREFERRED = { lake: "lakes", trail: "hiking", summit: "hiking", scenic: "scenic" };

/** The Explore map link for a listing (business or landmark), or null if it has no pin. */
export function exploreHref(item) {
  if (!item || !item.id) return null;
  const pin = places.find((p) => p.id === item.id);
  if (pin) return link(pin.category, pin.id);
  const story = stories.find((s) => s.id === item.id);
  if (story) {
    const cats = [...new Set(story.photos.flatMap((p) => p.categories))];
    const want = PREFERRED[item.category];
    return link(cats.includes(want) ? want : cats[0], `story:${story.id}`);
  }
  return null;
}

function link(category, place) {
  return `/explore?category=${encodeURIComponent(category)}&place=${encodeURIComponent(place)}`;
}
