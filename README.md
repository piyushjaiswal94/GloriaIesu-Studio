# Gloria Iesu Studio Beta Hub

A static, free-to-visit beta catalog. Downloads point to versioned GitHub release assets in production. The feedback form prepares a GitHub issue for the chosen app, platform and version. GitHub sign-in is required to submit feedback.

Run python3 preview_server.py to preview locally at http://127.0.0.1:8765. The preview server serves the already built local beta artifacts. It is for localhost only and is not a production server.

Before public hosting, publish the corresponding release assets and verify links. Donations are optional and no payment destination is configured. No analytics or payment processing is included.

## Hosting

The public site is served by GitHub Pages. Download links use versioned GitHub Releases. The local preview server is for development only. Feedback opens a prefilled GitHub issue and requires a GitHub account.

## Optional studio support

[PayPal support](https://paypal.me/piyushjaiswal) · [India · UPI QR](https://piyushjaiswal94.github.io/GloriaIesu-Studio/#support)

## LiveTV Web

The static app lives in `livetv/` and works without installation. Its service
worker caches only the app shell. Playlists and videos are requested directly
from their providers. Browser CORS, codec support and regional availability
apply. Stremio catalog search and HTTP streams are supported when the add-on
allows browser access. Torrent-only streams and DRM are not supported.

Serve the site over HTTPS for installation and offline shell support. For local
testing run `python3 -m http.server 8766` from this directory and open
`http://localhost:8766/livetv/`. hls.js is bundled under its included license.
