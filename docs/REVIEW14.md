# Go-Kart Game — Realism Review (REVIEW14, Kerbside stage 8)

**Reviewer verdict: NOT SATISFIED yet — stages 7–8 together earn one
tenth, landing on the ~8.3 ceiling REVIEW13 named, and stage 8 alone
earns essentially nothing. The pack frame and camera pull-back are
real; the seat, helmet and cockpit are still half-value executions of
the same fixes, and the ghost halo is untouched.**
**Overall realism: 8.3 / 10, where 10/10 = `reference/kartkraft1.jpg`
itself** (REVIEW13 stage 6: 8.2, ceiling ~8.3. Stages 7–8: +0.1, at
ceiling again.)
Reviewed: `your_files/go-kart-game/stage8-chase.png` +
`stage8-cockpit.png` + `stage8-pack.png` vs
`reference/kartkraft1.jpg`, against REVIEW13.md (stage 6 frames and
stage 7 frames checked for delta; centre crops inspected). No game
files edited. Date: 27 Dec 2026.

## Honest summary

Same matched moment as stages 5–7 (Lap 2/3, 0:31.40, 50 km/h, P5/6),
now with a third pack frame. Measured delta matters here: stage 8 vs
stage 7 is 97.0% pixel-identical in chase, 81.1% in cockpit and 95.2%
in pack, with only 0.3–0.6% of pixels changing by >20/255 — stage 8
is a re-shoot of stage 7, not a new stage of work. All of the +0.1
below was banked in stage 7; vs stage 6, ~27% of chase pixels changed
by >20/255 (camera + seat + helmet), but only ~3% of cockpit pixels.
What actually changed since REVIEW13:

- **Pack frame + pull-back — REVIEW13 fix #5, landed, best gain.**
  The chase camera pulled back so the rear bumper and yellow "7"
  plate are whole in frame, and `stage8-pack.png` finally delivers
  the alongside composition the reference is built on: Moreau #23
  overlapping at the player's depth on the right, Okafor #11 ahead
  left, #44 and the pink-helmet kart further up the road, with
  distinct livery/suit/helmet colours per rival. This is the first
  frame that reads as a race rather than a solo kart with traffic.
  It also exposes the same flaws at rival scale: Moreau's helmet
  carries the same barcode striping, his seat is the same padded
  form, and his "23" back patch is half-hidden behind the seat.
- **Seat — REVIEW13 fix #2, attempted, still the wrong object.**
  The black louvre is gone, replaced by a grey shaped seat with side
  bolsters — directionally toward the reference's light-grey shell.
  But at crop distance it reads as a padded gaming/office chair:
  thick cushion volume, two rounded "ear" bolsters, a detached
  horizontal top-roll bar floating above it, a seam line and four
  rivet-like studs. The reference seat is a thin, pale, hard shell
  with visible stays; this is upholstery. It is also still mid-dark
  grey, a full stop darker than the reference. The exhaust slimmed
  and darkened further but now reads as a two-tone horizontal
  sausage (bright silver mid-section, dark ends) with no legible
  joint, silencer detail, chain or sprocket; the red brake block
  became a black/red block, still toy-like; the finned block right
  of the seat is still flat slats; the radiator top still picks up
  electric blue.
- **Driver + helmet — REVIEW13 fix #1, not done properly.** The suit
  still carries halftone dot print, not fabric weave; "HALDEN" and
  the "7" patch are crisp but shoulder patches are still blurred
  dashes, there are no seams or silhouette-breaking wrinkles, and
  arms are still dark tubes with unreadable elbows. The helmet got
  worse in kind: the smooth shell now has vertical grey barcode
  stripes across the white rear panel, which read as a vent grille
  or a rendering artefact, not paint. Still no visor hardware,
  vents, seated decals or clearcoat reflections (cf. reference
  helmet stickers, shell highlight, hardware at the rim).
- **Cockpit — REVIEW13 fix #3, essentially untouched.** Only ~3% of
  pixels changed vs stage 6 and none of it is the listed work: legs
  are still denim-blue, the two white rounded forms flanking the
  dash still read as bollards rather than shoes on pedals (no feet,
  pedals or tie-rods legible), gloves are still stitched mittens
  with merging thumbs and no knuckle segmentation or contact shadow
  on the rim, the dash still floats with no cable, nose-fairing
  lettering is still cropped fragments ("…3…", "…O…") over halftone
  red, and the front tyres still show the unrealistic radial-stripe
  inner sidewall pattern.
- **Post + environment — REVIEW13 fixes #4/#6, untouched.** The
  translucent ghost/double-image halo around helmet, shoulders,
  arms and seat edges is still present in chase and pack crops,
  unchanged for the fourth stage; it remains the single most
  "game screenshot" artefact in the frame. Still no DOF, speed
  motion blur, vignette or grain — cones, kerbs and trees stay
  pin-sharp to the horizon at 50 km/h. Sky stays reference-blue
  (stage 6's gain, held). People are still tiny stiff figures, the
  car a flat silhouette, trees repetitive cut-outs.

## Scores (10 = kartkraft1.jpg)

| Area | REVIEW13 | REVIEW14 | Why |
|---|---:|---:|---|
| Chase overall | 8.2 | **8.3** | Bumper whole, grey seat; padded-chair seat, barcode helmet, ghost halo cap it |
| Pack overall | — | **8.3** | True alongside frame at last; rival seat/helmet flaws visible at that range |
| Cockpit overall | 8.1 | **8.1** | Unchanged in substance; bollard shoes, mitten gloves, nose lettering cap it |
| Kart model & proportions | 8.1 | **8.2** | Seat form/colour closer, exhaust slimmer; seat is upholstery, no chain/brake detail |
| Driver (chase) | 7.9 | **7.9** | Halftone suit unchanged; helmet striping is a step sideways, not forward |
| Cockpit detail | 7.8 | **7.8** | No listed fix landed |
| Track & environment | 8.1 | **8.1** | Same assets; people/car/trees still mannequin/silhouette/cut-out |
| Lighting / grade / post | 8.0 | **8.0** | Sky held; ghost halo, no DOF/blur/grain, blue overshoot remain |
| HUD / presentation | 8.3 | **8.3** | Unchanged and clean |
| Screenshot QA | 8.5 | **8.6** | Matched trio incl. alongside pack, bumper uncropped; stage 8 ≈ stage 7 re-shoot |

**Overall: 8.3/10. NOT satisfied against bar 10. Two stages bought
the one tenth REVIEW13 said was available, and bought it with the
cheapest item on the list (framing/pack) rather than the expensive
ones (driver, seat, cockpit, post). The ceiling moves only
marginally — call it ~8.4 now, and only for correct execution of
fixes 1–3 below. Another framing/grade/pack stage should be
expected to earn exactly zero; stage 8 just proved that.**

## Honest ceiling

REVIEW13's ~8.3 ceiling was conditional: "only for correct execution
of the same fixes, not for more grade/framing." Stages 7–8 reached
8.3 by the other route — framing — which means the conditional
headroom is still there but shrinking, because the pack frame now
shows the flawed seat/helmet twice per image instead of once. Every
close-up surface still has *a* texture or *a* form but not the right
one: halftone print instead of weave, barcode stripes instead of
helmet paint/hardware, padded chair instead of thin shell, denim
thighs and bollard shoes instead of legs/feet/pedals, stitched
mittens instead of segmented gloves. Against the reference, whose
realism is exactly that layer (OMP/FK fabric, helmet hardware and
clearcoat, pale shaped seat, dark tapered exhaust, rivals alongside
under photographic DOF), half-value material reads as "more detailed
game" rather than "more real". 8.4 requires fixes 1–2 done properly;
8.5+ additionally requires the cockpit completion and real post
(DOF/blur, ghosting killed). There is no remaining cheap tenth.

## Checklist vs REVIEW13 fixes

| REVIEW13 fix | Status | Evidence in stage 8 |
|---|---|---|
| 1. Driver + glove material properly | ❌ Not done | Halftone suit, blurred patches, tube arms; helmet gained barcode stripes; gloves still mittens |
| 2. Seat form | ⚠️ Partial | Grey shaped seat replaces black louvre; padded-chair volume, top-roll bar, too dark, no stays |
| 3. Cockpit completion | ❌ Not done | Denim legs, bollard forms, floating dash, nose fragments, radial tyre stripes all remain |
| 4. Post + ghosting | ❌ Not done | Ghost halo unchanged (4th stage); no DOF/blur/vignette/grain; blue overshoot remains |
| 5. True pack frame | ✅ Landed | Bumper/"7" whole; #23 alongside right, #11 left, distinct rival liveries |
| 6. Environment believability | ❌ Not touched | Hut/people/car/trees as stage 6 |
| 7. Physics/FPS proof | ❌ Not evidenced | Stills only, as before; needs separate QA report |

## Fixes, in order (expected gain)

1. **Driver + helmet material, done properly** (+0.1): replace
   halftone dots with fabric weave normal/roughness, real
   seams/stitching and silhouette-breaking wrinkles, sharp shoulder
   patches, readable elbows; helmet painted panels (kill the barcode
   stripes), clearcoat, vents, visor hardware, decals seated on the
   shell. Applies to rivals too — the pack frame doubles its value.
2. **Seat as thin shell** (+0.05–0.1): pale light-grey hard shell,
   thin edges, visible stays, no cushion volume, no top-roll bar, no
   studs; slim the exhaust to one dark tapered form with silencer
   detail, add chain/sprocket, metal brake component, dirtier
   axle/frame, tyre wear/lettering.
3. **Cockpit completion** (+0.1): suit-coloured legs (kill the denim
   blue), real shoes on pedals, tie-rods, dash bracket + cable, fix
   cropped nose-fairing lettering, glove knuckle/finger segmentation
   with separated thumbs and contact shadow, front-tyre sidewall
   lettering/hubs and remove the radial-stripe inner pattern.
4. **Post + ghosting** (+0.05–0.1): kill the TAA/motion halo around
   driver/seat (now four stages old — treat as a bug, not a polish
   item), subtle DOF and speed motion blur, vignette/grain, pull
   back the blue overshoot on radiator/legs/trees.
5. **Environment believability** (+0.05): people with poses/scale,
   real car shapes, tents/paddock behind the fence, tree internal
   light/shadow and species variation, stronger rubbered racing line.
6. **Physics/FPS proof** (gate, not points): headless AI race finish,
   simulated keyboard laps, fps + auto-resolution numbers. No ship
   decision from stills alone.

## Bottom line

8.2 → 8.3 is honest, and it is again the ceiling the previous review
named, reached rather than broken — this time by framing, the one
route REVIEW13 said would not move it further. The pack frame is a
genuine milestone: the game now composes like the reference. But
composition was the cheap part, stage 8 added nothing over stage 7,
and the expensive layer (fabric, helmet, seat shell, cockpit, post)
is exactly where REVIEW13 left it. Do not ship/send as "realistic"
yet. Next trio: same moment and same pack framing after fixes 1–2
done properly, scored against the same bar — and if a stage changes
<1% of pixels, do not spend a review cycle on it.
