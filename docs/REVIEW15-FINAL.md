# Go-Kart Game — Final Realism Note (REVIEW15-FINAL, Kerbside stage 9)

**Final score: 8.3 / 10, where 10/10 = `reference/kartkraft1.jpg`
itself. That score was earned and reviewed at stage 8 (REVIEW14).
Stage 9 is an unreviewed material fix on top of it — no new score is
claimed for it. Honest ceiling for this build line: ~8.4/10, and only
with correct execution of the expensive fixes REVIEW14 listed
(driver/helmet material, thin-shell seat, cockpit completion, post).
No further stages planned; this is the wrap-up.**
Date: 27 Dec 2026. No new material work in this note.

## What stage 9 changed (unreviewed)

Material-only pass, no grade/framing change, targeted at the two
cockpit tells REVIEW14 flagged and stages 7–8 had failed to reach:

- Silver nose-fairing lettering fragments ("…3…", "…O…") identified
  at source (body mesh / paint material / nose-cone loft, livery-atlas
  UV region) and removed: the paint shader remaps nose UVs to a clean
  livery strip, keeping team colour/chevron/black bands. No sponsor
  text on the nose now, by design; the chevron band runs straight
  across.
- The two white "bollard" forms flanking the dash identified as boot
  uppers (driver mesh / boot material), not dash posts. Boots are now
  charcoal with toe/sole/strap/scuff detail. They still read as dark
  posts either side of the dash — correct geometry, darker material.
- Thighs darkened (overlay suit + cloth leg darkening); still
  blue-grey columns in the centre of the cockpit, just darker.
- Driver suit env down, back vent-mesh panel + hem dirt; gloves
  darker leather with crease/seam shaders; seat shell/insert darker
  with weave/stitch shaders; tank darker, dash housing matte, dash
  glass roughness up.

Stage 9 frames `kerbside/kerbside-source/out/stage9-{cockpit,chase,
pack}.png` (errors [], 568/584/691 draw calls, 1.89/1.90/2.13M tris)
show no regression vs stage 8: same framing, pack composition, sky
and grade; the nose lettering is gone and the boot/thigh forms are
darker. That is a no-regression check, not a scored review — hence
the score stays at REVIEW14's 8.3 rather than creeping up unreviewed.

## Physics (unchanged, `node src/test.mjs`)

Race 125: 0–60 km/h 3.75 s, vmax 107 km/h, max 1.68 g, AI 3 laps all
finish at levels 0–2, 0.0% off-track. Rental: vmax 71 km/h, 1.24 g,
clean.

## Remaining tells (why this is 8.3, not KartKraft)

From REVIEW14, still true after stage 9 except where noted:

1. **Driver + helmet material** — suit still reads as halftone dot
   print, not fabric weave; shoulder patches blurred, arms dark tubes
   with unreadable elbows. Helmet rear panel carries barcode-like
   striping instead of painted panels; no visor hardware, vents,
   seated decals or clearcoat reflections. Doubled in the pack frame,
   where rivals share the same flaws.
2. **Seat is upholstery, not a shell** — grey shaped seat with thick
   cushion volume, rounded "ear" bolsters and a top-roll bar; the
   reference is a thin, pale, hard shell with visible stays. Still a
   stop darker than reference. Exhaust reads as a two-tone sausage;
   chain/sprocket/brake detail not legible at chase distance.
3. **Cockpit** — stage 9 fixed the nose lettering and darkened
   boots/thighs, but gloves are still stitched mittens with merging
   thumbs and no contact shadow on the rim, the dash still floats
   with no legible bracket/cable, pedals/tie-rods are not readable,
   and front tyres show the radial-stripe inner sidewall pattern.
4. **Post + ghosting** — translucent ghost/double-image halo around
   helmet, shoulders, arms and seat edges, unchanged for several
   stages; still the single most "game screenshot" artefact. No real
   DOF, speed motion blur, vignette or grain; cones/kerbs/trees stay
   pin-sharp to the horizon at 50 km/h. Blue overshoot on
   radiator/legs/trees.
5. **Environment** — people are tiny stiff figures, the paddock car a
   flat silhouette, trees repetitive cut-outs with limited internal
   light/shadow and species variation.

## Bottom line

8.3/10 reviewed (stage 8), stage 9 a small unreviewed material fix
with no regression in its screenshots, ceiling ~8.4/10 without
properly redoing driver/helmet, seat shell, cockpit and post. The
game composes like the reference (true alongside pack frame, bumper
and "7" plate whole, reference-blue sky) and the physics/AI proof is
clean, but the close-up material layer is "more detailed game", not
photographic. Shipped as-is: playable build at
https://kerbside-karting.vercel.app, source at
https://github.com/amanunreal/go-kart.
