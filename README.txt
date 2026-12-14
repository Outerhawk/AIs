AI AVENGERS — BACKEND SCAFFOLD (v0.3)

WHAT THIS UPDATE ADDS
- A Netlify Function at netlify/functions/council.mjs.
- A same-site API route at /api/council.
- A separate public/ folder for browser files; server function source stays outside the published folder.
- Server-side-only environment variable names for OpenAI, Gemini, Anthropic and xAI.
- Independent opening answers, optional cross-review, and a neutral final synthesis.
- Basic input-size validation, request timeouts, and provider error handling.

IMPORTANT: THIS IS NOT LIVE-CONNECTED YET
The backend scaffold is ready, but no API keys or model IDs are included. The frontend prototype has not yet been wired to this endpoint. The next coding task is to connect app.js to POST /api/council and render real results.

DEPLOYMENT OVERVIEW
1. Upload the extracted project folder to a Git repository (GitHub is one option). Keep the repository private while developing.
2. In Netlify, choose Add new project > Import an existing project, connect the repository, and deploy. Netlify reads netlify.toml: the website is in public/ and the function source is in netlify/functions/.
3. In Netlify Project configuration > Environment variables, add the variables listed in .env.example. Keep their scope available to Functions.
4. Use the exact current model IDs supported by each provider. Model availability and API requirements can change.
5. Test with one provider first, then add others. Choose one round initially; two rounds make more API calls.
6. After adding or changing environment variables, trigger a new deploy. Opening index.html directly from the tablet will not run Netlify Functions.

SECURITY
- Never paste API keys into index.html, app.js, a public Git repository, or a screenshot.
- Do not share API keys in this chat.
- Use provider-side usage limits and billing controls where available. This code does not guarantee a spending cap.
- The function can make up to four opening calls, four review calls, and one final synthesis call for a two-round discussion.
- Add authentication and stronger rate limiting before making a public deployment. As written, anyone who can access the deployed endpoint may be able to trigger API usage.

ACCOUNT / AGE NOTE
Some AI API providers require the account holder to meet a minimum age or have an adult manage the account. Check each provider's current terms. Since the user is under 18, an eligible parent or guardian should handle any accounts, billing, and API credentials where required. Do not bypass age requirements.

COST NOTE
API use may be billed separately from consumer chatbot subscriptions. Start with one provider and one round, monitor usage, and do not enable paid calls until an adult account holder has checked the costs and limits.
