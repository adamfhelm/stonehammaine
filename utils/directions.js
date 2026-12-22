// "Get directions" links for map pins: Apple Maps on iPhone, iPad and Mac, Google Maps everywhere
// else (both open the maps app on a phone when it's installed, or the web version otherwise).
//
// The destination is the place's name and street address when it has a real one (so the maps app
// finds the business itself), or else the pin's coordinates. A place can name its own destination in
// directionsTo, e.g. the road to a trailhead when the pin sits on a summit.

const STREET_ADDRESS = /^\d+\s+\S+.*,\s*ME\b/i; // "1082 Main St, Center Lovell, ME 04016"

export function prefersAppleMaps() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  // iPadOS reports itself as a Mac; both get Apple Maps.
  return /iPhone|iPad|iPod|Macintosh/.test(ua);
}

/**
 * place: { name, address?, directionsTo?, coordinates?: { lat, lng } } (town-guide items have only an address).
 * Returns null if there is nothing to route to.
 */
export function directionsUrl(place, apple = prefersAppleMaps()) {
  const c = place.coordinates;
  const hasStreet = place.address && STREET_ADDRESS.test(place.address);
  let destination;
  if (place.directionsTo) destination = place.directionsTo;
  else if (hasStreet) destination = `${place.name}, ${place.address}`;
  else if (c && c.lat != null && c.lng != null) destination = `${c.lat},${c.lng}`;
  else if (place.address) destination = `${place.name}, ${place.address}`;
  else return null;
  const d = encodeURIComponent(destination);
  return apple ? `https://maps.apple.com/?daddr=${d}&dirflg=d` : `https://www.google.com/maps/dir/?api=1&destination=${d}`;
}
