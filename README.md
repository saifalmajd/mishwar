# Mishwar · مشوار

Drive, walk or fly through a remembered Gaza City, from the fishing port to the old town.

جولة في غزة كما كانت، من ميناء الصيّادين إلى أزقّة البلدة القديمة. اختر القيادة أو المشي أو الطيران الحر أو جولة بصحبة دليل.

[Existing public version](https://mishwar-rouge.vercel.app/) · [Before and after](docs/verification.md) · [Sources and credits](CREDITS.md)

![Gaza City at golden hour, with the Arabic travel menu](docs/screenshots/after-menu.png)

## Run locally

From the repository root, run

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://localhost:8000). Use a WebGL 2 browser with internet access for Three.js 0.170 and its addons. No build step. The game starts in Arabic. **EN** switches to English and **عربي** switches back.

## Explore

Select a mode in the opening menu or use the selector beside Pause at any time. The opening flight can be skipped. The system’s reduced-motion preference skips the flight, driving reveal and camera flights and disables camera shake.

| Action | Mouse or touch | Keyboard |
| --- | --- | --- |
| Drive, Walk, Free Fly, Guided Tour | Mode menu | 1, 2, 3, 4 |
| Move | On-screen direction buttons on touch devices | WASD |
| Look or orbit | Drag | Arrows, or Shift + arrows in Drive |
| Zoom | Wheel or pinch | + / − |
| Pan into Free Fly | Right-drag or two-finger drag | Shift + arrows while exploring |
| Fly to a point | Double-click or double-tap | Enter at screen centre |
| Climb or descend in Free Fly | Small up and down buttons | E / Q |
| Explore a landmark | Hover for the name, click or tap to visit | B, type an Arabic or English name, Enter |
| View passport | Pin icon | B |
| Open map | Tap minimap, then select a road or landmark. Tap a minimap landmark directly to visit | M |
| Guided Tour | Previous, Hold, Continue, Next | Left / right arrows, Tab and Enter |
| Photo mode | Still camera, time and field-of-view sliders, Save PNG | G, Tab, arrows and Enter |
| Pause or return | Pause button or close panel | Esc |

The tour visits eight stops. Open the other language inside a card to read its translation. Passport stamps for all 16 places, language and settings are stored locally in the current browser and origin. Switching back to Drive from exploration places the car on a nearby road. Photo mode holds the clock and saves the rendered view without the interface.

## Drive

- **WASD or arrows** steer, accelerate and brake. Hold reverse after stopping. **Space** applies the handbrake. **R** returns to the road.
- **V** switches manual and automatic. **E / Q** shift up and down. Desktop starts in manual and touch starts in automatic.
- **C** cycles chase, cockpit, overhead and distant chase views. **H** sounds the horn. **F** starts cruise and **J** starts taxi work. Scenic drives are available from the main menu.
- **T** jumps between daylight, sunset and night. A full cycle lasts about 24 minutes of active play. **N** toggles the existing music. Use the speaker or Settings for mute and volume.
- **X** cycles Low, Medium, High and Ultra. Touch starts on Low and desktop on Medium. High and Ultra enable ambient occlusion and bloom. Shadow and occlusion controls are also available separately.

## Scope

The road data and street names come from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL. [data/gaza.json](data/gaza.json) contains the original extract. [js/landmarks.js](js/landmarks.js) adds approximate landmark positions at runtime. Building heights, appearances, activities and some locations are interpretive. The game is a tribute and should not be used for navigation or as a dated architectural survey.
