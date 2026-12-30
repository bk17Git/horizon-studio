# Horizon AI Proxy (`horizon-ai-proxy`)

Stateless \$0-tier text proxy for Horizon Studio:
- **Primary:** Cloudflare Workers AI (`10,000 Neurons/day` free, ZDR, no training)
- **Backup:** Groq Free Tier (`GROQ_API_KEY` encrypted Worker secret, Global ZDR enabled)
- **Auth:** Verifies signed-in Supabase JWT via `SUPABASE_URL/auth/v1/user`
- **No storage / no prompt logging:** Zero KV/D1/R2 writes; logs only provider, model, task, status, and latency.

## Existing Dashboard Setup (Already Done)
- Worker name: `horizon-ai-proxy`
- Base URL: `https://horizon-ai-proxy.bastav-bk17.workers.dev`
- Secret already saved: `GROQ_API_KEY` (encrypted)

## One-Time Deploy (2 Options)

### Option A — Deploy via Wrangler CLI (recommended)
```bash
cd workers/horizon-ai-proxy
npx wrangler login
npx wrangler deploy
```
*(Your existing `GROQ_API_KEY` secret in Cloudflare is preserved automatically.)*

### Option B — Confirm Binding in Cloudflare Dashboard
If pasting code directly instead of using Wrangler:
1. Open Worker **`horizon-ai-proxy`** → **Settings → Bindings → Add → Workers AI**.
2. Set **Variable name** to `AI` (exact uppercase).
3. Under **Settings → Variables and Secrets**, verify:
   - Secret: `GROQ_API_KEY` (already encrypted — do not overwrite!)
   - Plaintext Variable: `SUPABASE_URL` = `https://zrlrfhtkpicognyuanqa.supabase.co`
   - Plaintext Variable (optional/recommended): `SUPABASE_PUBLISHABLE_KEY` = your public `sb_publishable_...` key
4. Verify `GET https://horizon-ai-proxy.bastav-bk17.workers.dev/health` returns:
   `{"ok":true,"service":"horizon-ai-proxy","workersAiBound":true,"groqConfigured":true}`.
