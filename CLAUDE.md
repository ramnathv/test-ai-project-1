# Focus Board

A minimal Pomodoro timer + task list. Deployed to GitHub Pages on every push to `main`.

## Conventions
- Plain HTML, CSS and JavaScript (ES modules). No build step, no npm, no frameworks.
- One feature per file: `timer.js` owns `<section id="timer">`, `tasks.js` owns `<section id="tasks">`.
  Don't edit another feature's file in the same PR.
- Feature styles go in `styles.css` under that feature's comment header.
- Features talk through DOM events on `document`, not imports. Current events:
  `focus-complete` (from `timer.js`, `detail: { endedAt }`) when a focus session runs to 0:00.
- Persist state with `localStorage`; no backend.
- Keep PRs small: one feature or fix per branch, merged into `main` by pull request.

## Run locally
Open `index.html` via any static server, e.g. `python3 -m http.server`.
