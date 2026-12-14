# CloseDesk — Client Proposal, Pricing & E-Sign Portal (Powered by Claude via MCP)

**Built for the Volopay Product & Tech Assignment ("Build a business that runs on Claude, with no AI inside it").**

CloseDesk turns unstructured call notes, emails, or RFPs inside Claude into structured, interactive client proposals with deterministic pricing, live client view tracking, Q&A feedback threads, and legally timestamped electronic signatures—**with zero AI APIs or LLM keys inside the application**.

## Why CloseDesk Fits Every Assignment Rule

1. **Not a website builder or online shop**: B2B client proposal, scope-of-work, interactive quote, and e-signature portal (competing with PandaDoc / Proposify / Qwilr).
2. **Works from Claude via MCP**: Exposes a real `@modelcontextprotocol/sdk` remote MCP server over **Streamable HTTP (`/mcp`)** and **SSE (`/sse`)** with 5 tools:
   - `create_proposal`
   - `list_proposals`
   - `get_proposal`
   - `update_proposal`
   - `publish_proposal`
3. **Human-editable**: Open any Claude-drafted proposal in `/proposals/:id/edit` to tweak deliverables, line-item prices, optional add-ons, discounts, taxes, brand accent color, or legal terms.
4. **Stays live after the chat ends**: Publishing generates `/p/:slug` on the public internet—clients view the proposal, toggle optional add-ons, ask questions / request changes, download PDF, and draw or type a binding e-signature with timestamp & IP audit trail.
5. **Zero AI inside**: Zero OpenAI, Anthropic, or Gemini SDKs or keys anywhere in the codebase (`package.json`, `server/`, `src/`).

---

## Quick Start (Local)

Requires **Node.js 22.13+** (tested on Node 26.15.0; uses built-in `node:sqlite` with zero native C++ build steps).

```bash
npm install
npm run build
npm start
```

Open `http://localhost:3000`.

For development with hot reload:
```bash
# Terminal 1 (API + MCP on :3000)
npm run dev:server

# Terminal 2 (Vite UI on :5173)
npm run dev:client
```

### Evaluator / Demo Credentials

Pre-seeded automatically on first boot:
- **Email**: `demo@closedesk.app`
- **Password**: `VolopayDemo2026!`
- **MCP URL**: `http://localhost:3000/mcp?token=cd_demo_volopay_2026` (replace `http://localhost:3000` with your live HTTPS domain when deployed)

---

## Connecting to Claude (MCP)

### Option A: Claude.ai (Web / Mobile Custom Connector)
1. Deploy CloseDesk to a public HTTPS URL (see **Deploy to Internet** below) or tunnel localhost with `cloudflared tunnel --url http://localhost:3000` / `ngrok http 3000`.
2. In **Claude.ai**, go to **Settings → Connectors → Add Custom Connector**.
3. Enter Name `CloseDesk` and paste your live MCP URL:
   `https://<your-domain>/mcp?token=cd_demo_volopay_2026`
4. Start a chat and ask Claude:
   > *"Create a proposal in CloseDesk for Priya Nair at Meridian Pay (priya@meridianpay.com) for a 3-week API Documentation Overhaul: Week 1 Audit ($1,500), Week 2 OpenAPI Interactive Portal ($3,200), Week 3 SDK Quickstarts ($2,100), 5% discount, USD."*

### Option B: Claude Desktop (`claude_desktop_config.json`)
```json
{
  "mcpServers": {
    "closedesk": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://<your-domain>/mcp?token=cd_demo_volopay_2026"
      ]
    }
  }
}
```

---

## Deploy to the Internet (Render / Railway / Fly.io)

This repo includes a `Dockerfile` (Node 24 slim) and `render.yaml` so you can deploy in ~3 minutes:

1. Push this folder to a GitHub repository.
2. On **Render** (`render.com`), click **New → Blueprint** (or **New Web Service → Docker**), select the repo, and deploy.
3. Once live (e.g., `https://closedesk-mcp.onrender.com`), set `PUBLIC_URL=https://closedesk-mcp.onrender.com` in Render environment variables (optional, ensures MCP responses print the public HTTPS domain).
4. Submit your live URL, test login (`demo@closedesk.app` / `VolopayDemo2026!`), and your live MCP link (`https://closedesk-mcp.onrender.com/mcp?token=cd_demo_volopay_2026`).

---

## Automated Tests

```bash
npm test
```

Runs end-to-end integration tests covering:
- Health check & Zero-AI verification
- Auth login & workspace isolation
- Real MCP JSON-RPC `initialize`, `tools/list`, and `tools/call` (`create_proposal`, `publish_proposal`)
- Human editing & deterministic pricing calculation
- Public client view tracking, client feedback thread, and e-signature locking
