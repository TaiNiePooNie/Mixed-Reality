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
| 1 | Quest 3 tester confirmed live effects and trigger cycling after v0.1.2. Both eyes see the card image. Moving a hand in front of or behind the card produces the same filtering. | v0.2.1 adds per-eye orientation controls after a report of reversed motion during head turns and tilts. Verify that both views move together using the split aperture, then check alignment up close. Foreground occlusion is open. |
| 2 | Exported 13 evaluated card meshes with Blender 5.3, preserving the original 32 mm body width and 3.2 mm thickness in the GLB. v0.1.3 draws the body, bevels, switches, markings and filter aperture at the existing 20 cm play scale. | Check the profile and controls on Quest. Full Blender compositor and material parity remains open. |

| 3 | Unlimited repeated draws, controller and tracked-hand pickup, distance catch, handoff, tracked release velocity, wall and floor collisions, tabletop support and return. Software checked handoff, reset, release velocity and settling. | Confirm tracking, hand feel, and actual room plane availability on Quest 3. |
| 4 | Per-eye depth-ordered filter stacking, tracked and room occlusion, optional browser live depth, and independent card settings. Tap cycles. Hold opens settings. Calibration includes orientation and zoom. | Run physical alignment and occlusion checks, including a hand crossing in front of two intersecting cards. |
| 5 | Presets 001–006 ship with independent variants, controls, labels and painted accents. Desktop exercised each preset and both settings. | Compare the variants against real room lighting. |
| 6 | Presets 007–012 complete the deck. Desktop exercised all twelve, mixed stacks and duplicate settings. | Tune defaults and color/detail in an actual headset. |
| 7 | Visual catch cues, press progress, spatial sounds, haptics, and comfort settings. Renderer culls offscreen cards, shares one mesh, reuses eye buffers and reports frame intervals, CPU work and peak card count on session exit. | Measure sustained headset frame timing, actual haptics, and comfort under dense stacks. |
| 8 | Versioned static build for GitHub Pages. Browser checks cover fresh launch, permission recovery, mocked two-eye play, calibration and session exit. | Run the full draw–configure–stack–throw–retrieve checklist on a physical Quest 3. |

## Quest acceptance

- Run calibration with a doorframe, then turn and tilt your head and repeat the check closer up. Note the reported camera source.
- In a fresh session draw two copies of one filter and a different filter. Give the copies visibly different settings. Overlap and cross them and check the stack order separately in each eye.
- Pass a controller and bare hand in front of a card. Throw cards, let them settle on detected surfaces and re-grab. Repeat after temporarily losing tracking.
- Repeat muted and with reduced motion. Exit and record the headset/browser versions, available depth and room surfaces, peak count and frame intervals. Simulated timings use software rendering and cannot qualify the headset.

[Original card geometry](assets/PASSTHRU-001.glb) · [Comparison views and headset check](README.md)
