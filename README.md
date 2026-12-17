# Malyshev Sport — one-page site for an adaptive-PE coach

Live at [malyshevsport.ru](https://malyshevsport.ru) (in Russian, for the client's audience).

| Desktop | Mobile |
| --- | --- |
| ![Desktop](docs/desktop.png) | ![Mobile](docs/mobile.png) |

A single-page site for a self-employed coach who runs one-to-one adaptive physical
education and martial-arts sessions for children with autism, ADHD and developmental
delays. Built end to end: brand mark, copy, design, front-end, form handling and the
legal pages required by Russian personal-data law.

Hand-written HTML, CSS and vanilla JS. **No build step, no framework, no dependencies** —
the site is deployed by copying a folder. The only server-side piece is a single PHP
script that receives the booking form.

## Why it looks like this

The audience is parents of children with special needs, usually after a bad experience
somewhere else. Every decision follows from that: the copy answers fears rather than
listing services, all quotes come from a corpus of 30 real parent reviews, and the page
never promises outcomes it cannot keep.

## Engineering notes

**446 KB first load**, fonts included. Photos were being served at 1800–2250 px while
displayed at ~300 px; resizing to twice the display size cut 1307 KB to 211 KB.

**The logo is vector.** The mark was raster-only, so `tools/trace_logo.py` separates the
background with a flood fill from the edges, classifies pixels into three brand colours
and traces each layer with potrace, stacking them so no holes need cutting: 223 KB → 11 KB.

**Decoration collisions are found by script, not by eye.** Floating rings and dots are
positioned in the page margins; a probe compares each shape's box against
`Range.getClientRects()` of the text — paragraph boxes span the whole column and give
false results both ways. That found an amber dot sitting on a letter that had survived
many visual reviews. Decorations are hidden below 1240 px, where the 1120 px content
column leaves no margins to live in.

**Reveal on scroll** is a direct scroll-position check with a rAF throttle, not an
IntersectionObserver: the earlier version had a safety timeout that revealed everything
two seconds after load, so blocks below the fold appeared before you reached them.
A `prefers-reduced-motion` query disables every animation.

**Analytics is consent-gated.** The counter only loads after the visitor agrees; session
recording is deliberately off, because the form is where parents describe their child.
Both versions of the privacy-policy section live in the markup as comments, and the build
script keeps the published one in sync with whether a counter ID is set — the document
cannot drift from reality.

**`tools/build_publish.py`** assembles the deployable folder: it copies only the assets
actually referenced by the markup and stylesheet, verifies every link in the result, and
refuses to let unfilled legal placeholders pass unnoticed. The working folder holds
drafts that must never reach a server — a file reachable by URL counts as published.

## Layout

```
site/            source
  index.html     the page
  css/styles.css one stylesheet
  js/main.js     menu, reveal, counters, cookie consent, form
  form.php       booking form: validation, throttling, CSV, mail, Telegram
  politika.html  privacy policy
  soglasie.html  consent form
tools/
  build_publish.py  assembles publish/ and checks it
  trace_logo.py     raster mark → layered SVG
```

## Deploy

```
python3 tools/build_publish.py   # → publish/
```

Upload `publish/` to any host with PHP. Nothing to install, nothing to compile.
