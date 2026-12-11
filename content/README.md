# Site content

All visitor-facing content for stonehammaine.com lives in this folder as JSON.
Edit a file, save, and the site picks it up (restart `npm run site` if it is running).

| File | What it controls |
| --- | --- |
| `site.json` | Site name, hero text and image, the video URL, the promo card and footer text |
| `navigation.json` | Header and footer menus |
| `categories.json` | The icon strip under the hero |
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
Put real photos in `static/images/` (WebP or AVIF, about 1600px wide for the hero and
800px for cards) and change the `image`/`photo` paths. Write `imageAlt`/`photoAlt` text
describing each photo.

## Video

Set `videoUrl` in `site.json` to an embed URL, for example
`https://www.youtube-nocookie.com/embed/VIDEO_ID`. Until then the "Watch the Video"
button opens a "coming soon" message.

## Events

`date` is `YYYY-MM-DD`. Add `endDate` for multi-day events. `summary` (optional) replaces
the location in the short homepage listing. `category` is used to filter pages, for
example `winter` events appear on the Winter Activities page.
