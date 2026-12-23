# FactLens

FactLens is a Manifest V3 Chrome extension with a Vercel serverless analysis endpoint.

## Run locally

1. Deploy this repository to Vercel and add `GEMINI_API_KEY` as a server-side environment variable.
2. Set `API_URL` at the top of `extension/sidepanel.js` to the deployed `/api/analyze` URL.
3. If using a custom API domain, add its HTTPS origin to `host_permissions` in `extension/manifest.json`.
4. In Chrome, open `chrome://extensions`, enable Developer mode, and choose **Load unpacked** with the `extension` directory.
5. Click the FactLens toolbar icon, then choose **Scan Page**. Demo Mode works without the API.

The endpoint accepts `POST` requests containing `{ "text": "...", "url": "..." }`. It uses Gemini search grounding, and only returns cited URLs that appear in Gemini's grounding metadata. A claim without a matching grounded source is returned as `unverified`.

The extension's Vercel host permission covers `*.vercel.app`; update it for a custom deployment domain. No API key belongs in the extension.
