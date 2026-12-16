# Site content

All visitor-facing content for stonehammaine.com lives in this folder as JSON.
Edit a file, save, and the site picks it up (restart `npm run site` if it is running).

| File | What it controls |
| --- | --- |
| `site.json` | Site name, hero text and image, the video URL, the promo card and footer text |
| `navigation.json` | Header and footer menus |
| `categories.json` | The category buttons on the Explore Stoneham map |
| `features.json` | The four large photo cards |
| `events.json` | Events. Sorted by date; past events are hidden automatically |
| `businesses.json` | Business listings (categories: `shop`, `dining`, `lodging`, `outfitter`) |
| `landmarks.json` | Landmarks (categories: `summit`, `trail`, `lake`, `scenic`) |
| `pages.json` | Every section page: title, intro, sub-pages and which listings it shows |

## Placeholders

Every listing and event here is sample data with `"placeholder": true`. The site shows
these with a "Sample" label and leaves them out of search-engine structured data.
When you add a real one, set `"placeholder": false` (or remove the line).

Images in `static/images/placeholders/` are illustrations standing in for photos.

## Photos and videos (Linode Object Storage)

Real photos and videos are stored in the `stonehammaine-images` bucket
(https://stonehammaine-images.us-iad-18.linodeobjects.com), not in git.

1. Put the file in the `media/` folder, e.g. `media/photos/hero.webp`.
2. Run `npm run media:upload` (add `-- --dry-run` to preview). It uploads new and
   changed files and never deletes anything.
3. Reference it in a content file as `"media/photos/hero.webp"`. Any `image`, `photo`,
   `videoUrl` or `videoPoster` field accepts a `media/...` path, a `/static` path, or a full URL.

Files are viewable on the site because of a bucket policy that lets anyone read (but not
list or change) objects. The bucket is on an E3 endpoint, which has no per-file "public"
setting. Apply the policy once with `npm run media:public-policy`.

Write `imageAlt`/`photoAlt` text describing each photo. Strip location data from phone
photos and resize them before uploading (the original cover photo is kept, unuploaded, in
`media/.originals/`). The hero also takes `imageSrcset` (`[{ "src", "width" }]`) plus
`imageWidth`/`imageHeight`, so phones download the 1200px version instead of the 2400px one. The bucket address is
`mediaBaseUrl` in `site.json`; set `NUXT_ENV_MEDIA_BASE_URL` in `.env` to use a CDN instead.
The upload needs `LINODE_S3_ACCESS_KEY` and `LINODE_S3_SECRET_KEY` in `.env`
(see `.env.example`).

### Featured listings

A business with `"featured": true` and a `photos` list shows its full photo gallery on the page
named in `detailsHref`, and a normal card everywhere else (Meadowbrook is the example). The first
photo is the large one. `"contact": true` adds a "Contact" link that emails `footer.contactEmail`
in `site.json`. In `pages.json`, `"complete": true` hides the "This page is a placeholder" note.

### Explore map pins

`map-places.json` holds the pins on the Explore Stoneham map. Each pin has an `id`, a `category`
(one of the `id`s in `categories.json`: hiking, lakes, winter, dining, lodging, shops, events,
scenic), a `name`, `coordinates` (`lat`, `lng`), a `description`, a `photo` and `photoAlt`, an
optional `address`, and an `href` for the card's "More details" link. Event pins add `eventId`
(an `id` from `events.json`): the card shows that event's date, and the pin disappears once the
event has passed. Pins with `"placeholder": true` show a "Sample" tag. The map's starting
center and zoom are under `map` for `/explore` in `pages.json`.

### Photo stories on the map

`photo-stories.json` holds spots placed from photo locations. Each spot has an `id`, a `title`,
a `story` (shown on its card; empty shows "Story coming soon."), `coordinates`, and `photos`.
Each photo has a `name`, `src` (640 px), `large` (1600 px, opened when the photo is tapped), `alt`,
`taken` (year-month) and `categories`: the Explore buttons it appears under. A spot shows under a
button when any of its photos has that category, and its card swipes through just those photos.
Spots whose photos were taken close together share one card.

`hideSamples: true` on a page in `pages.json` hides the events and listings marked "Sample" there.

## Video

Set `videoUrl` in `site.json` to either a video in the bucket, such as
`"media/video/welcome.mp4"` (played in the site's own player; set `videoPoster` to a
still image), or an embed URL such as `https://www.youtube-nocookie.com/embed/VIDEO_ID`.
Until then the "Watch the Video" button opens a "coming soon" message.

More videos go in `moreVideos` in `site.json`, each with `url`, `poster` and `title`. The
player opens on the welcome video and shows a button for each video under it. Phone videos
should be compressed and have their location removed before they go in `media/video/`.
Upload one folder or file at a time with `npm run media:upload -- video/ski-trail.mp4`.

## Events

`date` is `YYYY-MM-DD`. Add `endDate` for multi-day events. `summary` (optional) replaces
the location in the short homepage listing. `category` is used to filter pages, for
example `winter` events appear on the Winter Activities page.
