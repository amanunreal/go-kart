# Prompt: make the go-karting game realistic

You are improving a 3D go-karting game. The goal is that a screenshot could be mistaken for a modern karting simulator, and that the kart drives like a real one. Work in the order below. After every stage, render or screenshot the result, look at the image yourself, list what looks wrong next to the reference, and fix it before you move on. Do not call a stage done from reading code.

## 1. Study references first
- Find onboard and trackside footage of a karting simulator such as KartKraft. Take 4 or more screenshots.
- Write down what makes them look real: camera height, horizon position, arms and gloves on the wheel, worn asphalt, kerb wear, tyre walls, tree line, light, motion blur.
- Use them for reference only. Make original branding, liveries and track.

## 2. Use real dimensions, in metres
- Kart: wheelbase 1.05, front tyre diameter about 0.26, rear about 0.28, rear tyre width about 0.20, overall width about 1.4. Driver's eye about 0.9 above the ground.
- Track: 9 wide, 700 to 1,000 long, a mix of hairpins, fast bends and one long straight. Tightest radius about 8. Add gentle height changes.
- Keep one track definition file. The 3D scene, physics, AI and mini-map must all read from it.

## 3. Model the kart in Blender with real parts
- Tube chassis, floor tray, axle, brake disc, chain, engine with cooling fins, exhaust, radiator, seat, pedals, fuel tank, steering column, nose, front panel, side pods, rear bumper.
- Driver with suit, helmet, visor and gloves gripping the wheel. Arms must follow the wheel with two-bone inverse kinematics.
- Round every edge. Bake ambient occlusion. Use physically based materials: rubber, bare metal, clear-coated paint, cloth.
- Put a live display on the steering wheel.

## 4. Make surfaces look used
- Asphalt: fine stone texture with a normal map, a larger layer of cracks, seams and patches, and a dark rubbered racing line that follows the actual racing line.
- Grass: a tileable turf texture rendered from real blade geometry, colour variation at several scales, bare soil at the track edge, and 3D tufts near the camera.
- Kerbs: raised, ribbed, red and white, with tyre marks.
- Trees: model them with real leaves, render them to sprites, and place a dense tree line. Never use cones or spheres.
- Fill the background: tyre walls, fence, boards, grandstand with people, pit building, light poles, flags, cones.

## 5. Light and camera
- One sun plus a sky image that lights the scene. The sun in the sky must match the direction of the shadows.
- One large static shadow map for scenery and one small sharp map that follows the karts.
- Filmic tone mapping, light bloom, slight vignette and grain. Motion blur from camera movement, with the karts kept sharp.
- Default to a low cockpit view with the wheel, arms and front tyres visible. Also add chase, nose and trackside cameras.

## 6. Physics (this matters as much as graphics)
- Simulate four tyres at 240 steps per second. Each tyre has a grip curve that peaks and then falls, with sideways and forward slip combined.
- Include weight transfer, a solid rear axle, inside rear wheel lift when steering, engine power curve, clutch, drag, rear brake and slipstream.
- Different grip and drag for asphalt, kerb and grass.
- Check against real numbers. For a 125cc kart: 0 to 60 km/h in about 4 seconds, about 105 km/h top speed on a short track, about 1.7 g in corners.
- Keyboard keys are on or off, so smooth the steering and add optional driving aids. Without this the kart will spin.

## 7. Opponents
- Compute a racing line and a target speed for every metre from grip and braking.
- AI karts must use the same physics as the player, and must look for a side to overtake.

## 8. Effects and sound
- Tyre smoke, dust, skid marks, kerb vibration, cones that fall over.
- Engine sound that follows rpm and throttle, tyre squeal that follows slip, wind that follows speed.

## 9. Prove it works
- Run the physics without graphics: AI races must finish with no spins or karts leaving the track.
- Run a simulated keyboard player with human reaction delay. It must complete clean laps with aids on.
- Play one full race from menu to results with real key presses and no errors.
- Test on a real graphics card and aim for 60 frames per second. Lower the resolution automatically if it is slower.

## Report
For each stage show a before and after image, say what you measured, and say plainly what is still not good.
