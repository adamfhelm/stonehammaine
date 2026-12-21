// The pins for one or more map categories (content/categories.json ids), shared by the Explore
// map and the focused topic maps.
//
// Pins come from content/map-places.json; event pins (with eventId) take their date from
// content/events.json and disappear once the event is over. Photo stories
// (content/photo-stories.json) become pins too: a spot shows under a category when any of its
// photos is tagged with it, and its card swipes through just those photos.
import places from "~/content/map-places.json";
import stories from "~/content/photo-stories.json";
import { events } from "~/utils/content";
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
    .map(({ s, photos }) => ({
      id: `story:${s.id}`,
      // The first of the asked-for categories its photos carry: sets the pin's icon.
      category: ids.find((c) => photos.some((ph) => ph.categories.includes(c))),
      name: s.title,
      description: s.story || "Story coming soon.",
      coordinates: s.coordinates,
      photos,
    }));
  return [...storyPins, ...allPlaces().filter((p) => ids.includes(p.category))];
}
