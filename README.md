# Kerbside Karting

Realistic browser go-karting game built with Three.js and Blender-generated assets.
KartKraft-inspired chase/cockpit cameras, pack racing against AI rivals, lap timing and HUD.

**Play it:** https://kerbside-karting.vercel.app

Final build (stage 9, 27 Dec 2026). Reviewed realism 8.3/10 against a
KartKraft reference frame (stage 8, `docs/REVIEW14.md`); stage 9 is an
unreviewed material fix, and the sky, lighting, image pipeline and tyre model
were rebuilt after it, also not yet re-reviewed — see `docs/REVIEW15-FINAL.md` for the final
note, ceiling (~8.4) and remaining tells.

## Controls

- `W` / `↑` — throttle
- `S` / `↓` / `Space` — brake / reverse
- `A` `D` / `←` `→` — steer
- `C` — cycle camera (chase / cockpit / other views)
- `T` — respawn / reset to track
- `M` — mute
- `Esc` / `P` — pause
- Touch controls on mobile

## Build

Requires Node.js. The build packs Three.js, the game code and all Blender assets
into a single self-contained HTML file that also runs offline:

```bash
npm install
node build.mjs   # auto-restores binary assets, then builds
# -> out/kerbside.html
```

Open `out/kerbside.html` in a browser, or serve/deploy it as a static file.

## Tyres

Each tyre has its own tread temperature, shown bottom right during a race. Sliding
heats the tread; air and road cool it. `tyreGrip(T)` in `src/sim.js` turns the
temperature into grip, for you and for the AI. Check changes with `npm test`.

## Layout

- `src/` — game code: `main.js` (loop/cameras/HUD), `sim.js` (kart physics + AI),
  `world.js` (track/environment), `sky.js` (physical sky, clouds and environment light), `kartview.js` (kart/driver rendering),
  `glove.js` (driver's gloves, built from a distance field at load), `wear.js` (tyre marks and stains on the road),
  `audio.js`, `fx.js`, `index.html` (shell/HUD markup)
- `blender/` — Blender Python that generates the kart, world, track, vegetation,
  liveries and textures (`kart.py`, `world.py`, `track.py`, `textures.py`,
  `livery.py`, `veg.py`, `conifer.py`, …)
- `build.mjs` — single-file HTML packer (esbuild + glTF quantize + gzip/base64 assets)
- `assets/track.json`, `assets/kart.json` — track/kart data used by the build
- `shot.mjs`, `shot-fixed.mjs` — headless screenshot harnesses
- `docs/` — canonical-build notes (`CANONICAL.md`) and realism reviews
  (`REVIEW14.md`, `REVIEW15-FINAL.md`, `TOP_REVIEW.md`)
- `realistic-karting-prompt.md` — the original build brief

## Binary assets

All binary assets needed to run/build are included in `assets-packed/`
(44 files: `kart.glb`, `world.glb` and all textures, ~14.3 MiB raw) packed as
gzip+base64 text with a `manifest.json` of sizes/SHA-256. `node build.mjs`
automatically restores them into `assets/` before building; you can also run
`npm run restore-assets` (add `-- --force` to overwrite). Restored binaries are
gitignored — delete those `.gitignore` lines if you prefer committing binaries
directly. Assets can also be regenerated from the Blender/Python scripts in
`blender/`. After regenerating one, run `node scripts/pack-asset.mjs <file>` so the
next build does not restore the old copy.

Excluded only: `node_modules/`, `out/` build output/screenshots, and the
prebuilt single-file HTML (rebuild it with `node build.mjs`).
