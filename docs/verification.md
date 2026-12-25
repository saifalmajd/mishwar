# Local browser checks

## Before and after

| View | Original | Updated |
| --- | --- | --- |
| First visit and menu | ![Original welcome](screenshots/before-menu.png) | ![Updated menu after skipping the flyover](screenshots/after-menu.png) |
| Old town drive, same spawn | ![Original High](screenshots/before-drive.png) | ![Updated Medium](screenshots/after-drive.png) |

[Sea approach](screenshots/seaIntro.png) · [Drive on High](screenshots/highDrive.png) · [Cockpit](screenshots/cockpit.png) · [Landmark card](screenshots/omari.png) · [Night photography](screenshots/night.png) · [Portrait tour](screenshots/phoneTour.png)

## Frame rate

Playwright drove installed Chrome in headless mode on macOS, with a local Python HTTP server. Each sample counted requestAnimationFrame callbacks over four seconds of active rendering after startup. The desktop comparison used the same camera at the opening intersection. Traffic and pedestrians vary between runs. High uses a revised post-processing pipeline, including single-sample rendering in the composer.

| Run | Viewport | Setting | Mean FPS |
| --- | --- | --- | ---: |
| Original stationary | 1280 × 800 | High | 54.7 |
| Updated stationary | 1280 × 800 | High | 60.0 |
| Updated cruise | 1280 × 800 | High | 60.0 |
| Updated stationary | 1280 × 800 | Medium | 60.1 |
| Touch emulation, stationary | 390 × 844 | Low | 60.1 |

These are short samples on one computer. Touch emulation uses the computer's GPU. The 30 FPS target on physical mid-range phones remains unverified.

## Interaction checks

- Launched Drive, Walk, Free Fly and Guided Tour in Chrome. Switched back to Drive from the port. Checked keyboard acceleration, cruise, cockpit, pause and resume. Started a taxi pickup and generated checkpoints for all five scenic drives. Full route completion was not tested.
- Used drag, right-drag, wheel, double-click, hover and landmark selection. Searched for Omari in English and Al-Qissariya in Arabic. Opened the map via the minimap.
- In touch emulation with reduced motion, manually advanced through all eight guided captions and checked their source domains. Sent touch drag and pinch events. Changed time and field of view, downloaded a 390 × 844 PNG, and reloaded to verify all eight stamps persisted.
- Checked daytime, sunset and night. No page exceptions or console errors were recorded during the final desktop and touch runs. The final desktop run loaded Three.js from jsDelivr. Some checks, including touch, served the same pinned Three.js release from a local test cache after a CDN timeout.
- The city is procedural. Reflections use environment maps. Traffic follows road edges and yields locally, without full intersection simulation. Audio is synthesized with stereo positioning and distance attenuation. Device speakers, extended sessions, Safari and physical phone performance were not verified.
