# CloseDesk — 5-Minute Founder Pitch & Submission Kit

Use this guide to record your **5-minute maximum** founder video and submit your assignment cleanly.

---

## 1. Timed 5-Minute Video Script (Exact PDF Structure)

### [0:00 – 0:45] 1. Who you are (45 sec)
- Introduce yourself, your background in product/engineering, and why building lean, high-margin software excites you.
- *(Customize with your own real name, background, and past roles.)*

### [0:45 – 1:15] 2. Your best work (30 sec)
- Share **one concrete project or achievement with real numbers/proof** (e.g., latency cut by X%, conversion improved by Y%, revenue/users shipped, or systems scaled).

### [1:15 – 2:15] 3. Why this business will win (1 min)
- **Who it is for**: Freelancers, boutique agencies, fractional execs, and B2B consultants who send 5–30 client proposals a month.
- **The problem**: Writing proposals from messy call notes takes 2+ hours, and existing proposal SaaS tools (PandaDoc, Proposify, Qwilr) charge \$35–\$65/seat/month and force clunky AI add-ons.
- **Why people need CloseDesk and not just Claude**:
  - Claude can write great proposal copy in chat, **but Claude can't host a live branded client link, track client opens, let you adjust line-item pricing/discounts/taxes deterministically, collect change requests, or capture a timestamped electronic signature after the chat ends.**
  - CloseDesk lets the customer use their **existing Claude subscription** for the thinking and writing, while CloseDesk handles persistence, editing, live client hosting, and e-signatures.

### [2:15 – 4:15] 4. Live Demo (2 min)
1. **In Claude**: Open a chat connected to CloseDesk's MCP URL. Paste messy discovery call notes and ask:
   *"Turn these call notes into a CloseDesk proposal for Maya Lin at Horizon Commerce with 3 milestones and an optional analytics add-on."*
2. **In CloseDesk Dashboard**: Switch to your live CloseDesk browser tab—show the new proposal appearing automatically with the `Claude MCP` badge.
3. **Human Edit**: Click **Review & Edit**, adjust a line-item price, apply a 5% discount, pick a brand accent color, and click **Publish Live**.
4. **Live Client Portal**: Open the public `/p/...` link in an Incognito/clean window. Show the view counter increment, toggle an optional add-on, submit a quick client question or click **Accept & Sign**, draw/type a signature, and show the locked **Signed** certificate back in the CloseDesk dashboard.

### [4:15 – 5:00] 5. The money (45 sec)
- **Cost per customer**: **\$0.00/month for AI** (customer's own Claude plan pays for inference). Hosting + SQLite/Postgres storage + transactional bandwidth costs roughly **\$0.15–\$0.40 per active customer/month** at scale (and runs on a \$7/mo container for the first 500+ workspaces).
- **Pricing**: **\$19/month** Pro (unlimited proposals, custom branding, e-signatures) and **\$49/month** Studio (5 team seats, custom domain) -> **~97% gross margin**.
- **First 100 customers**:
  1. Publish an open MCP directory listing + 60-second Loom templates for agency & freelance communities (IndieHackers, r/freelance, Claude MCP showcase).
  2. Built-in viral loop: every live proposal footer says *"Sent with CloseDesk — Drafted via Claude MCP"* (recipients are often agencies/consultants/B2B teams themselves).
- **1-Year & 3-Year Target**:
  - **Year 1**: 400 paying studios × \$24 ARPU = **\$9.6K MRR (~\$115K ARR)**.
  - **Year 3**: 4,500 paying teams + Studio tier expansion = **\$135K MRR (~\$1.6M ARR)** with zero AI COGS risk.

---

## 2. What to Send in the Submission Form

1. **Your Video Link**: Loom / YouTube (Unlisted) / Google Drive link — strictly **5:00 or under**.
2. **Your Live App Link & Test Credentials**:
   - URL: `https://<your-deployed-domain>`
   - Email: `demo@closedesk.app`
   - Password: `VolopayDemo2026!`
3. **Your MCP Link & Connection Steps**:
   - MCP URL: `https://<your-deployed-domain>/mcp?token=cd_demo_volopay_2026`
   - Steps to attach to submission:
     1. In Claude.ai, open **Settings → Connectors → Add Custom Connector** and paste the MCP URL above (or in Claude Desktop, run `npx -y mcp-remote <MCP_URL>`).
     2. Ask Claude: *"Create a proposal in CloseDesk for [Client] with deliverables and pricing."*
     3. Refresh CloseDesk to review, edit pricing, publish live, and sign on the public client link.
