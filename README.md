# Prompt Forge — community model endpoint

A Pollinations community text model. Send it a rough task idea and it returns
a structured prompt (role, goal, output format, constraints, how to answer).

- Endpoint: `POST /v1/chat/completions` (OpenAI-compatible)
- Deterministic: runs locally in a Cloudflare Worker, no upstream LLM calls
- Requires `Authorization: Bearer <UPSTREAM_TOKEN>` when the `UPSTREAM_TOKEN`
  secret is set (set by the owner in the Worker settings)

Web version: https://xolvinn-lab.github.io/polli-chat/
