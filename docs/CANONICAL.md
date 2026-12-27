# Canonical build — Kerbside (27 Dec 2026, per TOP_REVIEW.md)

**One build only: Kerbside.** Source: `kerbside/kerbside-source/`
(`src/`, `assets/`, `blender/`, `build.mjs`). Built single file:
`kerbside/kerbside-source/out/kerbside.html` (8.8 MB), copied to
`index.html` and `~/workspace/your_files/go-kart-game/index.html`
(sha256 e513eb5b…f65434). Old shipped build kept as
`index.pre-kerbside.html.bak` for reference only.

Parallel builds are dead — do not develop them:
- `rebuild/` — regression, archived.
- `hero/hero-kart.glb` — compared in screenshot vs Kerbside kart
  (`out/stage1-chase.png` vs `hero/hero-preview.png`): hero is more
  stylized, slab radiator, single livery, no IK/dash integration.
  Kerbside kart kept (99k tris, 8 liveries, separate
  body/driver/helmet/steer/wheels/armL/armR, two-bone arm IK to the
  wheel, live dash). Hero not merged.
- `game.html` + `patch_*.py` primitive build — superseded.

## Screenshot QA (fixed pose, no blind driving)
`kerbside/kerbside-source/shot-fixed.mjs [prefix] [trackIndex] [steer] [m/s]`
places player+rivals deterministically on the racing line, asserts
on-track asphalt, settles with draw() only, shoots cockpit+chase
1920×1080. Stage 0 = stock Kerbside, stage 1 = overcast desaturated
grade (fx.js −22% saturation, cooler sun/sky/fog in world.js) +
closer/lower chase cam (main.js 2.55 m, 1.08 m). Frames:
`kerbside/kerbside-source/out/stage{0,1}-{cockpit,chase}.png`,
also copied to `shot-driving.png` / `shot-cockpit.png`.
Note: SwiftShader boot ~80–110 s, ~1.09M tris/frame, 284–300 calls.

## Physics proof (`node src/test.mjs`, 20 s)
Race 125: 0–60 km/h 3.75 s, vmax 107 km/h, max 1.68 g, AI 3 laps all
finish at levels 0–2, 0.0% off-track. Rental: vmax 71, 1.24 g, clean.

## Honest score vs reference/kartkraft1.jpg (=10)
~7.4/10 (chase ~7.3, cockpit ~7.5) — clearly above old shipped
5.5–6.6 and hero-alone 6.5. Still not KartKraft: trees read as bright
sprites, kerbs/cones too pristine, suit back plain, asphalt too
clean, no paddock cars/people depth. Not shared with Vatsal yet.

## Stage 3 (27 Dec 2026, REVIEW8 fixes 1-5)
Close reference-framing chase (1.92 m + speed pull-back, 0.96 m high, fov
53+; was 2.55 m/1.08 m). Driver: richer back panel (KS-7 collar badge,
shoulder patches, stitching, fabric grain), stronger weave/wrinkle/seams.
Cockpit: sphere glove fingers discarded in shader, replaced by merged
tube fingers/thumb/knuckle pads gripping the rim; dark metal hub disc +
team ring + bolts + dash bracket/cable over the white radial boss;
nassau-panel rear face un-mirrored in the paint shader (HALDEN/VOLTRA
now read correctly from the cockpit). Kart wear/mechanics: paint scuffs/
chips, exhaust+silencer heat tint, radiator core mesh, seat fibreglass
weave/scuffs + seat-back decal, frame stone chips, tyre sidewall
lettering ring + tread pickup, leather rim grain. Grade/post: warm
sun/cool shade split, depth-buffer AO, far-field DOF, stronger bloom,
motion-blur cap 46->62 px. Environment: ~460 instanced undergrowth
bushes, paddock tents, faded/streaked tyre stacks, clad/prop grime,
canopy variation. Frames: `kerbside/kerbside-source/out/stage3-{chase,
cockpit}.png`, errors [], 349/366 calls, ~1.28M tris. Physics unchanged
(`node src/test.mjs`: 0-60 3.75 s, vmax 107, 1.68 g, AI 3 laps all
finish levels 0-2, 0.0% off-track). Built 9.20 MB, sha256 3442cd1c...
copied to `index.html`, `kerbside/kerbside-source/index.html` and
`~/workspace/your_files/go-kart-game/index.html` (+ stage3 shots).
Honest limits: glove fingers still read slightly claw-like at cockpit
distance; white boss still peeks below the hub disc; seat decal mostly
occluded by the driver; bushes are smooth mounds up close.

## Stage 4 (27 Dec 2026, REVIEW9 fixes, second pass)
Cockpit: segmented glove fingers (knuckle joints, fingertip pads, seam
rings, knuckle plate + logo patch, team cuff), wide dark hub disc + 3
spokes + 6 bolts burying the white radial boss, boots/pedals/tie-rods/
steering shaft. Grade: sunny rebalance (sun 5.65 warm, sky/env up, blue
fog thinner, fx desat .30->.17, blue-sky lift, AO .30->.42, DOF from
24 m at .62, bloom threshold .92). Kart mechanics/wear: rear axle,
sprocket+carrier+bolts, chain loop, brake disc+team caliper, seat stays,
frame rails, engine fins, exhaust spring, stronger paint scuffs/exhaust
heat tint, helmet clearcoat. Environment (one merged vertex-colour mesh):
~90 varied spectators (poses/caps/skin/shirt/trouser, some children),
marshal posts with roof/fascia/screens/rails/board/steps/extinguisher/
hi-vis marshal+yellow flag, car arches/hubcaps/pillars/mirrors/lights/
plate/grille/roof rails/contact shadow; trees sunny sun-side/shade-side
split + species hue spread; darker rubbered racing line. Opponents: 4
suit-back layouts + plate colours across teams, per-team glove colours.
Frames: `out/stage4-{cockpit,chase}.png`, errors [], 380/397 calls,
~1.40M tris. Physics unchanged (`node src/test.mjs`: 0-60 3.75 s,
vmax 107, 1.68 g, AI 3 laps all finish levels 0-2, 0.0% off-track).
Built 9.21 MB, sha256 1ca3a1dd..., copied to `index.html`,
`kerbside/kerbside-source/index.html` and
`~/workspace/your_files/go-kart-game/index.html` (+ stage4 shots).
Honest limits: gloves still slightly claw-like; white suit legs/tank
still dominate cockpit centre; sky texture itself stays pale; seat
still slab-like from chase; opponents still distant in fixed pose.

## Stage 5 (27 Dec 2026, REVIEW10 fixes 1-6)
Grade/light: sun 6.35 warm, env 0.76 (deeper shade), background 1.14,
blue fog thinner, fx warm/cool split + blue-sky lift stronger, desat
.16->.07, AO .42->.52, DOF 17m/.72, bloom threshold .84, vignette .40,
grain .013. Driver/glove: suit weave/crinkle stronger, back-panel stitch
rows + wrinkle arcs, leg/knee/shin/elbow shading in cloth shader (white
posts gone darker), helmet clearcoat/env up + crown-vent/strap shader,
segmented knuckle plates, lighter glove colours. Cockpit: dash housing
+ mount struts + cable from housing, dark moulded tank + cap, pedal
faces, nose-side lettering breakup. Kart: exhaust/silencer heat tint
darker along length + roughness up (no chrome bar), seat-back ribs,
tyre sidewall lettering/hub spoke shading stronger, sprocket/chain/
brake disc enlarged, dirtier axle steel. Environment: tree sun/shade +
canopy clumping stronger, rubbered line darker/glossier, spectator
contact shadows, marshal hut window band/sign/roof overhang, tent
valance + opening. Opponents/pack: chase 1.78m/0.90m/fov55, fixed pose
rivals at +7/+12/-6/+19/-11 (alongside/ahead, visible in both frames).
Frames: `out/stage5-{cockpit,chase}.png`, errors [], 535/548 calls,
~1.70M tris (closer rivals). Physics unchanged (`node src/test.mjs`:
race 0-60 3.75 s, vmax 107, 1.68 g, AI 3 laps all finish levels 0-2,
0.0% off-track; rental vmax 71, 1.24 g). Built 9.21 MB, sha256
d46510df..., copied to `index.html`, `kerbside/kerbside-source/index.html`
and `~/workspace/your_files/go-kart-game/index.html` (+ stage5 shots,
shot-driving/cockpit updated). Honest limits: sky texture still pale
(blue lift helps, not reference blue), seat still slab-like, helmet
vents subtle from chase, white leg/tank shapes still visible centre
cockpit, people/hut still simple at distance.

## Stage 6 (27 Dec 2026, REVIEW11 fixes 1-5)
Sky blue texture replace: assets/sky.jpg regenerated saturated azure
(deep zenith -> light-blue horizon, clouds/sun preserved, old pale kept
kerbside/sky-stage5-pale.jpg), backgroundIntensity 1.14->1.02, fog
bluer/thinner, fx blue-lift halved. Driver/glove material: suit back
off-white base + weave grid + side falloff + yoke/double stitch/elastic
hem, cloth weave/crinkle stronger + sleeve/thigh seams, helmet vents/
visor pivots/trim/spoiler shade, gloves thicker fingers + 2nd joint +
stitch rings + bigger palm/thumb + grain shader on overlay materials.
Cockpit: suit thigh/shin tubes + knee pads + thigh stripes, moulded
tank/cap/fuel line, nose-side lettering flattened to clean panel+stripe.
Seat sculpt: low shell + top roll + side/hip bolsters + shoulder wings
+ back ribs + accent piping (first pass occluded driver back, lowered).
People/hut: spectators thigh/shin/shoes/shoulders/zip/belt/neck,
upper+forearm+hands, 4 poses incl phone; hut posts/mullions/door/deck/
ladder/roof ridges/sign band. Frames out/stage6-{cockpit,chase}.png,
errors [], 552/566 calls, ~1.84M tris. Physics unchanged (node
src/test.mjs: race 0-60 3.75 s, vmax 107, 1.68 g, AI 3 laps all finish
levels 0-2, 0.0% off-track; rental vmax 71, 1.24 g). Built 9.31 MB,
sha256 148af9d4..., copied to index.html, kerbside-source/index.html
and ~/workspace/your_files/go-kart-game/index.html (+ stage6 shots).
Honest limits: cockpit thighs read pale/grainy, nose lettering
fragments still visible centre fairing, people/hut still small at
distance, seat ribs slightly regular.

## Stage 7 (27 Dec 2026, REVIEW12 fixes)
Material pass driver/gloves/seat/cockpit: suit back coarse weave/wrinkle
bands/yoke shade/plate shadow/hem grime, helmet rear vent slots/seal/HANS
anchors/decal edge, gloves lighter leather + team knuckle plates + bigger
logo patch, seat light-grey insert/headrest/bolster pads + shell lift,
cockpit nose lettering flatten + dark tank. Bumper uncropped: chase pulled
back ~7% (1.78->1.91 m base, height kept), full rear bumper + 7 plate in
frame. Alongside pack shot added to shot-fixed.mjs (stage7-pack.png: Moreau
alongside right overlapping, Okafor left). Ghost halo fix in fx.js:
motion blur faded out for near camera-locked foreground (smoothstep
2.4-8 m) + depth-gated taps (no fg/bg bleed) + tighter AO radius.
Exhaust/chain: heat-stained dark pipe/silencer (roughness up, env down,
weld rings, soot), sprocket/chain outboard (z .362) enlarged with teeth +
oily chain material + top run + engine sprocket, brake caliper dark metal
+ drilled disc, dirtier axle, fin edges catch light. Frames
out/stage7-{cockpit,chase,pack}.png, errors [], 568/584/691 calls,
1.85/1.86/2.09M tris. Physics unchanged (0-60 3.75 s, vmax 107, 1.68 g,
AI 3 laps all finish levels 0-2, 0.0% off-track; rental vmax 71, 1.24 g).
Honest limits: nose silver lettering fragments + white dash posts still
visible in cockpit (shader region fixes did not reach them), thighs pale.

## Stage 8 (27 Dec 2026, material pass only, no grade/framing)
Driver: suit diagonal panel seams, centre-back sweat shading, patch stitch
borders, back crease bands, sleeve underside shade, ribbed collar, darker
legs. Helmet: shell seam, chin vents, tear-off posts, pinstripe. Gloves:
cuff elastic ribbing, wrist buckle, palm grip pads, knuckle plate top
faces. Seat: insert stitch seams, bolster wear sheen, strut bolts.
Cockpit: dash bezel screws, pedal grip ribs, tie-rod ends, tank cap knurl,
thighs enlarged/darkened, rim leather stitching, dash-post darkening in
all materials + desaturated-lettering darkening in paint (fragments/posts
still partly visible - honest limit). Frames out/stage8-{cockpit,chase,
pack}.png, errors [], 568/584/691 calls, 1.89/1.90/2.13M tris. Physics
unchanged (same numbers as stage 7). Built 9.32 MB, sha256 4228ce0e...,
copied to index.html, kerbside-source/index.html and
~/workspace/your_files/go-kart-game/index.html (+ stage7/8 shots,
shot-driving/cockpit updated to stage 8). Not sent to Vatsal.

## Stage 9 (27 Dec 2026, material only, no grade/framing)
Actual GLB identification (diagnostic hide-by-material in cockpit pose +
GLB parse): silver nose lettering = body mesh / paint material / nose-cone
loft, livery-atlas UV u .39-1.0, v .586-.801 (TORQLUBE); stage 7/8 region
fixes missed because noseTop required y>.24 but nose top is y<=.243.
Fixed at source: paint shader remaps nose UVs to a clean livery strip
(u .418) keeping team-colour/chevron/black bands by v, lettering gone.
White dash posts = driver mesh / boot material (boot uppers, .62 vertex
colour on white base, x .43-.62 either side of dash); hiding boot removed
them, hiding suit/tank/steel/alu/frame did not. Boot now charcoal
(0x4a4e55) + toe/sole/strap/scuff detail shader. Thighs darker: overlay
suit 0x525963->0x2f343c with weave/seam shader, cloth leg darkening
.68->.84 wider region. Driver: suit env down, back vent-mesh panel + hem
dirt. Gloves: darker leather colours, crease/seam shaders. Seat: shell/
insert darker (0x23262c/0x424953) + weave/stitch shaders. Cockpit: tank
darker, dash housing matte, dash glass roughness .3. Frames
out/stage9-{cockpit,chase,pack}.png, errors [], 568/584/691 calls,
1.89/1.90/2.13M tris. Physics unchanged (node src/test.mjs: race 0-60
3.75 s, vmax 107, 1.68 g, AI 3 laps all finish levels 0-2, 0.0%
off-track; rental vmax 71, 1.24 g). Built 9.32 MB, sha256 7b55bb9e...,
copied to index.html, kerbside-source/index.html and
~/workspace/your_files/go-kart-game/index.html (+ stage9 shots,
shot-driving/cockpit updated). NOT uploaded (approval declined; Aman
deploys). Honest limits: boots still read as dark posts either side of
dash (correct geometry, now charcoal); thighs still blue-grey columns
centre cockpit, darker; nose chevron band is straight across, no sponsor
text on nose by design now.

## Final note (27 Dec 2026, wrap-up — stage 9 is the shipped build)
Stage 9 is the current best and final build; no new material work.
`index.html` copies are in sync (md5 904546564b81aec91e5e53f435bb1e73:
`index.html`, `kerbside/kerbside-source/index.html`,
`~/workspace/your_files/go-kart-game/index.html`). Stage 9 screenshots
(`out/stage9-{cockpit,chase,pack}.png`) prove no regression vs stage 8.
Final score **8.3/10** vs `reference/kartkraft1.jpg` (=10), reviewed at
stage 8 in REVIEW14; stage 9 is an unreviewed material fix (nose
lettering removed at source, boots/thighs/seat/gloves darkened) and
claims no new score. Honest ceiling ~8.4/10, only with correct
execution of REVIEW14 fixes 1–3. Remaining tells: halftone-print suit
and barcode-striped helmet (no fabric weave, visor hardware or
clearcoat), padded-chair seat instead of thin pale shell, mitten
gloves / floating dash / radial-stripe tyre sidewalls in cockpit,
ghost halo + no DOF/motion blur/grain in post, mannequin people /
silhouette car / cut-out trees in environment. Full note:
REVIEW15-FINAL.md. Shipped: https://kerbside-karting.vercel.app and
https://github.com/amanunreal/go-kart (repo-export/ is the pushed
source; `npm install && node build.mjs` rebuilds `out/kerbside.html`,
`node src/test.mjs` runs the physics proof).
