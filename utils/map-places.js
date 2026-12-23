// The pins for one or more map categories (content/categories.json ids), shared by the Explore
// map and the focused topic maps.
//
// Pins come from content/map-places.json; event pins (with eventId) take their date from
// content/events.json and disappear once the event is over. Photo stories
// (content/photo-stories.json) become pins too: a spot shows under a category when any of its
// photos is tagged with it, and its card swipes through just those photos.
import places from "~/content/map-places.json";
import stories from "~/content/photo-stories.json";
import landmarks from "~/content/landmarks.json";
import categories from "~/content/categories.json";
import { events, CATEGORY_LABELS, businessPath } from "~/utils/content";
import { upcomingEvents } from "~/utils/events";

export function allPlaces() {
  const upcoming = new Map(upcomingEvents(events).map((e) => [e.id, e]));
  return places
    .map((p) => (p.eventId ? { ...p, event: upcoming.get(p.eventId) } : p))
    .filter((p) => !p.eventId || p.event);
}

export function placesFor(categoryIds) {
  const ids = (categoryIds || []).filter(Boolean);
  if (!ids.length) return [];
  const storyPins = stories
    .map((s) => ({ s, photos: s.photos.filter((ph) => ph.categories.some((c) => ids.includes(c))) }))
    .filter(({ photos }) => photos.length)
    // cover (photo-stories.json): the story's best photo leads its pin under every category, so it's
    // also the thumbnail when pointing at the pin.
    .map(({ s, photos }) => {
      const cover = s.cover && s.photos.find((ph) => ph.name === s.cover);
      return { s, photos: cover ? [cover, ...photos.filter((ph) => ph !== cover)] : photos };
    })
    .map(({ s, photos }) => ({
      id: `story:${s.id}`,
      // The first of the asked-for categories its photos carry: sets the pin's icon.
      category: ids.find((c) => photos.some((ph) => ph.categories.includes(c))),
      name: s.title,
      description: s.story || "Story coming soon.",
      coordinates: s.coordinates,
      photos,
      // A story for a landmark shares its links and where directions lead.
      ...landmarkLinks(s.id),
    }));
  return [...storyPins, ...allPlaces().filter((p) => ids.includes(p.category))];
}

function landmarkLinks(id) {
  const l = landmarks.find((x) => x.id === id);
  if (!l) return {};
  const out = {};
  for (const k of ["website", "websiteLabel", "directionsTo"]) if (l[k]) out[k] = l[k];
  return out;
}

// Topic pages (PlacesExplorer): each listed place as one item for both the list and the map, so a
// card and its pin are always the same thing.
//  - A landmark (content/landmarks.json) gets the photos of its photo story (same id) for its map card.
//  - A business (content/businesses.json) gets the photos and pin of its map place (same id).
//  - Pages without listings (Things to Do, Winter) use their map pins as the list.
const LANDMARK_PIN = { summit: "hiking", trail: "hiking", lake: "lakes", scenic: "scenic" };
const BUSINESS_PIN = { lodging: "lodging", dining: "dining", shop: "shops", outfitter: "lakes" };

// A photo from any photo story, by its name (content/photo-stories.json).
function storyPhoto(name) {
  for (const s of stories) {
    const p = s.photos.find((ph) => ph.name === name);
    if (p) return p;
  }
  return null;
}

export function listingPlace(item, source) {
  if (source === "landmarks") {
    const story = stories.find((s) => s.id === item.id);
    // gallery (landmarks.json): a hand-picked set of photo-story photos, by name, in order. Without
    // one, the place's own photo story; failing that, its single photo.
    let photos = item.photo ? [{ src: item.photo, alt: item.photoAlt || item.name }] : [];
    if (item.gallery) photos = item.gallery.map((name) => storyPhoto(name)).filter(Boolean);
    else if (story) photos = story.photos;
    return {
      ...item,
      kindLabel: CATEGORY_LABELS[item.category] || "Place",
      category: LANDMARK_PIN[item.category] || "scenic", // the pin's icon
      photos,
    };
  }
  const pin = places.find((p) => p.id === item.id);
  const detailPath = businessPath(item);
  return {
    ...item,
    kindLabel: CATEGORY_LABELS[item.category] || "Place",
    category: (pin && pin.category) || BUSINESS_PIN[item.category] || "shops",
    coordinates: item.coordinates || (pin && pin.coordinates),
    photos: pin && pin.photos && pin.photos.length ? pin.photos : item.photo ? [{ src: item.photo, alt: item.photoAlt || item.name }] : [],
    detailPath,
    href: detailPath || (pin && pin.href),
  };
}

export function mapPlace(place) {
  const first = (place.photos || [])[0];
  const cat = categories.find((c) => c.id === place.category);
  return {
    ...place,
    kindLabel: place.kindLabel || (cat ? cat.label : "Place"),
    photo: place.photo || (first && first.src),
    photoAlt: place.photoAlt || (first && first.alt),
    photoPosition: place.photoPosition || (first && first.position),
    detailPath: place.href && place.href.startsWith("/") ? place.href : null,
  };
}
