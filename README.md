<div align="center">

# مشوار · Mishwar

**Drive, walk, or fly through a remembered Gaza City — from the fishing port to the old town.**

*جولة في شوارع غزة كما كانت، من ميناء الصيّادين إلى أزقّة البلدة القديمة.*

[![Three.js](https://img.shields.io/badge/Three.js-r170-000000?logo=threedotjs&logoColor=white)](https://threejs.org/)
[![OpenStreetMap](https://img.shields.io/badge/Map-OpenStreetMap-7EBC6F?logo=openstreetmap&logoColor=white)](https://www.openstreetmap.org/copyright)
[![Arabic & English](https://img.shields.io/badge/Lang-العربية%20%7C%20English-e6b566)](./js/i18n.js)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.md)

[Live Demo](https://mishwar-rouge.vercel.app/) · [Contributing](./CONTRIBUTING.md) · [Sources & Credits](./CREDITS.md) · [Before & After](./docs/verification.md)

</div>

![Gaza City with the Arabic travel menu](docs/screenshots/after-menu.png)

---

## ✨ Highlights

- **Classic 80s/90s Mercedes-Benz W124 Hero Car** — steel blue-grey metallic clearcoat, upright chrome 5-slat grille, 3-pointed hood star, sculpted wrap-around bumpers, fluted glass headlights, ribbed taillights, sunroof, walnut interior accents, and a cinematic opening showroom orbit.
- **Turbo Boost & Visceral Audio** — hold **`Shift`** (or tap **`⚡`**) for turbo boost with exhaust flames, camera FOV punch, and real-time boost gauge. Synthesized **inline-6 engine**, metallic gated **`snick-clack`** gear shifts, rhythmic **stututu** blow-off flutter, overrun exhaust pops, and periodic distant Gaza sky flyovers (reconnaissance drone & jet ambience).
- **Live Online Radio & Overhauled Oud Music** — stream live Palestinian & Arabic stations (Gaza Radio 106.3 FM, Ajyal, Raya FM, Radio alHara, Fairuz, Umm Kulthum, Tarab, Quran Radio) from **Settings → Radio**, or toggle the built-in double-course Arabic **oud** music playing Maqam Hijaz & Nahawand phrases with **`N`**.
- **Top Graphics & Smooth Day-to-Night Cycle** — defaults to **Ultra** graphics (4096px shadows, GTAO ambient occlusion, bloom) starting in the morning and smoothly cycling through golden sunset into night.
- **Clean, Playful Driving** — buildings cleared off road asphalt, smooth wall deflection so you never get stuck, non-stopping traffic bumps, and a playful 3-strike pedestrian warning before returning to the lobby.
- **Explore All 16 Landmarks** — drive, walk, free-fly, or take a guided tour across Gaza's historic sites with bilingual cards and a local passport.
- **Arabic-First & Non-Pausing Settings** — starts in Arabic (`ar`) with one-tap English switch (`EN`). Opening **Settings** keeps the game running live so you can change radio, camera, time, or graphics on the fly.

## 🚀 Run Locally

Zero build step. Run any static HTTP server from the repository root:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open [http://localhost:8000](http://localhost:8000) in a WebGL 2 browser.

## 🎮 Controls

| Action | Keyboard | Touch / HUD |
| --- | --- | --- |
| **Drive / Move** | `W` `A` `S` `D` or Arrows | On-screen buttons |
| **Turbo Boost** | Hold `Shift` | `⚡` button |
| **Handbrake** | `Space` | Brake button |
| **Shift Up / Down** | `E` / `Q` | Small `↑` / `↓` buttons |
| **Auto / Manual Gearbox** | `V` | Settings → Controls |
| **Camera View** | `C` | Camera button |
| **Drag to Look** | Mouse drag (auto-returns when driving) | Touch drag |
| **Horn** | `H` | Horn button |
| **Built-in Oud Music** | `N` | Music button |
| **Full Map** | `M` | Map button / tap minimap |
| **Places Passport** | `B` | Pin button |
| **Photo Mode** | `G` | Settings → Actions |
| **Taxi Shift / Auto Cruise** | `J` / `F` | Settings → Actions |
| **Time of Day / Graphics** | `T` / `X` | Settings |
| **Reset to Road** | `R` | Settings → Actions |
| **Pause / Settings** | `Esc` / `P` | Pause / Settings buttons |

## 🤝 Contributing

Contributions are warmly welcomed! Whether you want to improve 3D models, add landmarks, refine Arabic/English translations, fix audio/UI bugs, or add live radio stations:

1. Read [CONTRIBUTING.md](./CONTRIBUTING.md)
2. Open an issue or pull request at [github.com/saifalmajd/mishwar](https://github.com/saifalmajd/mishwar)

## 👤 Creator

Built by **Saif Almajd**
- GitHub: [@saifalmajd](https://github.com/saifalmajd)
- LinkedIn: [linkedin.com/in/saif-almajd](https://www.linkedin.com/in/saif-almajd/)

## 🙏 Data & Attribution

- Maps © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL).
- Built with [Three.js r170](https://github.com/mrdoob/three.js/tree/r170) (MIT).
- Full sources and historical reading list in [CREDITS.md](./CREDITS.md).

> *This project is an artistic tribute and should not be used for navigation or as a dated architectural survey.*
