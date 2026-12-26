# schlak.it

Source of my personal site, [schlak.it](https://schlak.it): a one-page CV.

One cloud of 8,400 dots follows the reader down the page and takes a new shape in every
section: my monogram, a globe, requests being sorted into lanes, the layers of my homelab
and the thread along my career.

## How it works

- **Plain HTML, CSS and ES modules.** No build step, no framework, no libraries.
- **`forms.js`** builds the six shapes. Each one is a list of dots, made with arithmetic
  only, so it can be tested without a browser.
- **`cloud.js`** draws them with WebGL. Every dot knows its place in the shape before and
  in the shape after, and the vertex shader moves it across while you scroll.
- **`.slot` elements** in `index.html` say where a shape belongs. The layout stays in the
  stylesheet, and the cloud follows it.
- **A still version is built in.** Without WebGL or JavaScript the same page shows a still
  monogram and a plain line. With "reduce motion" switched on, the shapes hold still.
- **Nothing comes from other servers.** Font, scripts and logos are part of this
  repository, which allows a strict content security policy. The page is about 200 KB.
- `main.js` puts the e-mail address together in the browser, so it isn't sitting in the
  HTML for scrapers.

```bash
node --test
```

checks the shapes and the page, for example that every file is part of the image and that
nothing is loaded from elsewhere.

## Hosting

Served by nginx in a small Docker image on a self-hosted mini PC at home, published
through a Cloudflare Tunnel (no open ports on the router).

```bash
docker build -t landingpage .
docker run -d -p 8080:80 landingpage
```

## Branches

- `main`: what is live.
- `network-orbit`: an earlier alternative where the network animation orbits tightly
  around the logo.
- `backup/v1-basic`: the first, static version.

## Credits

- Font: [Archivo](https://github.com/Omnibus-Type/Archivo) under the SIL Open Font
  License, see `fonts/OFL.txt`.
- Land on the globe: [Natural Earth](https://www.naturalearthdata.com), public domain.
- Company logos are trademarks of their respective owners and are used only to show where
  I have worked.
