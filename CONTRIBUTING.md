# Contributing to Mishwar · المساهمة في مشوار

Thank you for wanting to help improve **Mishwar**! Every bug report, idea, sound tweak, translation fix, and pull request is welcome.

## Getting Started

1. Fork [github.com/saifalmajd/mishwar](https://github.com/saifalmajd/mishwar) and clone your fork:
   ```bash
   git clone https://github.com/<your-username>/mishwar.git
   cd mishwar
   ```
2. Run locally (no build step or `npm install` needed):
   ```bash
   python3 -m http.server 8000 --bind 127.0.0.1
   ```
3. Open [http://localhost:8000](http://localhost:8000) in a WebGL 2 browser.

## Ideas Where You Can Help

- **3D Vehicles & Graphics** — improving the procedural W124 Mercedes or contributing a clean, optimized CC-licensed `.glb` model.
- **Landmarks & Stories** — refining building geometry, street details, and bilingual historical notes in `places.json` and `js/landmarks.js`.
- **Audio & Radio** — improving engine/gearbox/oud synthesis in `js/audio.js` or proposing reliable HTTPS live streams in `js/radio.js`.
- **Performance & Mobile UX** — optimizing draw calls, touch controls, and responsive layouts.
- **Translations** — polishing Arabic (`ar`, default) and English (`en`) copy in `js/i18n.js`.

## Before Opening a Pull Request

- Keep changes focused and clean; follow the existing vanilla ES module style (no bundler required).
- Check syntax on any modified JS files:
  ```bash
  node --check js/<file>.js
  ```
- Test in the browser on both desktop and mobile viewport sizes if you touch UI or rendering.
- Preserve [OpenStreetMap attribution](https://www.openstreetmap.org/copyright) (ODbL) and credit any external assets in `CREDITS.md`.

## Reporting Bugs or Ideas

Use the issue templates in `.github/ISSUE_TEMPLATE/` and include your browser, device, and a screenshot or short description if possible.

