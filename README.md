# StepMania W

StepMania W is a static rhythm game that runs in the browser. The app is served as plain HTML, CSS, and JavaScript and can be published from this repository root with GitHub Pages.

## Run locally

Serve this folder with any static file server, then open its URL in a modern browser. For example:

    python3 -m http.server 8000

Open <http://localhost:8000/>. Some video conversion features require cross-origin isolation and may be unavailable on a basic local server.

## Project structure

- index.html — song selector and game entry point
- js/ — game, chart library, and audio code
- css/, img/, vendor/ — interface styles and bundled assets
- songs/ — chart directory page
- proxy.js — browser-side CORS proxy client for third-party song sources
- coi-serviceworker.js — cross-origin isolation support for compatible browser features

The app has no build step or backend. Song sources and public CORS proxy services are third-party services and can change independently of this repository.
