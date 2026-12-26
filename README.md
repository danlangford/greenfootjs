# GreenfootJS

A small TypeScript, browser-only learning environment inspired by [Greenfoot](https://www.greenfoot.org/).
This revival retains the 2012 CoffeeScript proof of concept in the `greenfoot/` directory and its history; those old server/compiler files are not part of the modern build.

## Try it

[GreenfootJS on GitHub Pages](https://danlangford.github.io/greenfootjs/).

* **Lesson 1: Meet the world** — place multiple wombats and leaves, single-step, run/pause, change speed, invoke individual actor methods and inspect results.
* **Lesson 2: Make a little crab** — edit real TypeScript with syntax highlighting, add movement, turning, conditionals and keyboard controls, then apply it to your visible world.

The reference teaching sequence is Greenfoot's [Interacting with Greenfoot](https://www.greenfoot.org/doc/tut-1) and [Writing code](https://www.greenfoot.org/doc/tut-2). The lesson text, runtime and vector sprites in this implementation are independently authored; no original Java code, images, or tutorial prose are bundled in the new app. Greenfoot itself is GPLv2 with Classpath Exception. GreenfootJS is not affiliated with the original project.

## Development

Requires Node 22 or newer.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

No server, account, analytics, or API token is required. Code and lesson progress are stored in this browser's localStorage; use **Copy code** to copy the current editor text or the Copy buttons on lesson examples to paste into another editor; export or import a JSON project for backups. Once the production page is loaded and the offline status says ready, the service worker caches the entire app, compiler, editor, and simulation worker. Changes are applied locally. Do not import or execute untrusted projects: a runaway script is terminated in a separate worker, but this is not a hostile-code security sandbox.

This is a deliberately small first slice of Greenfoot, not a fully compatible implementation. Syntax/transpilation errors and runtime errors are displayed; full semantic TypeScript diagnostics are a future improvement. The project uses original vector actors rather than Greenfoot's image and audio libraries.

## Deploy

Enable **Settings → Pages → Build and deployment → Source: GitHub Actions** on the repository once.
The `.github/workflows/static_pages.yml` workflow tests and builds on PRs and deploys successful pushes to `master` with GitHub's built-in token (no PAT).
Relative asset URLs and service-worker scope support project Pages hosting at `/greenfootjs/`.
