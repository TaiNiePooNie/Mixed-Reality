# PASSTHRU-001 // E-INK

A controller-held WebXR camera probe for Meta Quest 3. The landing page uses synthetic lighting fixtures. The immersive card samples the camera texture supplied for each eye during that frame. Room images stay on the GPU. The controller trigger cycles tones.

The [Blender 5.3 export](assets/PASSTHRU-001.glb) contains the evaluated body, aperture, buttons, switch and markings. The app scales its 32 mm body to 20 cm and shades the aperture with the live E-INK effect.

## Quest check

1. Open the HTTPS project page in Quest Browser. Select **Enable headset camera**, then **Test room camera**. A shared environment feed can prove live filtering but leaves per-eye registration open. In the XR prompt, allow immersive mode and any camera permission offered. An open frame shows ordinary passthrough when per-eye pixels are unavailable. Exit XR to read the diagnostic.
2. Hold one tracked controller upright. Wave your free hand across the card edge. Check each eye separately, then turn your head and move the card aside. Look for an aligned moving hand through the filter and ordinary passthrough outside. Press the trigger to compare tones.
3. Exit immersive mode. Record the per-eye texture sizes or error, the browser and headset OS versions, and any offset, lag, missing eye or residual filtering. Texture availability alone leaves the alignment check open.

## Desktop comparison

Serve this directory with a static HTTP server. Compare Bright, Dim and Textured using the tone button. The neutral paper default lifts dim detail. Inverse flips those levels. Shadow and highlight isolate the two ramp ranges recovered from the Blender file. These isolated ramps approximate parts of its compositor graph.

[Blender saved view](reference/blender-preview.png) · [Default across fixtures](reference/desktop-comparison.png) · [Phase record](PLAN.md)
