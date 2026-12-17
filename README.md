# Malyshev Sport

Website for a coach who runs one-to-one adaptive PE and martial-arts sessions for
children with autism, ADHD and developmental delays. Live at
[malyshevsport.ru](https://malyshevsport.ru) (in Russian, for the client's audience).

| Desktop | Mobile |
| --- | --- |
| ![Desktop](docs/desktop.png) | ![Mobile](docs/mobile.png) |

## What I did

Client project, built end to end: logo, page structure and copy together with the
coach, design, front end, the booking form and its back end, legal pages, analytics,
SEO and deployment to the client's hosting.

## What's on the page

- About the coach, who the sessions are for and how a session goes
- Directions (adaptive PE, martial arts), parent reviews, prices and FAQ
- Booking form: parents leave a name, phone and a short note about the child
- Privacy policy and consent form required by Russian personal-data law

## How it's built

- **No framework, no build step.** Hand-written HTML, CSS and vanilla JavaScript;
  deployment is copying a folder. The first load is about 450 KB, fonts included.
- **Booking form** (`site/form.php`): validates the input, filters spam, limits
  repeat submissions, saves every request to a file on the server and then notifies
  the coach by email and Telegram. Tokens live in a config file that is not in the
  repository.
- **Analytics only after consent.** The Yandex Metrica counter loads once the visitor
  accepts cookies; session recording is off, because the form is where parents write
  about their child.
- **Accessibility and motion.** Semantic markup, a keyboard-friendly mobile menu, and
  all animations switched off for `prefers-reduced-motion`.

## Tech stack

HTML · CSS · JavaScript · PHP · Python (build script)

## Run locally

```sh
cd site
python3 -m http.server 8000     # http://localhost:8000
```

The form needs PHP on the server and a `site/data/config.php` with the Telegram
token and email address.

To build the folder that goes to the host:

```sh
python3 tools/build_publish.py  # → publish/
```

It copies only the files the page actually uses and checks every link.
