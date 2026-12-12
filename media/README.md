# media/

Put photos and videos for the site here, then run:

    npm run media:upload

Everything in this folder except this README is uploaded to the
`stonehammaine-images` Linode Object Storage bucket and is not committed to git.

`media/photos/hero.webp` becomes
https://stonehammaine-images.us-iad-18.linodeobjects.com/photos/hero.webp
and is referenced in content files as `"media/photos/hero.webp"`.

Tips:
- Photos: WebP or AVIF, about 1600px wide for the hero and 800px for cards, under ~300 KB each.
- Videos: MP4 (H.264) at 1080p or smaller, a few MB per minute. Add a poster image.
- Re-uploading a file with the same name replaces it; visitors see the change within a day.
  Use a new file name if it must change immediately.
