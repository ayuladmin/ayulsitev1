# ayul. the awakening

The coming-soon site: one screen, no scrolling. A silver human figure stands inside 84 sheets of glass in the dunes above the sea. Press and hold for three seconds, or tap once, and it wakes.

Built with React, TypeScript, Vite, Three.js (React Three Fiber), custom GLSL shaders and Web Audio.

## Run it

Needs Node 20.19+ or 22.12+.

```
npm install
npm run dev        # http://localhost:5173, reloads as you edit
npm run build      # checks types, then writes the finished site to dist/
npm run preview    # serves dist/ exactly as it will be published
```

To try it on a phone on the same Wi-Fi: `npm run dev -- --host`, then open the "Network" address it prints.

## Publish it

**Vercel:** import the project and deploy. `vercel.json` already holds the settings, and `.vercelignore` keeps the earlier versions and the working files out of the upload.

**Anywhere else:** run `npm run build` and upload everything in `dist/` to the root of the domain. Serve it over HTTPS.

Link previews (WhatsApp, iMessage, X) need the full address of the share image. On Vercel it is filled in from the production domain. Elsewhere, or to choose the domain yourself, set it when building:

```
SITE_URL=https://your-domain.com npm run build
```

## Change something

| What | Where |
|---|---|
| The words | `src/interface/` (one small file per element). Page title and description: `index.html` |
| Type sizes, margins, phone layout | `src/styles/global.css` |
| How long a hold takes, how long it stays awake, how fast it returns | top of `src/core/awakening.ts` |
| Opening, breathing, glints, camera drift | `src/core/signals.ts` |
| What the glass hides at rest | `restingFrost` in `src/experience/gl/glassMotion.ts` |
| The awake figure's silver | `src/shaders/chrome.frag.glsl` |
| When he comes into his full build | `uGrow` in `src/experience/Director.tsx` |
| How much larger he ends up | `0.055` (5.5%) in `src/shaders/chrome.vert.glsl` |
| Number of sheets, size of the glass, rods and base | `src/core/artifact.ts` |
| Where the sculpture stands on each screen shape | `src/core/layout.ts` |
| Colour grade, grain, vignette | `src/shaders/grade.frag.glsl` |
| Sound | `src/audio/` (every sound is synthesised; there are no audio files) |
| How loud the sound is | `VOLUME` in `src/audio/AudioManager.ts` (`0.6`; `1` is the full mix) |
| Quality levels | top of `src/core/quality.ts` |

### How it fits together

One number, `p`, runs from 0 (dormant) to 1 (awake) in `src/core/awakening.ts`. `src/core/signals.ts` turns it into everything that moves, once per frame, and the 3D scene, the page and the sound all read from there. Nothing animates through React state, and nothing keeps its own clock, so letting go at any moment reverses everything together.

Each frame is drawn in this order (`src/experience/gl/renderRig.ts`): landscape and figure, four blurred copies of them, the glass refracting those copies, then bloom and grade.

### Addresses for checking

| Add to the address | Effect |
|---|---|
| `?p=0.4` | Freezes the awakening at 40%. Any value from 0 to 1 |
| `?skip` | Skips the opening |
| `?still` | Shows the photograph version |
| `?quality=high`, `medium` or `low` | Forces a quality level |

## What each visitor gets

| Visitor | Experience |
|---|---|
| Most people | The full 3D scene. Resolution lowers itself if the device can't keep up |
| Reduced motion turned on | Two photographs that cross-fade as they hold. Nothing moves |
| No WebGL2, or graphics that fail part-way | The same two photographs. The 3D files are never downloaded if WebGL2 is missing |
| No JavaScript | The words on the dark landscape |

Mouse, touch and keyboard all work: hold or tap, Space or Enter, and Escape to go back to rest. Sound is off until someone turns it on. Drawing and sound stop while the tab is hidden.

## Replace the artwork

After changing any artwork, retake the photographs used by the fallback and the share image:

```
npm i --no-save playwright && npx playwright install chromium    # once
npm run dev                                                      # in one terminal
npm run stills                                                   # in another
npm run stills -- og                                             # or only the share image, after moving or changing the words
```

**Wordmark.** It is set in type (Inter Tight, extra bold). To use an official file, put the SVG inside the `<h1>` in `src/interface/Wordmark.tsx`, and set its height under `.wordmark` in `global.css`.

**Landscape.** Edit `_source/landscape/landscape-master.png` and run `python3 _source/landscape/export.py`. It writes the three sizes the site uses:

| File in `src/assets/` | Size | Used by |
|---|---|---|
| `landscape-l.webp` | 3312 × 1872 | large and high-density screens |
| `landscape-m.webp` | 1920 × 1085 | smaller screens |
| `landscape-tall.webp` | 1400 × 1872, the middle of the large one | phones held upright |

For a completely different picture, also repaint `mask-landscape.webp`, which tells the shaders what they are looking at: red is depth (black sky to full-red foreground), green is ocean, blue is grass. Then update `PLATE_ASPECT` and `HORIZON` in `src/core/layout.ts`.

**Figure.** Two files, both made by the scripts in `_source/figure/`; the steps are in `_source/README.md`.

- `figure.bin` holds three meshes: the garment in 3D fragments, the edges of those fragments, and the athletic body inside. The body is broader than the clothes, so every point of it also stores where it hides while they are closed. The format is read in `src/experience/gl/figureData.ts`.
- `figure-light.webp` is the light on the front of the awake body. The shader moves its highlights with the camera and lights the hands, toes and sides live. If you change the body, remake this file too.

**Icons.** `public/favicon.png` (48), `apple-touch-icon.png` (180) and `icon-512.png`.

## Where the artwork came from

| Piece | Source | Licence |
|---|---|---|
| Body | Blender Studio Human Base Meshes, reshaped to match the supplied picture of the awake figure | CC0 |
| Light on the awake body | Taken from the same supplied picture | Yours, if the picture is |
| Garment, mask, boots, fractures, glass, base | Made for this site | Yours |
| Landscape | Derived from the supplied reference image. The area behind the sculpture and the fine detail were made with FLUX.2 Klein 4B, run locally | Model: Apache 2.0 |
| Typeface | Inter Tight | SIL Open Font License |
| Sound | Synthesised in the browser | Yours |

## Other folders

- `_source/`: working files for the artwork (about 130 MB). Git ignores it, so keep a backup.
- `_v2/`: the previous site, unchanged, including the early-access sign-up form. This version has no form.
- `_v1/`: the first site.
