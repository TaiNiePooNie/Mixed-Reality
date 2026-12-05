# Passthrough cards · delivery plan

Deliver a static WebXR app for GitHub Pages, tested in Meta Quest Browser on Quest 3. Players draw physical filter cards from an inventory. Looking through a card changes the appearance of the room inside its aperture. Moving it aside reveals the room immediately. Placed cards keep working.

## Session batches

| Batch | Phase | Deliverable and exit check |
|---|---|---|
| Planning | 0 · Brief | Standing rules, current focus, preset catalog and acceptance gates. Verify coverage against the brief. |
| Feasibility | 1 · Live room image | From a secure Pages project URL, probe an immersive AR session for authorized per-view camera image access. Record browser/OS versions, permissions and denial behavior. Demonstrate a moving real object filtered inside a handheld aperture in both eyes. Verify alignment while turning the head. If camera samples are unavailable, record the blocker before committing to a different delivery platform. |
| Feasibility | 2 · Reference card | Inspect the supplied PASSTHRU_EINK_v1.blend geometry, bevel, markings, materials and variant controls. Capture comparison views. Port one labeled E-INK card with its reference variations and choose natural defaults against bright, dim and textured scenes. Compare framing and tone with the Blender reference. |
| Playable loop | 3 · Inventory and handling | Draw repeated copies of any preset without a fixed inventory quota. Support hands and controllers, near grab, magnetic distance grab, handoff, release, throw and re-grab. Verify velocity on throw, collisions and settling on supported surfaces, stable placement during the session, tracking loss and clean removal. |
| Playable loop | 4 · Optics and controls | Apply filters only to visible card apertures, independently per eye. Compose overlapping cards from farthest to nearest along the view ray with stable ordering for ties. Verify partial overlap, separated cards, crossing depth and edge-on views. Short press cycles variants. Long press toggles the card’s configure panel exactly once and consumes the short press. Provide bounded sliders and reset-to-default per instance. Exercise extremes, repeated toggles and two copies with different settings. |
| Preset production | 5 · First deck | Complete 001–006 using the catalog below. Compare every variation on the same scenes. Verify labels, distinct bevels, paint wear and readable effects at default settings. |
| Preset production | 6 · Full deck | Complete 007–012. Verify all twelve in inventory, mixed stacks, duplicate cards and independent slider settings. Record approved defaults and bounds alongside preset definitions. |
| Finish and release | 7 · Interaction polish and budgets | Tune inventory draw, magnetic catch and variant transitions in headset. Keep the active aperture clear during configuration. Profile representative single cards, dense overlaps and repeated draw/remove cycles. Share resources and cull offscreen work. Record card counts, peak memory behavior and frame timing against the selected refresh interval. |
| Finish and release | 8 · Pages acceptance | Verify asset paths under the repository subpath, fresh launch, permission recovery, session exit/re-entry and the full draw–configure–stack–throw–retrieve loop on Quest 3. Record the tested URL, revision, headset/browser versions, frame measurements and remaining limitations. |

## Interaction feedback

- **Phase 3 · Draw and catch.** On the first draw, show a dismissible pinch or trigger hint beside the inventory slot. Highlight the bevel of the card targeted for magnetic grab. Give the draw a short paper shuffle, then play a dry snap at the hand when the catch completes. Pulse the receiving controller once on catch or handoff when vibration is available.
- **Phase 4 · Cycle and configure.** A tap produces one quiet tick and updates the variant label. During a hold, fill a small ring around the button. Confirm the panel toggle with a distinct click and pulse. Releasing early or losing tracking clears the ring. Keep the label and panel state readable with sound muted and during bare-hand use.
- **Phase 7 · Tune and stress-test.** Localize landing sounds at the point of impact and scale their volume with impact speed. Drop a handful of cards together and verify that resting contacts stay quiet, simultaneous sounds stay bounded and frame timing holds. Provide volume, mute, vibration intensity down to zero and reduced motion in inventory settings.
- **Phase 8 · First-use acceptance.** Start fresh on Quest 3, draw a card, find both button actions, layer a second card and retrieve a throw using the in-app cues alone. Repeat with bare hands, muted audio and reduced motion. Verify each catch, handoff and button action gives one confirmation, and only the intended controller vibrates.

## Preset catalog

Print the exact ID and name on each card. Use a distinct bevel palette and a scrubbed, flaking painted finish around a clear aperture. The following art directions and controls are starting points for headset tuning. Each preset ships with several selectable variations and a usable default.

| ID | Printed name | Variations to explore | Bevel direction | Slider candidates |
|---|---|---|---|---|
| PASSTHRU-001 | E-INK | Match supplied Blender variations | Match reference | Contrast, tone threshold |
| PASSTHRU-002 | ASCII | Sparse glyphs, dense type, inverted type | Amber / charcoal | Cell size, contrast |
| PASSTHRU-003 | GLITCH | Channel split, scan tears, block drift | Magenta / cyan | Offset, drift rate |
| PASSTHRU-004 | CRT & VHS | Shadow mask, tape bleed, tracking wobble | Plum / warm gray | Scanline depth, bleed |
| PASSTHRU-005 | GAME BOY | Pea green, pale LCD, inverted LCD | Olive / cream | Pixel size, tone bias |
| PASSTHRU-006 | THERMAL VISION | Iron, white-hot, cool gradient | Copper / indigo | Palette range, contrast |
| PASSTHRU-007 | RISOPRINT / HALFTONE | Two inks, dot screen, misregistration | Coral / teal | Screen pitch, ink offset |
| PASSTHRU-008 | MANGA / INK LINEART | Fine pen, heavy brush, screentone | Vermilion / ivory | Line weight, threshold |
| PASSTHRU-009 | BLUEPRINT / CAD | Cyan drafting, inverse print, contour grid | Cobalt / ice | Edge gain, grid spacing |
| PASSTHRU-010 | NIGHT VISION | Green phosphor, monochrome gain, grain | Moss / gunmetal | Gain, grain amount |
| PASSTHRU-011 | KALEIDOSCOPE / PRISM | Mirror facets, radial repeat, spectral split | Violet / opal | Segment count, split |
| PASSTHRU-012 | X-RAY SCANNER | Negative, luminous contours, density bands | Steel / turquoise | Edge gain, density bias |

Thermal, night vision and X-ray appearances derive from visible camera imagery. Tune each slider’s legal range against motion and both eyes, including repeated filter passes. Display labels as `PASSTHRU-001 // E-INK` and use the same format throughout.

## Phase record

| Phase | Result | Next |
|---|---|---|
| 0 | Workflow and plan reviewed against all twelve requested cards, interaction rules, audio and haptic cues, first-use guidance, visual direction and Quest 3 acceptance criteria. | Phase 1 in the first implementation session. |
| 1 | **Blocked on tested configuration.** v0.1.1 on Quest 3, OculusBrowser 158.0.0.21.14.1127498738. The environment camera request returned OverconstrainedError. Immersive AR started and tracked the controller. WebXR omitted camera-access and supplied zero per-eye textures. The tester saw only the bezel. | v0.1.2 retries device selection after site consent. Verify the selected camera shows the room. Moving-object filtering and stereo alignment remain unverified. A similar permission issue is under investigation on Browser 150. [Meta investigation](https://developers.meta.com/vr/support/investigations/1557993751977106/) |
| 2 | Recovered the square light-metal face, angled lower-right aperture, round button and power/inverse/mode markings from the thumbnail and datablocks. Rebuilt the face with a 20 cm test width. The paper default resolved two tones in the bright and dim center samples and three on the textured sample. Simulated permission denial exposed the error and allowed retry. | Confirm absolute scale, bevel profile, full compositor mode mapping and appearance in a compatible Blender reader. Verify the physical headset loop. |

The original is a Zstandard-compressed Blender 5.3 file (header `BLENDER17-01v0503`); the installed Blender 4.3.2 cannot render it. Read-only inspection recovered the saved preview, brushed-steel material, E-Ink_Manual group and its two linear ramps (white to black at 0–0.287009, black to white at 0.637463–0.957704). The web tones include both ramp ranges and an independently tuned paper default. [Comparison views and headset check](README.md)
