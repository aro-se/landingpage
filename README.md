# schlak.it

Source of my personal site, [schlak.it](https://schlak.it) — a one-page CV told as a
scroll story. Each chapter of my career gets its own animated motif, drawn live on a
canvas instead of being a video or a stock illustration.

## What's in it

- **One orb, many states.** A single canvas element follows the reader down the page
  and morphs between chapters. `orb.js` is the only module the rest of the page talks
  to (`setState(chapter)`), so swapping a motif means replacing one file.
- **Hand-written motifs, no libraries for drawing:**
  - `logo.js` – the AS monogram sampled from its SVG path into dots that fly in and
    assemble, with signal rings pulsing outward.
  - `globe.js` – a dotted globe (land as precomputed dots in `globe-data.js`) with
    arcs and travelling packets from Berlin to where my team and DoorDash sit.
  - `flow.js` – tickets drifting in, sorted onto ownership lanes and resolved, for
    the IT Service Operations chapter.
  - `stack.js` – four floating layers (hardware, servers, automation, AI) with
    signals rising through them.
- **Stateless rendering.** The motifs compute every frame from time `t` alone, which
  keeps them deterministic and easy to scrub with the scroll position.
- **Scroll choreography** with [GSAP](https://gsap.com) (ScrollTrigger, SplitText)
  and [Lenis](https://lenis.darkroom.engineering) for smooth scrolling.
- **Plain HTML, CSS and ES modules** — no build step, no framework.

## Hosting

Served by nginx in a small Docker image on a self-hosted mini PC at home, published
through a Cloudflare Tunnel (no open ports on the router).

- `nginx.conf` / `security-headers.conf` – HSTS, `nosniff`, `X-Frame-Options`,
  referrer and permissions policies.
- `robots.txt`, `sitemap.xml`, Open Graph image and schema.org `Person` markup.
- `cv.js` assembles the e-mail address in the browser so it isn't sitting in the
  HTML for scrapers.

```bash
docker build -t landingpage .
docker run -d -p 8080:80 landingpage
```

## Branches

- `main` – what is live.
- `network-orbit` – an alternative where the network animation orbits tightly
  around the logo.
- `backup/v1-basic` – the first, static version.

Company logos are trademarks of their respective owners and are used only to show
where I have worked.
