# Passthru Cards

Twelve handheld filters for Meta Quest 3, with a desktop preview for layering effects and dialing in presets. [Open the app](https://tainiepoonie.github.io/Mixed-Reality/)

## In mixed reality

1. Open the app in Quest Browser. Select **Enable headset camera**, then **Enter mixed reality**. Allow the camera and immersive prompts. When the browser offers per-eye WebXR textures, the app uses those automatically.
2. Point and squeeze the trigger, or point and pinch, to draw a card. Draw more copies from the deck whenever you want. Click a thumbstick to reopen the deck with controllers. With hands, hold a pinch aimed into empty space.
3. Point at a loose card and squeeze the grip to catch it from a distance. Grip near a card to pick it up or take it from the other hand. Release while moving to throw. With bare hands, pinch to grab, transfer or catch. Let go to throw.
4. Tap the trigger while holding a card to change its variation. Hold the trigger to open or close its settings. With hands, use your free hand to pinch the button on the face of the card. Point into the settings panel to adjust or reset that copy. Bring two cards into overlap to layer their effects.

Use **Settings** for mute, volume, vibration and reduced motion. **Return loose cards** clears the scene of released cards. A card's settings can return that card to the deck.

## Eye alignment

Select **Calibrate eyes**. Close the eye named in the prompt and line up an edge across the clear and video halves. Move the thumbstick to translate the image, click it to change orientation, or hold grip and move it up or down for zoom. Align two landmarks at the same distance before saving each eye with the trigger. Then turn, tilt, and check a closer distance before saving. Calibration stays in the browser. **Reset alignment** restores the original settings.

A shared video feed can still show parallax up close. Tracked hand and controller shapes, detected room planes, and live depth data where the browser provides it let real foreground objects cover the virtual cards. Floor and tabletop placement depend on the scene information available to the session. The fallback floor is estimated when the browser supplies neither floor tracking nor a suitable plane.

## Desktop preview

Draw cards from the deck, drag them into overlap, and use the inspector to adjust each copy. The lighting menu switches among the synthetic studio, low light, and fine texture fixtures. Node dependencies are unnecessary. Serve the repository over HTTP for local preview, or use GitHub Pages for HTTPS headset access.

The original card body's 32 mm width and 3.2 mm thickness are preserved in the [Blender geometry](assets/PASSTHRU-001.glb). The app scales it to 20 cm for play. Thermal vision, night vision, and X-ray effects use visible-light imagery. [Project plan and test status](PLAN.md)
