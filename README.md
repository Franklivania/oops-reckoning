# Ops Reckoning

The promotional site for Ops Reckoning, volumes one and two. It is one continuous scroll: a calm morning, a ship that only shows in the water, ink, the two books, and a sign-up.

## Run it

Needs Node 22.12 or newer.

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # type-checks, then writes dist/
```

`dist/` is plain static files and can be hosted anywhere (Netlify, Vercel, Cloudflare Pages).

## Connect the sign-up

Until this is done, the form tells visitors it isn't connected and sends nothing.

1. Create a Google Sheet, then open **Extensions > Apps Script**.
2. Paste in `google-sheet/Code.gs` and save.
3. Choose **Deploy > New deployment > Web app**. Run it as yourself, with access for anyone.
4. Copy `.env.example` to `.env` and paste the web app URL into `PUBLIC_NOTIFY_ENDPOINT`.
5. Build again. On a host, set the same variable in its settings.

Also set `SITE_URL` to the real address, so shared links show the preview image.

## Where things are

| To change | Edit |
| --- | --- |
| Any line of copy, and when it appears | `src/data/story.ts` |
| How long a scene lasts | `sections` in `src/data/story.ts` |
| What moves, and when | `src/scripts/gl/timeline.ts` |
| The city, water and ship | `src/scripts/gl/shaders/world.frag.glsl` |
| The ink scene | `src/scripts/gl/shaders/ink.frag.glsl` |
| How scenes pour into each other | `src/scripts/gl/shaders/compose.frag.glsl` |
| The bullet button | `src/components/Bullet.astro` |
| Colors and type | `src/styles/global.css` |

Scroll is measured in screens. The whole timeline is keyed to section starts, so changing a section's length moves everything after it.

## Artwork

From the comic: the sergeant, the alien, the two masked figures, the eye in the mirror, the clouds, the covers and the logos.

Drawn for this site and **waiting for the artist's approval**: the city (whole and ruined), the ship, the canoe, and the spines of the two books.

To swap any of them, replace the file of the same name in `public/art/`. City strips are 3072 x 640 with a transparent sky, and the `day` and `ruin` versions must line up.

## Built-in fallbacks

- **Slow machine:** resolution drops until it runs smoothly.
- **Reduced motion:** the moving shot becomes still views that fade.
- **No WebGL or an error:** a plain page with the copy, covers and form.
