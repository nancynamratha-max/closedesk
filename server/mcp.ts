import type { Express, Request, Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import { z } from 'zod';
import { resolveMcpUser } from './auth.js';
import {
  createProposalForUser,
  getProposalByIdForUser,
  getProposalBySlug,
  getSignatureForProposal,
  listCommentsForProposal,
  listProposalsForUser,
  publishProposalForUser,
  updateProposalForUser,
} from './db.js';
import type { UserAccount } from './types.js';

function getBaseUrl(req: Request): string {
  const configured = process.env.PUBLIC_URL?.replace(/\/+$/, '');
  if (configured) return configured;
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

function buildMcpServer(user: UserAccount, baseUrl: string): McpServer {
  const server = new McpServer({
    name: 'CloseDesk',
    version: '1.0.0',
  });

  const deliverableSchema = z.object({
    title: z.string().describe('Short deliverable or milestone title'),
    description: z.string().describe('What is included in this deliverable'),
    timeline: z.string().describe('Delivery timing, e.g. "Week 1" or "Days 1-3"'),
  });

  const lineItemSchema = z.object({
    name: z.string().describe('Line item title'),
    description: z.string().optional().default('').describe('Short line item detail'),
    quantity: z.number().min(0).default(1),
    unitPrice: z.number().min(0).describe('Unit price in the proposal currency'),
    optional: z.boolean().optional().default(false).describe('True if this is an optional add-on for the client'),
  });

  server.tool(
    'create_proposal',
    'Create a structured client proposal with deliverables, itemized pricing, and terms in CloseDesk. Lands in the user dashboard so a human can review, tweak prices, and publish a live e-sign link.',
    {
      title: z.string().describe('Proposal title, e.g. "Q2 Product Redesign & Checkout Sprint"'),
      summary: z.string().describe('Executive summary tailored to the client goals'),
      clientName: z.string().describe('Primary client contact name'),
      clientCompany: z.string().optional().default('').describe('Client company name'),
      clientEmail: z.string().optional().default('').describe('Client email address'),
      currency: z.string().optional().default('USD').describe('3-letter currency code (USD, EUR, GBP, SGD, INR)'),
      discountPercent: z.number().min(0).max(100).optional().default(0),
      taxRate: z.number().min(0).max(100).optional().default(0),
      validUntil: z.string().optional().describe('Expiration date in YYYY-MM-DD format'),
      deliverables: z.array(deliverableSchema).min(1).describe('Key project deliverables & milestones'),
      lineItems: z.array(lineItemSchema).min(1).describe('Pricing line items'),
      terms: z.string().optional().describe('Payment & legal terms'),
      notes: z.string().optional().describe('Internal or client-facing notes'),
      publishImmediately: z
        .boolean()
        .optional()
        .default(false)
        .describe('Set true only if the user explicitly asks to publish live immediately; otherwise keep false as draft for human review.'),
    },
    async (args) => {
      const proposal = createProposalForUser(user, {
        ...args,
        createdVia: 'mcp',
      });

      const payload = {
        id: proposal.id,
        slug: proposal.slug,
        status: proposal.status,
        title: proposal.title,
        client: proposal.clientCompany
          ? `${proposal.clientName} (${proposal.clientCompany})`
          : proposal.clientName,
        currency: proposal.currency,
        totals: proposal.totals,
        editUrl: `${baseUrl}/proposals/${proposal.id}/edit`,
        liveClientUrl: `${baseUrl}/p/${proposal.slug}`,
      };

      return {
        content: [
          {
            type: 'text',
            text:
              `Created proposal "${proposal.title}" (${proposal.status.toUpperCase()}) in ${user.companyName}'s CloseDesk workspace.\n` +
              `Total: ${proposal.currency} ${proposal.totals.total.toLocaleString()}\n` +
              `Review & Edit in CloseDesk: ${payload.editUrl}\n` +
              `Client Live Link (${proposal.status === 'published' ? 'LIVE' : 'will activate once published'}): ${payload.liveClientUrl}\n\n` +
              JSON.stringify(payload, null, 2),
          },
        ],
      };
    }
  );

  server.tool(
    'list_proposals',
    'List proposals in the CloseDesk workspace along with their live status, client views, and totals.',
    {
      status: z
        .enum(['draft', 'published', 'viewed', 'changes_requested', 'accepted'])
        .optional()
        .describe('Optional status filter'),
    },
    async ({ status }) => {
      const all = listProposalsForUser(user.id);
      const filtered = status ? all.filter((p) => p.status === status) : all;

      const summary = filtered.map((p) => ({
        id: p.id,
        title: p.title,
        clientName: p.clientName,
        clientCompany: p.clientCompany,
        status: p.status,
        currency: p.currency,
        total: p.totals.total,
        viewCount: p.viewCount,
        editUrl: `${baseUrl}/proposals/${p.id}/edit`,
        liveClientUrl: `${baseUrl}/p/${p.slug}`,
        updatedAt: p.updatedAt,
      }));

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(summary, null, 2),
          },
        ],
      };
    }
  );

  server.tool(
    'get_proposal',
    'Fetch full details of a proposal, including line items, client comments/change requests, and signature status.',
    {
      proposalId: z.string().describe('Proposal ID (prop_...) or slug'),
    },
    async ({ proposalId }) => {
      let proposal = getProposalByIdForUser(proposalId, user.id);
      if (!proposal) {
        const bySlug = getProposalBySlug(proposalId);
        if (bySlug && bySlug.userId === user.id) {
          proposal = bySlug;
        }
      }

      if (!proposal) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Proposal "${proposalId}" not found in your workspace.` }],
        };
      }

      const comments = listCommentsForProposal(proposal.id);
      const signature = getSignatureForProposal(proposal.id);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                proposal,
                comments,
                signature,
                editUrl: `${baseUrl}/proposals/${proposal.id}/edit`,
                liveClientUrl: `${baseUrl}/p/${proposal.slug}`,
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  server.tool(
    'update_proposal',
    'Update an existing CloseDesk proposal (title, summary, deliverables, pricing line items, discount, tax, or terms).',
    {
      proposalId: z.string().describe('Proposal ID (prop_...)'),
      title: z.string().optional(),
      summary: z.string().optional(),
      clientName: z.string().optional(),
      clientCompany: z.string().optional(),
      clientEmail: z.string().optional(),
      currency: z.string().optional(),
      discountPercent: z.number().min(0).max(100).optional(),
      taxRate: z.number().min(0).max(100).optional(),
      validUntil: z.string().optional(),
      deliverables: z.array(deliverableSchema).optional(),
      lineItems: z.array(lineItemSchema).optional(),
      terms: z.string().optional(),
      notes: z.string().optional(),
    },
    async ({ proposalId, ...patch }) => {
      const updated = updateProposalForUser(proposalId, user.id, patch, 'mcp');
      if (!updated) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Proposal "${proposalId}" not found.` }],
        };
      }

      return {
        content: [
          {
            type: 'text',
            text:
              `Updated "${updated.title}". New total: ${updated.currency} ${updated.totals.total.toLocaleString()}.\n` +
              `Edit URL: ${baseUrl}/proposals/${updated.id}/edit\n` +
              `Live URL: ${baseUrl}/p/${updated.slug}`,
          },
        ],
      };
    }
  );

  server.tool(
    'publish_proposal',
    'Publish a draft proposal so the live public client URL becomes active and ready for client review & e-signature.',
    {
      proposalId: z.string().describe('Proposal ID (prop_...)'),
    },
    async ({ proposalId }) => {
      const published = publishProposalForUser(proposalId, user.id, 'mcp');
      if (!published) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Proposal "${proposalId}" not found.` }],
        };
      }

      return {
        content: [
          {
            type: 'text',
            text:
              `Published "${published.title}"!\n` +
              `Share this live client portal link: ${baseUrl}/p/${published.slug}`,
          },
        ],
      };
    }
  );

  return server;
}

export function registerMcpEndpoints(app: Express): void {
  // 1. Modern Streamable HTTP MCP Endpoint (Claude.ai Custom Connectors & MCP SDK clients)
  app.all('/mcp', async (req: Request, res: Response) => {
    const user = resolveMcpUser(req);
    if (!user) {
      res.status(401).json({
        jsonrpc: '2.0',
        error: {
          code: -32001,
          message: 'Invalid or missing MCP token. Append ?token=<your_mcp_token> to the URL.',
        },
        id: null,
      });
      return;
    }

    if (req.method !== 'POST') {
      // Stateless server does not keep standalone SSE streams on GET /mcp;
      // return 405 per Streamable HTTP spec when client probes GET, or clean JSON info on plain browser GET.
      if (req.method === 'GET' && !req.headers.accept?.includes('text/event-stream')) {
        res.status(200).json({
          name: 'CloseDesk MCP Server',
          protocol: 'Model Context Protocol (Streamable HTTP + SSE)',
          aiInside: false,
          workspace: user.companyName,
          tools: [
            'create_proposal',
            'list_proposals',
            'get_proposal',
            'update_proposal',
            'publish_proposal',
          ],
          hint: 'Connect this URL inside Claude (Settings -> Connectors -> Add Custom Connector) or via mcp-remote.',
        });
        return;
      }
      res.status(405).set('Allow', 'POST').json({
        jsonrpc: '2.0',
        error: { code: -32000, message: 'Method not allowed on stateless MCP endpoint.' },
        id: null,
      });
      return;
    }

    const baseUrl = getBaseUrl(req);
    const server = buildMcpServer(user, baseUrl);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    res.on('close', () => {
      void transport.close();
      void server.close();
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      console.error('MCP Streamable HTTP error:', err);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: { code: -32603, message: 'Internal MCP server error' },
          id: null,
        });
      }
    }
  });

  // 2. Legacy SSE MCP Transport (/sse + /messages) for older Claude Desktop / mcp-remote clients
  const sseTransports = new Map<string, { transport: SSEServerTransport; server: McpServer }>();

  app.get('/sse', async (req: Request, res: Response) => {
    const user = resolveMcpUser(req);
    if (!user) {
      res.status(401).json({ error: 'Invalid or missing MCP token' });
      return;
    }

    const baseUrl = getBaseUrl(req);
    const transport = new SSEServerTransport('/messages', res);
    const server = buildMcpServer(user, baseUrl);
    sseTransports.set(transport.sessionId, { transport, server });

    res.on('close', () => {
      sseTransports.delete(transport.sessionId);
      void server.close();
    });

    await server.connect(transport);
  });

  app.post('/messages', async (req: Request, res: Response) => {
    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : '';
    const entry = sseTransports.get(sessionId);
    if (!entry) {
      res.status(404).json({ error: 'Unknown SSE session' });
      return;
    }
    await entry.transport.handlePostMessage(req, res, req.body);
  });
}
