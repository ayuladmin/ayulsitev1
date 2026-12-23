# AYUL: system blueprint (coming-soon site)

A one-page, scroll-driven mind map. The page opens on a single chrome AYUL wordmark. As you scroll, the camera pulls back, red threads grow out of the letters, and the twelve branches reveal one at a time until the whole ecosystem is on screen. Scrolling up plays every step backwards.

Static HTML, CSS and JS. No build step, no framework.

```
index.html          all content: the logo paths, the 12 branches, the sign-up section
css/ayul.css        tokens, the 1600×860 world, reveal effects, phone layout
js/ayul.js          scroll timeline, camera, threads, signal pulses, hover, form
js/visuals.js       animated canvases: the dot avatar and the body scan
js/scenes.js        the animated halftone pictures in the photo frames
assets/img/         logo (SVG), favicon, kiosk cutout, kiosk screen crop
assets/img/scenes/  stand-in pictures for the photo frames (see below)
assets/photos/      real photography goes here (empty for now; see below)
_v1/                the first version of the site, kept for reference
tools/standins.*    saves the still first frames of the pictures
tools/cutout.swift  local background removal for cutout photos (macOS)
```

## Preview

Serve the folder and open it in a browser:

```
python3 -m http.server 8000
```

- `?still=1` shows the finished blueprint with no scroll animation. Visitors who have reduced motion turned on get this view automatically.
- Narrow or portrait screens (860px wide or less, or taller than 4:5) get the deck: one branch per screen. See "On phones" below.

## How the scroll works

On desktop, one scroll moves one step. There are 14 stops: the logo alone, each of the 12 branches in turn, then the full map. A single wheel notch, trackpad swipe, touch swipe or key press plays the next step in full and stops. ↓, Page Down and Space go forward; ↑, Page Up and Shift+Space go back; Home and End go to the logo and the full map. Scrolling up plays the previous step backwards. From the full map, the next scroll glides down to the sign-up section, which scrolls normally. Scrolling back up from there stops on the map again.

How a gesture is counted:

- A gesture is a run of wheel events. Only a pause of 280 ms (`QUIET`) or a change of direction starts a new one, so a trackpad's momentum or a fast spin of the wheel is still one step.
- A new gesture while a step is playing is ignored, unless it goes the other way: then the step turns back.
- While the map is on screen, `<html>` gets the class `locked` (`overflow: hidden`). The browser can't scroll the page by itself, so it can never run through several branches. This matters in Chrome, which scrolls natively for the rest of a gesture whose first event wasn't cancelled.

At each stop only that branch is lit. The one before fades to a ghost while the camera moves on, and every branch lights up again when the full map comes in.

Everything is a function of one number, `T`, measured in beats. Each stop is a value of `T`, and a step animates `T` from one stop to the next. Because nothing depends on direction, going back reverses everything exactly.

| Beats | What happens |
|---|---|
| 0 – 0.7 | The chrome logo, alone (first stop) |
| 0.7 – 2.0 | Camera pulls back; the gradient fades to white; orbits, ecosystem label and barcode appear |
| 2.2 + n | Branch n (0–11): camera moves to it, its thread draws, then its pieces appear one by one. The step stops at 2.2 + n + 0.97, when every piece has landed |
| 14.2 – 14.95 | Camera pulls back to the full blueprint (last stop) |

The constants are at the top of `js/ayul.js` (`INTRO`, `SHRINK_END`, `STEP0`, `STEPS`). The stops are in `STOPS`, and `PACE` sets how many seconds each beat takes: about 1 second for the pull-back and 1.35 seconds per branch. The camera takes `CAM_MOVE` beats to fly to a branch, then pushes in slowly (`DRIFT`) while the branch holds. The next move starts from where that push-in ended, so there's no jump between steps. Steps never scroll the page. The stage is one screen at the top, `T` is held in the script, and only the sign-up section below it scrolls. Coming back up from the sign-up section shows the full map. An earlier version scrolled a tall page behind a sticky stage; iPhone Safari lost the stage there and showed an empty teal screen, so don't bring that back.

### Reveal effects

Each animated element carries `data-fx`. The script gives it a progress value `--p` from 0 to 1, and the CSS turns that into motion:

| `data-fx` | Effect |
|---|---|
| `fade` | Fades in and rises slightly |
| `type` | Types out character by character |
| `words` | Word-by-word reveal. A `|` in the text is a line break |
| `clip` / `clipv` | Wipes in left-to-right / bottom-up |
| `rise` / `pop` | Lifts and scales in / scales from the centre |
| `draw` | Draws an SVG stroke (the path needs `pathLength="1"`) |
| `growy` | Grows vertically |
| `mark` | Lime highlighter sweep |
| `box` | Detection box with a confidence score that counts up |

Elements reveal in order inside their branch (`data-step` on the `section.grp`). Use `data-a` to shift an element's start (in beats) and `data-d` to change its duration. `data-s="-1"` ties an element to the pull-back instead of a branch.

### Threads

The `WIRES` list in `js/ayul.js` defines every thread. Each entry names:

- its branch (`g`) and step (`s`);
- a start point: `logoPt(x, y)` is a point on the wordmark in the logo's own coordinates;
- an end point: a CSS selector, usually `#gN [data-pin]`;
- two curve handles (`c1`, `c2`).

To move where a thread lands, move the `data-pin` element, or adjust its `--px`/`--py`. Once a thread is fully drawn, lime signal pulses run along it towards the logo.

### Placing branches

Each branch is positioned in the 1600×860 world with inline `--x`, `--y` and `--w`. The camera frames each branch automatically from its measured size, so moving a branch needs no camera changes.

## On phones

Phones and portrait screens get the same story as a deck: one branch per screen and one swipe per step, on the same timeline and stops as the map. The card stays put and pages change inside it.

- **Opening:** the chrome logo, full size. On the first swipe it shrinks and flies into the dial in the bottom bar.
- **The dial:** 12 points like a clock face, one per branch. The red hand turns to the current branch, its point turns lime, and a black arc fills with the branches you've passed. The bar names the branch beside it.
- **Branch pages:** each page reveals its pieces in the same order as on the map, while the page before slides up and away. The live pictures, the avatar and the body scan are drawn only on the page on screen. The note each branch shows on hover on desktop is shown as the page's last line.
- **Finale:** the logo flies out of the dial into the middle of a ring, and twelve red threads link it to every branch. Below the ring, an index of all twelve titles jumps straight back to any branch. The next swipe goes to the sign-up section, which fills the screen in one column.

Each page is laid out for a phone in `css/ayul.css` (the `DECK MODE` block), with the pictures at their desktop proportions. If a page is taller than the screen, it shrinks to fit (`--fit`); on a tablet it grows a little into the space. The deck code is under "deck" in `js/ayul.js`.

With reduced motion on, phones get one still column instead, with everything already revealed.

iPhone Safari needs two things that other browsers don't. The email field's text is 16px, because Safari zooms the whole page into any field set smaller. And the deck is one fixed screen that never scrolls (see "How the scroll works").

## Type

Following the Nothing look: **Doto** (a dot-matrix face, with rounded dots via `'ROND' 100`) for branch titles and display lines, **Space Grotesk** for sentences, and **Space Mono** for labels, numbers and lists. They load from Google Fonts in `index.html`, and the tokens are `--dot`, `--sans` and `--mono` in `css/ayul.css`.

## Photography

Until there are photos, the frames show animated halftone pictures, drawn live from `js/scenes.js` in the same dot style as the body scan. Each one loops on its own: a portrait turns its head, friends wave, a skater lands an ollie, people walk past a kiosk in the mall, a barbell goes up at the gym, cars pass the billboard. A lime scan line sweeps through each picture and lights the dots it crosses. The kiosk render sits in the five location pictures with a soft lime glow.

Behind each live picture is a still PNG of its first frame (`assets/img/scenes/`). It shows while the page loads and when reduced motion is on. Pictures off screen aren't drawn.

To use real photos, drop files into `assets/photos/` with these names. Each one appears automatically and replaces its drawing.

| File | Branch | Frame (approx. ratio) |
|---|---|---|
| `who.jpg` | Who are we? | 132×142, near square; one face, upper middle |
| `community.jpg` | Community | 226×104, wide (≈2.2:1); two people, left and right thirds |
| `culture-skate.png` | Culture | 116×132; transparent cutout of a skater |
| `culture-video.jpg` | Culture | 16:9 video thumbnail |
| `where-malls.jpg`, `where-gyms.jpg`, `where-colleges.jpg`, `where-workplaces.jpg`, `where-events.jpg` | Where do we exist? | 92×58 each (≈16:10) |
| `ooh-billboard.jpg` | The brand problem | Wide; a roadside billboard |

The detection boxes over photos sit at fixed positions. If a real photo frames its subject differently, adjust the box's `--l`/`--t`/`--bw`/`--bh` (percentages of the frame) in `index.html`. Export photos at 2–3× the frame size.

To change a drawing, edit its scene in `js/scenes.js` (`SCENES` draws it at time `t` in seconds; `LIST` sets its frame size, dot size and scan speed). Then refresh the stills: serve the folder, open `/tools/standins.html`, press **Download all**, and put the files in `assets/img/scenes/`.

## Logo

The wordmark and symbol are traced from the supplied AYUL logo image into SVG paths (`#gl-wave`, `#gl-a`, `#gl-y`, `#gl-u`, `#gl-l`, `#gl-reg` in `index.html`). If an official vector logo exists, swap its paths in. The chrome look is built from SVG gradients plus a CSS sheen, with no filters, so it stays sharp at any size. The gradients are set as `fill`/`stroke` attributes on the `<use>` elements, not in the stylesheet: some browsers don't resolve `url(#chr)` from an external CSS file and draw the logo flat black.

## Early-access form

Sign-ups are emailed to you by [Web3Forms](https://web3forms.com), so the site needs no server of its own. Each one arrives as an email titled "New AYUL early-access sign-up: name@example.com", with the person's address as the reply-to, so you can answer straight from your inbox.

To switch it on:

1. Go to web3forms.com, enter the inbox that should receive sign-ups, and submit. They email that inbox an access key.
2. Paste the key into `formKey` at the top of `js/ayul.js`, between the quotes.
3. Publish the site and sign up once with your own address to check that the email arrives.

Until a key is set, the form says sign-ups aren't open yet and sends nothing. The access key is meant to be public, and the inbox address never appears in the page.

The form also:

- checks the address before sending, and shows "Joining…" while it sends;
- remembers a sign-up in that browser and won't send the same address twice;
- carries a hidden field that people never see. If a bot fills it in, the form shows the usual thank-you and sends nothing.

If sign-ups stop arriving, open the browser console on the site and submit the form. A rejected sign-up logs the reason Web3Forms gave.

## Publishing

The site is hosted on [Vercel](https://vercel.com). There's no build step, so Vercel serves the files exactly as they are in this folder. To publish, run this in a terminal from this folder:

```sh
npx vercel --prod
```

The first time, the command asks you to log in and to set up a project; the suggested answers are fine. After that, run the same command to publish each update.

`.vercelignore` keeps `_v1/`, `tools/` and this README off the public site.

The domain is added in the Vercel project under Settings → Domains, which lists the DNS records to create where the domain was bought. Leave the existing MX records alone, because the domain's email inbox depends on them.

## Before launch

- [ ] Add real photography to `assets/photos/` and check the detection boxes line up
- [ ] Switch on the form: add the Web3Forms access key (`formKey` in `js/ayul.js`) and send a test sign-up
- [ ] Replace the traced logo with the official vector, if one exists
- [ ] Check the kiosk specs in the callouts and the dashboard figures (2,48,320 is a placeholder)
- [ ] Add social preview tags (`og:image`, `og:title`); the page description is already set
- [ ] Test the deck on real phones: swipes on iOS Safari and Android Chrome, and the address bar showing and hiding
