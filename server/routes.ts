import type { Express, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import {
  AuthenticatedRequest,
  SESSION_COOKIE_NAME,
  extractSessionUser,
  requireAuth,
  signSessionToken,
} from './auth.js';
import {
  addProposalComment,
  createProposalForUser,
  createUser,
  deleteProposalForUser,
  getProposalByIdForUser,
  getProposalBySlug,
  getSignatureForProposal,
  getUserByEmail,
  listActivityForUser,
  listCommentsForProposal,
  listProposalsForUser,
  publishProposalForUser,
  recordPublicView,
  rotateUserMcpToken,
  signProposal,
  updateProposalForUser,
} from './db.js';
import { calculateProposalTotals } from './types.js';

const deliverableSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1),
  description: z.string().default(''),
  timeline: z.string().default('TBD'),
});

const lineItemSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  description: z.string().default(''),
  quantity: z.number().min(0).default(1),
  unitPrice: z.number().min(0).default(0),
  optional: z.boolean().optional(),
  selected: z.boolean().optional(),
});

const proposalBodySchema = z.object({
  title: z.string().min(1).max(200),
  summary: z.string().min(1).max(4000),
  clientName: z.string().min(1).max(120),
  clientCompany: z.string().max(120).optional().default(''),
  clientEmail: z.string().max(160).optional().default(''),
  senderCompany: z.string().max(120).optional(),
  senderEmail: z.string().max(160).optional(),
  accentColor: z.string().max(24).optional(),
  currency: z.string().min(3).max(5).optional().default('USD'),
  discountPercent: z.number().min(0).max(100).optional().default(0),
  taxRate: z.number().min(0).max(100).optional().default(0),
  validUntil: z.string().optional(),
  deliverables: z.array(deliverableSchema).optional().default([]),
  lineItems: z.array(lineItemSchema).optional().default([]),
  terms: z.string().optional().default(''),
  notes: z.string().optional().default(''),
  status: z
    .enum(['draft', 'published', 'viewed', 'changes_requested', 'accepted'])
    .optional(),
});

function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== 'false',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function registerApiRoutes(app: Express): void {
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      app: 'CloseDesk',
      aiInside: false,
      mcpEnabled: true,
      timestamp: new Date().toISOString(),
    });
  });

  // --- Auth ---
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(6),
      name: z.string().min(1).max(80),
      companyName: z.string().min(1).max(100),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid signup details', issues: parsed.error.issues });
      return;
    }

    const existing = getUserByEmail(parsed.data.email);
    if (existing) {
      res.status(409).json({ error: 'An account with that email already exists' });
      return;
    }

    const user = createUser(
      parsed.data.email,
      parsed.data.password,
      parsed.data.name,
      parsed.data.companyName
    );
    const token = signSessionToken(user.id);
    setSessionCookie(res, token);
    res.status(201).json({ user, token });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(1),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    const found = getUserByEmail(parsed.data.email);
    if (!found || !bcrypt.compareSync(parsed.data.password, found.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const { passwordHash: _ignored, ...user } = found;
    const token = signSessionToken(user.id);
    setSessionCookie(res, token);
    res.json({ user, token });
  });

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const user = extractSessionUser(req);
    if (!user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    res.json({ user });
  });

  app.post('/api/auth/rotate-mcp-token', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const nextToken = rotateUserMcpToken(req.user!.id);
    res.json({ mcpToken: nextToken });
  });

  // --- Workspace Proposals ---
  app.get('/api/proposals', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const proposals = listProposalsForUser(req.user!.id);
    const activity = listActivityForUser(req.user!.id, 15);
    res.json({ proposals, activity });
  });

  app.post('/api/proposals', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const parsed = proposalBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid proposal payload', issues: parsed.error.issues });
      return;
    }
    const created = createProposalForUser(req.user!, {
      ...parsed.data,
      createdVia: 'web',
    });
    res.status(201).json({ proposal: created });
  });

  app.get('/api/proposals/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const proposalId = String(req.params.id);
    const proposal = getProposalByIdForUser(proposalId, req.user!.id);
    if (!proposal) {
      res.status(404).json({ error: 'Proposal not found' });
      return;
    }
    const comments = listCommentsForProposal(proposal.id);
    const signature = getSignatureForProposal(proposal.id);
    res.json({ proposal, comments, signature });
  });

  app.put('/api/proposals/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const proposalId = String(req.params.id);
    const parsed = proposalBodySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid update payload', issues: parsed.error.issues });
      return;
    }
    const updated = updateProposalForUser(proposalId, req.user!.id, parsed.data, 'web');
    if (!updated) {
      res.status(404).json({ error: 'Proposal not found' });
      return;
    }
    res.json({ proposal: updated });
  });

  app.delete('/api/proposals/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const proposalId = String(req.params.id);
    const ok = deleteProposalForUser(proposalId, req.user!.id);
    if (!ok) {
      res.status(404).json({ error: 'Proposal not found' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/proposals/:id/publish', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const proposalId = String(req.params.id);
    const published = publishProposalForUser(proposalId, req.user!.id, 'web');
    if (!published) {
      res.status(404).json({ error: 'Proposal not found' });
      return;
    }
    res.json({ proposal: published });
  });

  app.post('/api/proposals/:id/reply', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({ message: z.string().min(1).max(2000) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Message is required' });
      return;
    }
    const proposalId = String(req.params.id);
    const proposal = getProposalByIdForUser(proposalId, req.user!.id);
    if (!proposal) {
      res.status(404).json({ error: 'Proposal not found' });
      return;
    }
    const comment = addProposalComment(proposal, req.user!.name, 'owner', parsed.data.message);
    res.status(201).json({ comment });
  });

  app.get('/api/activity', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ activity: listActivityForUser(req.user!.id, 30) });
  });

  // --- Public Client Portal (No login required, stays live after Claude chat ends) ---
  app.get('/api/public/proposals/:slug', (req: Request, res: Response) => {
    const slug = String(req.params.slug);
    let proposal = getProposalBySlug(slug);
    if (!proposal) {
      res.status(404).json({ error: 'Proposal not found' });
      return;
    }

    const isPreview = req.query.preview === '1';
    const sessionUser = extractSessionUser(req);
    const isOwner = sessionUser?.id === proposal.userId;

    if (proposal.status === 'draft' && !isOwner) {
      res.status(403).json({
        error: 'This proposal is still a draft. The sender must click Publish before clients can view it.',
      });
      return;
    }

    if (!isPreview && !isOwner && proposal.status !== 'draft') {
      proposal = recordPublicView(proposal);
    }

    const comments = listCommentsForProposal(proposal.id);
    const signature = getSignatureForProposal(proposal.id);

    res.json({
      proposal: {
        ...proposal,
        totals: calculateProposalTotals(
          proposal.lineItems,
          proposal.discountPercent,
          proposal.taxRate
        ),
      },
      comments,
      signature,
    });
  });

  app.post('/api/public/proposals/:slug/comments', (req: Request, res: Response) => {
    const slug = String(req.params.slug);
    const proposal = getProposalBySlug(slug);
    if (!proposal || proposal.status === 'draft') {
      res.status(404).json({ error: 'Published proposal not found' });
      return;
    }

    const schema = z.object({
      authorName: z.string().min(1).max(100),
      message: z.string().min(1).max(2000),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Name and message are required' });
      return;
    }

    const comment = addProposalComment(
      proposal,
      parsed.data.authorName,
      'client',
      parsed.data.message
    );
    const updated = getProposalBySlug(slug)!;
    res.status(201).json({ comment, status: updated.status });
  });

  app.post('/api/public/proposals/:slug/sign', (req: Request, res: Response) => {
    const slug = String(req.params.slug);
    const proposal = getProposalBySlug(slug);
    if (!proposal || proposal.status === 'draft') {
      res.status(404).json({ error: 'Published proposal not found' });
      return;
    }

    if (proposal.status === 'accepted') {
      res.status(409).json({ error: 'This proposal has already been accepted and signed.' });
      return;
    }

    const schema = z.object({
      signerName: z.string().min(2).max(120),
      signerTitle: z.string().min(1).max(120),
      signerEmail: z.string().email(),
      signerCompany: z.string().max(120).optional().default(''),
      signatureType: z.enum(['drawn', 'typed']),
      signatureValue: z.string().min(2).max(200000),
      selectedOptionalIds: z.array(z.string()).optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all signature fields', issues: parsed.error.issues });
      return;
    }

    const ipAddress =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.socket.remoteAddress ||
      'unknown';
    const userAgent = String(req.headers['user-agent'] || 'unknown').slice(0, 240);

    const signature = signProposal(proposal, {
      ...parsed.data,
      ipAddress,
      userAgent,
    });

    const updated = getProposalBySlug(slug)!;
    res.status(201).json({ signature, proposal: updated });
  });
}
