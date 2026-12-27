# Top-Level Independent Review — Go-Kart Game
For Aman. 27 Dec 2026, ~16:35 IST. Reviewer independent of builders.
Evidence: shot-driving.png / shot-cockpit.png (latest), rebuild/ shots,
hero/hero-preview.png, reference/kartkraft1.jpg, REVIEW.md–REVIEW7.md,
PHYSICS_QA.md, STACK.md, REBUILD_PLAN.md, kerbside/kerbside-source/,
realistic-karting-prompt.md. No game code edited.

## Verdict
**Realism: 5.5/10 overall (KartKraft = 10). NOT satisfied. Do not ship,
do not send link to Vatsal yet.**
- Shipped build (index.html): chase ~6, cockpit ~4.5
- rebuild/ build: ~4.5 — a regression, emptier than shipped
- hero/ kart alone: ~6.5 — best single asset, still stylized
REVIEW7's 6.6 was generous and is already stale; latest cockpit frame is
crashed into the tyre wall at 0 km/h, OFF-TRACK. A reviewer frame that
fails QA cannot support a rising score.

## Who/what is working right
1. **Reviewer loop** — REVIEW 3.5→6.6 with specific, honest defects.
   Best-run part of the project. It correctly named driver scale,
   sculpted kart, environment light, post as the remaining points.
2. **Physics QA** — real numbers (0–50 ~2.7s, top ~85, brake ~25m),
   found dt slow-mo, AI-on-rails, drift gaps. P1s reportedly fixed.
3. **Stack evaluation** — STACK.md/REBUILD_PLAN.md are correct:
   Three.js WebGL2 is right for a playable link; C++/Godot/Unity/Unreal
   buy nothing in a browser on this GPU-less VM. Bottleneck is assets.
4. **Reference discipline** — KartKraft shots + YouTube notes exist and
   are the right target (low wide chase, cockpit dash, overcast grade).
5. **Hero kart direction** — hero/ proportions, bumper, exhaust,
   radiator, livery are closer to reference than anything in-game.

## Who/what is working wrong
1. **Builders patched primitives for hours** (25+ patch_*.py files)
   instead of modelling hero kart/driver in Blender first, as the
   prompt's stage 3 requires. Result: rectangular torso driver,
   egg helmet, tube arms, slab radiator — defects no patch fixes.
2. **Three parallel builds, none integrated**: shipped index.html,
   rebuild/ (emptier, brown track, sparse trees, toy karts), hero/
   (not in any game). Effort split three ways; Aman sees the worst
   confusion, not the best asset. One build must be declared canonical.
3. **Screenshot QA is broken**: cockpit shots in both builds show the
   kart off-track/into tyre wall. Harness drives blind; frames are
   then reviewed as if representative. Fix harness to a fixed on-track
   pose before trusting any score.
4. **Colour/grade regressed**: neon-green trees/grass, saturated blue
   sky — opposite of YouTube notes (overcast, muted, desaturated).
   Asset downloads (assets-big 654MB, assets-real 184MB) are hoarding,
   not integration; most never appear in a frame.
5. **Score inflation / stopping early**: 5.5/10 was presented for
   approval despite "don't stop until good." Scores rose +0.3/round
   for glitch removal, not realism. Aman had to correct this twice.
6. **Kerbside not yet used**: the provided realistic source (kart.glb
   4.4MB, world.glb 7.1MB, Blender kart/world/track, sim.js, build.mjs
   single-file bundler) sat unzipped only. It is the strongest base
   available and should have been evaluated first on arrival.

## What's actually wrong in the latest frames
- Driver too small, boxy torso, no shoulders/arms-to-wheel, helmet
  reads as toy. Reference driver dominates frame.
- Cockpit: cannon-tube forearms, blob leg, grey wheel slab, fake
  hoop, sidepod bathtubs. No gloves gripping, no pedals.
- Trees: neon cut-outs, no internal light; grass flat; fence diamond
  oversized; tyre wall = uniform donuts; no cars/people/paddock depth.
- Lighting flat: no AO in recesses, no warm/cool split, no DOF/motion
  blur, black-crush vs pale grass.
- Hero preview flaws: mirrored livery text ("02"), slab radiator,
  stylized shading — fix before integration, don't ship as-is.

## Where to improve — in order
1. **Adopt Kerbside as canonical base** (or prove in one screenshot
   round why not). Follow realistic-karting-prompt.md stages in order;
   screenshot + self-review each stage, no stage done from code.
2. **Kill two of three builds.** One canonical game; hero kart merged
   into it; rebuild/ either becomes it or is deleted.
3. **Driver first**: correct scale/anatomy, suit/helmet textures,
   arms IK to wheel. This alone is worth ~1 point.
4. **Grade to reference**: overcast HDRI, desaturate 20–30%, ACES,
   AO/baked shadows, bloom/vignette/grain, motion blur.
5. **Environment density**: lit tree line, grass tufts/soil edge,
   worn kerbs, varied tyre stacks, fence at real scale, paddock cars/
   people/tents behind fence.
6. **Physics proof**: prompt stage 9 — headless AI race finishes clean,
   simulated keyboard player completes laps, 60fps target with
   auto-resolution. Report numbers, not adjectives.
7. **Honest ceiling**: browser Three.js with modelled PBR assets can
   plausibly reach ~8/10 vs KartKraft; literal 10/10 = KartKraft
   screenshot is not credible. Aim 8+, call it what it is.

## Bottom line for Aman
Team is working hard, reviewer/QA/stack people are right, builders
took the wrong route (patching toys + splitting builds). Kerbside +
hero kart + one canonical build is the fastest path up. Next report
should be one screenshot pair from that build, scored harshly.
