# AshutoshPortfolio

Ashutosh’s interactive portfolio with a cinematic opening, portal, 3D workshop and film gallery.

## Vercel
Import this repository with the root directory set to the repository root. The included vercel.json serves dist directly. No installation, build or environment variables are needed.

## Preview
Run `python3 -m http.server 8000 --directory dist` and open http://localhost:8000/ or http://localhost:8000/?view=workshop for direct entry. Tap once if sound requires interaction.

Keep all three studio-hd binary files together in dist/assets.

## Temporal Archives (About)

About opens the live archive through a rectangular Time Door without replaying the intro. The archive also remains directly accessible at `/archives/` for review. The room powers on in 13 relay stages. Scroll/drag controls, station selection, and the original orange clock guide Tick (procedural articulated 3D geometry) work in both rendering paths. The GPU caches the static scene and renders the animated overlays separately; the software fallback uses a depth-buffered cached room and lower-detail guide geometry. The lighting-study image is a static offline render. Voice uses the browser's available speech synthesis and optional speech recognition; browser permission/autoplay availability varies.

The verified knowledge base is `dist/archives/records.json`. Missing career dates, résumé, photograph and contact data remain explicitly unavailable. The assistant answers locally by default. `api/archives-assistant.js` is a server-only, disabled-by-default integration. Do not enable paid requests until the owner approves provider/model, quota and cost. It requires `ARCHIVE_AI_ENABLED=true`, `ARCHIVE_AI_LIMIT_APPROVED=true`, `ARCHIVE_AI_SERVER_KEY` and `ARCHIVE_AI_MODEL` on the server; use a provider-level quota and distributed rate limiter before production activation (the included per-instance limiter is not a global quota). Never expose or commit the key. No paid AI has been activated.
