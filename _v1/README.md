# AYUL — coming-soon site

A one-page, desktop-first mind map. A person stands at the centre and red threads run from their head to four questions. The four questions branch into the whole ecosystem: kiosk, app, culture, locations, audiences, out-of-home, brand portal, business model. One thread then runs down the page through every branch to the footer.

Static HTML, CSS and JS. No build step, no framework.

```
index.html        all content and the thread connections
css/ayul.css      design tokens, canvas layout, mobile layout
js/ayul.js        threads, intro, hover tracing, panel, form, clock
js/figure.js      the dot-matrix person and in-app avatar
assets/img/       kiosk cutout, kiosk detail, favicon
assets/photos/    drop photography here (see list below)
tools/cutout.swift  local background removal for the hero photo (macOS)
```

## Preview

Open `index.html` in a browser, or serve the folder:

```
python3 -m http.server 8000
```

Add `?still=1` to the URL to skip the intro animation. The page also skips it when the visitor has reduced motion turned on.

## How the layout works

- **Desktop (1180px and wider)** is one canvas, 1440 units wide. Every node is placed with `--x`, `--y` and `--w` in those units, and the whole composition scales with the window. It is designed for 1920×1080: the first screen shows the four questions and the figure, and scrolling follows the thread.
- **Below 1180px**, the same nodes reflow into a vertical journey. Long threads run down a spine in the left margin, and the diagrams switch to list versions.

## Threads

Threads are data. Any element with `data-node="id"` is a node, and `data-from` connects it to a parent:

```
data-from="parent[#knot][>side][:style]"
```

- `#knot` starts the thread at a named point inside the parent, such as `kiosk#hand` or `you#head`
- `>side` attaches the thread to the child's `t`, `b`, `l` or `r` edge
- `:style` is one of `main`, `spine`, `ink` (black leader line), `flow` (arrow), `grey` (dashed), or `heal` (grey that redraws in red as it scrolls into view)

Move a node and its threads follow. Hovering a node traces its chain back to the root.

## Photography

Every photo slot shows an art-direction note until the file exists. Save a JPG with the matching name into `assets/photos/` and it appears automatically.

| File | Where | Ratio | Brief |
|---|---|---|---|
| `hero.png` | Centre of the map | full body, transparent PNG | Young Indian person, oversized translucent technical jacket, loose trousers, chunky sneakers. Natural, curious, not posed. |
| `move.jpg` | Map, Q1 | 4:5 | Skater mid-push under a flyover, Bengaluru. Motion blur, late light. |
| `friends.jpg` | Map, Q1 | 3:2 | Four friends laughing on a Mumbai rooftop. Film grain. |
| `people.jpg` | Map, Q3 | 4:5 | College student mid-laugh, candid, Delhi metro platform. |
| `spaces.jpg` | Map, Q3 | 1:1 | Mall atrium from above. Clean, bright, busy. |
| `skate.jpg` | Who are we | 3:4 | Skater carving an empty multi-level car park. Wide, grainy, golden. |
| `street.jpg` | Who are we | 4:5 | Streetwear crew at a night market. Flash, red neon, mid-conversation. |
| `chai.jpg` | Who are we | 3:2 | Post-run chai at a roadside stall, 6:40 a.m. Steam, sweat, jokes. |
| `gym.jpg` | Problem | 4:5 | First-timer hovering at a gym doorway. Fluorescent, mirrored, loud. |
| `culture-runners.jpg` | Culture | 9:16 | Runners on Marine Drive at dawn. |
| `culture-creator.jpg` | Culture | 9:16 | A creator mid-walk, clearly not enjoying it yet. |
| `culture-badminton.jpg` | Culture | 9:16 | Thursday-night badminton group, court lights. |
| `culture-streets.jpg` | Culture | 9:16 | Sunday street pop-up, people joining in. |
| `loc-mall.jpg` | Where | 4:3 | Mall atrium, Saturday 5 p.m. |
| `loc-gym.jpg` | Where | 1:1 | Neighbourhood gym, chalk in the air. |
| `loc-studio.jpg` | Where | 4:5 | Boutique studio between classes. |
| `loc-campus.jpg` | Where | 3:2 | Campus quad between lectures. |
| `loc-corporate.jpg` | Where | 4:5 | Tech-park atrium, glass and greenery. |
| `loc-office.jpg` | Where | 1:1 | Office breakout zone, 4 p.m. slump. |
| `loc-lifestyle.jpg` | Where | 3:2 | Weekend market and café strip. |
| `loc-community.jpg` | Where | 4:3 | Community hall, open doors. |
| `loc-event.jpg` | Where | 16:9 | Festival crowd at golden hour. |
| `serve-people.jpg` | Who we serve | 4:3 | Mixed group stretching in a park. Someone’s clearly joking. |
| `serve-space.jpg` | Who we serve | 3:2 | Kiosk in a mall atrium, someone mid-scan, friends watching. |
| `serve-product.jpg` | Who we serve | 4:5 | Sneaker on a chrome plinth, hard flash, white sweep. |
| `serve-activation.jpg` | Who we serve | 1:1 | Pop-up activation, sampling drinks after a scan. |

### The hero cutout

Until `assets/photos/hero.png` exists, the centre shows a dot-matrix figure drawn in code. To make the cutout from any full-body photo, on macOS 14 or later:

```
swiftc -O tools/cutout.swift -o /tmp/cutout
/tmp/cutout path/to/photo.jpg assets/photos/hero.png
```

The threads meet at the top of the head. If your photo frames the head differently, adjust the `data-a="head"` knot's `top` in `index.html`.

## Before launch

- **Early-access form.** In `js/ayul.js`, set `CONFIG.formEndpoint` to a URL that accepts a JSON `POST` of `{ "email": "…" }`. Until it's set, the form tells people sign-ups aren't connected yet, so nobody thinks they've joined a list.
- **Links.** Set the email and social URLs in `CONFIG.links`. The email is a placeholder (`hello@ayul.example`).
- **Claims.** The page labels the following and should stay that way until they're real: the Brand Portal shows sample data; locations are intended, not confirmed; revenue streams are proposed; extra kiosk measurements are "later, maybe".
- **Fonts** load from Google Fonts: Bodoni Moda, Archivo, Doto and Geist Mono. Self-host them if you need to.

## Accessibility

- The page works with a keyboard: question buttons, panel links, form and footer links. The panel traps focus and closes on Esc.
- Every diagram has a text alternative or a list version.
- Reduced motion turns off the intro, scans, pulses and blinking.
- Lime is only ever used as a fill behind black text, never as text on white.
