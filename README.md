# Prompt Forge — community model endpoint

A Pollinations community text model. Send it a rough task idea and it returns
a structured prompt (role, goal, output format, constraints, how to answer).

- Endpoint: `POST /v1/chat/completions` (OpenAI-compatible)
- Deterministic: no upstream LLM calls
- Requires `Authorization: Bearer <UPSTREAM_TOKEN>` when the `UPSTREAM_TOKEN`
  secret is set (set by the owner in the hosting settings)

## Deployments

- Primary (Cloudflare Workers):
  `https://prompt-forge-model.xaa405z.workers.dev/v1/chat/completions`
- Backup (Netlify Functions):
  `https://prompt-forge-model.netlify.app/v1/chat/completions`

Both deployments serve the same code (Netlify functions delegate to
`src/index.js`). The Netlify function source is in `netlify/functions/chat.mjs`
and is kept in sync with `src/index.js`.

## Pollinations model registrations

- Primary: `community/xolvinn-lab/prompt-forge` (private while publisher access
  is pending; fallback set to the Netlify backup)
- Backup: `community/xolvinn-lab/prompt-forge-netlify`

Pricing: $25 / 1M prompt tokens, $50 / 1M completion tokens.

Web version: https://xolvinn-lab.github.io/polli-chat/
