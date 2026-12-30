# Greenstep

An offline-first TypeScript playground for exploring worlds, actors and object-oriented programming. Greenstep is an unofficial, independently authored reimagining inspired by Michael Kölling and Poul Henriksen's [Greenfoot](https://www.greenfoot.org/).

**[Open Greenstep](https://danlangford.github.io/greenfootjs/)**

The GitHub repository and Pages path remain `greenfootjs`. The [2012 CoffeeScript prototype](https://github.com/danlangford/greenfootjs/tree/bdace14099b2c174a7f630e4355aaf786ab6897e) is preserved in Git history; the current tree contains only the modern TypeScript playground and its documentation, tests and deployment tooling.

## First lessons

* **Lesson 1: Meet the world** — place wombats and leaves, take individual turns, run/pause, change speed, call individual actor methods and inspect results.
* **Lesson 2: Make a little crab** — edit TypeScript with syntax highlighting, add movement, turning, conditionals and keyboard controls, then apply it to a visible world.
* **Lesson 3: Feed the crab** — define a new Actor subclass, place worms, detect and remove objects, handle null references, and refactor the crab into two named methods.

* **Lesson 4: Save worlds and add sounds** — generate readable preparation code from the current arrangement, reset to that layout, play a built-in sound effect and record, trim, and save local sounds.

* **Lesson 5: Add a wandering enemy** — author a Lobster, detect a crab, compare random turning each Act with a 10% chance, use signed symmetric angles, avoid edges, and save/play a world.

* **Lesson 6: Connect objects and keep score** — connect a Shot to the existing Counter via its World, private field, typed getter, and a call on another instance. Greenstep uses a small text-display method on Actor instead of porting GreenfootImage.

The reference teaching sequence is Greenfoot's [Interacting with Greenfoot](https://www.greenfoot.org/doc/tut-1), [Writing code](https://www.greenfoot.org/doc/tut-2), [Detecting and removing actors](https://www.greenfoot.org/doc/tut-3), [Saving worlds and sound](https://www.greenfoot.org/doc/tut-4), [Adding a randomly moving enemy](https://www.greenfoot.org/doc/tut-5), and [Accessing one object from another](https://www.greenfoot.org/doc/howto-1). The lesson text, runtime and vector sprites in Greenstep are independently authored; no original Java code, images, or tutorial prose are bundled in the new app. The original Greenfoot engine uses GPLv2 with Classpath Exception. Greenstep is not affiliated with the original project.

## Where the code lives

| Folder | Purpose |
| --- | --- |
| `src/core/actor.ts` | The Actor base class: movement, rotation, collisions and actor state. |
| `src/core/actor-methods.ts` | Inspect familiar base methods and no-argument methods authored by students. |
| `src/core/world.ts` | The World base class: object management and the discrete Act cycle. |
| `src/core/greenfoot.ts` | Greenfoot-style keyboard, random-number and sound request helpers. |
| `src/core/simulation.worker.ts` | Runs student classes in a dedicated worker and sends state snapshots back to the site. |
| `src/lessons/` | Starter scenario source, teaching instructions and simple observable milestone rules. |
| `src/site/` | The browser interface, drawing, editor, clipboard formatting, world-source generation and local sound recording. |

Neither lesson checkboxes nor website controls live in Actor or World. Those classes can be used without a DOM, editor or lesson. Core and teaching modules do not import the website. Tests cover the core, scenario behavior, milestone rules, formatting and strict student type checking. The declaration-generation script uses the actual runtime and pinned TypeScript standard library; it runs automatically before tests, typecheck, and development.

## Using the playground

No server, account, analytics or API token is required. Code and lesson progress stay in this browser's localStorage. The original storage keys remain intact so existing users keep their work. Export/import JSON for backups.

* Choose an actor class and click or tap repeatedly to place objects. Choose another class or Select / inspect to switch tools; Escape exits placement when the world or palette has focus. Overlapping objects are allowed.
* **Copy code** copies the current editor, including unapplied changes; example snippets have their own Copy buttons.
* Declare a named subclass of Actor in scenario.ts and Apply code; concrete Actor subclasses automatically appear in the class palette. No-argument methods authored in a subclass appear in the object inspector.
* **Format code** fixes indentation and spacing without executing code. **Apply code** formats and strictly type-checks locally against declarations generated from the actual core simulation API. Only valid code creates a new world. Syntax or type errors are reported beside the editor, preserving the previously running world. Pasting never reformats immediately: a student can finish their fragment and keep their caret.
* A few lesson boxes auto-check only when the underlying simulation confirms a simple action happened. Learners can always check/uncheck manually; subjective exercises and code challenges remain manual.
* After the production page says **Ready offline**, the service worker has cached the app, code editor, TypeScript compiler, formatter, and simulation worker.

Lesson 4’s Save world replaces only prepare() in the world class with constructor and position instructions, including rotations. Its constructor must call prepare(). Save world intentionally starts fresh, restoring initial positions rather than serializing running actor fields. Sound recordings require an explicit microphone permission, stop after three seconds, and are converted to small mono WAV files when saved; project exports include named recordings. No recordings leave the browser unless the learner exports the project.

Do not import or execute untrusted projects. A runaway script is terminated in a separate worker, but this is not a hostile-code security sandbox.

Greenstep is a small first slice, not a fully compatible Greenfoot port. Syntax/transpilation errors and runtime errors are displayed; strict semantic TypeScript diagnostics run locally in a compiler worker. Editor completion, image uploading and the broader audio API are future work.

## Development

Requires Node 22 or newer. See [contributor guidance](CONTRIBUTING.md) for the original-Greenfoot-first design rule.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

## Deployment

Pages is configured to build from GitHub Actions. The `.github/workflows/static_pages.yml` workflow tests and builds PRs, then deploys successful pushes to `master` using GitHub's built-in token. Relative asset URLs and service-worker scope support project Pages hosting at `/greenfootjs/`.

### Runtime compatibility notes

Compared with the maintained upstream Greenfoot implementation, Greenstep transfers actors when they are added to a different world and ignores removals by a different world. It deliberately rejects duplicate addition to the same world instead of silently ignoring it. Invalid coordinates are rejected before changing ownership; actors remain bounded and coordinates snap to whole cells. World queries without a constructor return Actor[]; passing an actor class narrows the returned type.

Collision behavior is a teaching-oriented approximation, not image-accurate Greenfoot geometry. Greenstep represents actor contact with circular radii in world units; offset lookups test the target circle at a point, while getObjectsAt matches exact actor centers. Upstream has image-dependent spatial collision checks, including cell-size conversion, rotation and optionally unbounded worlds. Greenstep currently supports bounded worlds, and its render sizes do not determine collision radii. Those compatibility differences remain deliberate until a lesson or a future scoped audit warrants richer geometry.
