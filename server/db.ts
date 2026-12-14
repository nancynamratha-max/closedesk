import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import {
  ActivityEvent,
  DeliverableItem,
  LineItem,
  Proposal,
  ProposalComment,
  ProposalSignature,
  ProposalStatus,
  UserAccount,
  calculateProposalTotals,
} from './types.js';

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'closedesk.sqlite');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    company_name TEXT NOT NULL,
    mcp_token TEXT UNIQUE NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS proposals (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    status TEXT NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    sender_company TEXT NOT NULL,
    sender_email TEXT NOT NULL,
    accent_color TEXT NOT NULL DEFAULT '#4f46e5',
    client_name TEXT NOT NULL,
    client_company TEXT NOT NULL,
    client_email TEXT NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    discount_percent REAL NOT NULL DEFAULT 0,
    tax_rate REAL NOT NULL DEFAULT 0,
    valid_until TEXT NOT NULL,
    deliverables_json TEXT NOT NULL,
    line_items_json TEXT NOT NULL,
    terms TEXT NOT NULL,
    notes TEXT NOT NULL,
    view_count INTEGER NOT NULL DEFAULT 0,
    last_viewed_at TEXT,
    published_at TEXT,
    created_via TEXT NOT NULL DEFAULT 'web',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS proposal_comments (
    id TEXT PRIMARY KEY,
    proposal_id TEXT NOT NULL,
    author_name TEXT NOT NULL,
    author_role TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (proposal_id) REFERENCES proposals(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS proposal_signatures (
    id TEXT PRIMARY KEY,
    proposal_id TEXT NOT NULL,
    signer_name TEXT NOT NULL,
    signer_title TEXT NOT NULL,
    signer_email TEXT NOT NULL,
    signer_company TEXT NOT NULL,
    signature_type TEXT NOT NULL,
    signature_value TEXT NOT NULL,
    ip_address TEXT NOT NULL,
    user_agent TEXT NOT NULL,
    signed_at TEXT NOT NULL,
    FOREIGN KEY (proposal_id) REFERENCES proposals(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS activity_events (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    proposal_id TEXT,
    source TEXT NOT NULL,
    action TEXT NOT NULL,
    details TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

export const DEMO_EMAIL = 'demo@closedesk.app';
export const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'VolopayDemo2026!';
export const DEMO_MCP_TOKEN = process.env.DEMO_MCP_TOKEN || 'cd_demo_volopay_2026';

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'proposal'}-${suffix}`;
}

function mapUserRow(row: Record<string, unknown>): UserAccount {
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    companyName: String(row.company_name),
    mcpToken: String(row.mcp_token),
    createdAt: String(row.created_at),
  };
}

function mapProposalRow(row: Record<string, unknown>): Proposal {
  const deliverables = JSON.parse(String(row.deliverables_json || '[]')) as DeliverableItem[];
  const lineItems = JSON.parse(String(row.line_items_json || '[]')) as LineItem[];
  const discountPercent = Number(row.discount_percent || 0);
  const taxRate = Number(row.tax_rate || 0);

  return {
    id: String(row.id),
    userId: String(row.user_id),
    slug: String(row.slug),
    status: String(row.status) as ProposalStatus,
    title: String(row.title),
    summary: String(row.summary),
    senderCompany: String(row.sender_company),
    senderEmail: String(row.sender_email),
    accentColor: String(row.accent_color || '#4f46e5'),
    clientName: String(row.client_name),
    clientCompany: String(row.client_company),
    clientEmail: String(row.client_email),
    currency: String(row.currency || 'USD'),
    discountPercent,
    taxRate,
    validUntil: String(row.valid_until),
    deliverables,
    lineItems,
    terms: String(row.terms),
    notes: String(row.notes),
    viewCount: Number(row.view_count || 0),
    lastViewedAt: row.last_viewed_at ? String(row.last_viewed_at) : null,
    publishedAt: row.published_at ? String(row.published_at) : null,
    createdVia: (String(row.created_via || 'web') as 'mcp' | 'web'),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    totals: calculateProposalTotals(lineItems, discountPercent, taxRate),
  };
}

export function seedDemoWorkspace(): void {
  const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(DEMO_EMAIL) as
    | Record<string, unknown>
    | undefined;

  if (existing) {
    return;
  }

  const now = new Date().toISOString();
  const userId = 'usr_demo_volopay';
  const passwordHash = bcrypt.hashSync(DEMO_PASSWORD, 10);

  db.prepare(
    `INSERT INTO users (id, email, password_hash, name, company_name, mcp_token, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(userId, DEMO_EMAIL, passwordHash, 'Alex Rivera', 'Northstar Studio', DEMO_MCP_TOKEN, now);

  const validDate = new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  // Sample 1: Live published proposal waiting for client sign-off
  const p1Id = 'prop_demo_live';
  const p1Deliverables: DeliverableItem[] = [
    {
      id: 'del_1',
      title: 'Payment Funnel Audit & Telemetry Setup',
      description: 'Instrument checkout drop-off events, webhook latency tracking, and cohort dashboards.',
      timeline: 'Week 1',
    },
    {
      id: 'del_2',
      title: 'Multi-Currency Checkout Redesign',
      description: 'Responsive checkout flow supporting USD, SGD, INR, and EUR with instant FX clarity.',
      timeline: 'Week 2 - 3',
    },
    {
      id: 'del_3',
      title: 'QA, Load Testing & Launch Handover',
      description: 'End-to-end Playwright suite, runbook documentation, and team walkthrough.',
      timeline: 'Week 4',
    },
  ];
  const p1Items: LineItem[] = [
    {
      id: 'li_1',
      name: 'Discovery & Funnel Telemetry Architecture',
      description: 'Full event schema, analytics pipeline, and baseline conversion report.',
      quantity: 1,
      unitPrice: 2400,
    },
    {
      id: 'li_2',
      name: 'Checkout UI/UX & Engineering Sprint',
      description: 'Production React components, validation states, and accessibility compliance.',
      quantity: 1,
      unitPrice: 5800,
    },
    {
      id: 'li_3',
      name: 'Post-Launch Optimization Retainer (Optional)',
      description: 'Monthly A/B test review and funnel reporting.',
      quantity: 1,
      unitPrice: 1200,
      optional: true,
      selected: false,
    },
  ];

  db.prepare(
    `INSERT INTO proposals (
      id, user_id, slug, status, title, summary, sender_company, sender_email, accent_color,
      client_name, client_company, client_email, currency, discount_percent, tax_rate, valid_until,
      deliverables_json, line_items_json, terms, notes, view_count, last_viewed_at, published_at,
      created_via, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    p1Id,
    userId,
    'fintech-checkout-sprint-demo',
    'viewed',
    'Global Checkout & FX Clarity Sprint',
    'A focused 4-week product & engineering engagement to reduce international checkout drop-off by streamlining multi-currency pricing, payment method routing, and real-time fee transparency.',
    'Northstar Studio',
    DEMO_EMAIL,
    '#4f46e5',
    'Maya Lin',
    'Horizon Commerce',
    'maya@horizoncommerce.io',
    'USD',
    5,
    0,
    validDate,
    JSON.stringify(p1Deliverables),
    JSON.stringify(p1Items),
    '50% deposit upon acceptance, 50% upon production launch. Net 14 days. All IP transfers upon final payment.',
    'Prepared from discovery call notes via Claude MCP, reviewed by Alex.',
    3,
    now,
    now,
    'mcp',
    now,
    now
  );

  // Sample 2: Accepted & signed proposal
  const p2Id = 'prop_demo_signed';
  const p2Deliverables: DeliverableItem[] = [
    {
      id: 'del_s1',
      title: 'Design System Token Library',
      description: 'Unified Figma & Tailwind CSS v4 tokens for typography, spacing, and dark/light surfaces.',
      timeline: 'Week 1 - 2',
    },
    {
      id: 'del_s2',
      title: 'Core Component Kit (24 Components)',
      description: 'Production-ready tables, drawers, modals, and form primitives.',
      timeline: 'Week 3 - 4',
    },
  ];
  const p2Items: LineItem[] = [
    {
      id: 'li_s1',
      name: 'Design System Audit & Token Architecture',
      description: 'Component inventory and semantic color/type scale.',
      quantity: 1,
      unitPrice: 3200,
    },
    {
      id: 'li_s2',
      name: 'React + Tailwind Component Library',
      description: '24 documented components with Storybook stories.',
      quantity: 1,
      unitPrice: 4800,
    },
  ];

  db.prepare(
    `INSERT INTO proposals (
      id, user_id, slug, status, title, summary, sender_company, sender_email, accent_color,
      client_name, client_company, client_email, currency, discount_percent, tax_rate, valid_until,
      deliverables_json, line_items_json, terms, notes, view_count, last_viewed_at, published_at,
      created_via, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    p2Id,
    userId,
    'b2b-design-system-demo',
    'accepted',
    'B2B Treasury Dashboard Design System',
    'Standardize the visual language and component architecture across web and mobile surfaces so product teams ship twice as fast with zero UI regressions.',
    'Northstar Studio',
    DEMO_EMAIL,
    '#0f766e',
    'Daniel Cho',
    'Kestrel Labs',
    'daniel@kestrellabs.com',
    'USD',
    0,
    8,
    validDate,
    JSON.stringify(p2Deliverables),
    JSON.stringify(p2Items),
    'Net 15 invoice upon signature. Includes 30 days of post-delivery Slack support.',
    'Approved and signed online by Kestrel Labs.',
    7,
    now,
    now,
    'mcp',
    now,
    now
  );

  db.prepare(
    `INSERT INTO proposal_signatures (
      id, proposal_id, signer_name, signer_title, signer_email, signer_company,
      signature_type, signature_value, ip_address, user_agent, signed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    newId('sig'),
    p2Id,
    'Daniel Cho',
    'VP of Product',
    'daniel@kestrellabs.com',
    'Kestrel Labs',
    'typed',
    'Daniel Cho',
    '203.0.113.42',
    'Mozilla/5.0',
    now
  );

  logActivity(userId, p1Id, 'mcp', 'proposal_created', 'Claude drafted "Global Checkout & FX Clarity Sprint" via MCP');
  logActivity(userId, p2Id, 'client', 'proposal_signed', 'Daniel Cho (Kestrel Labs) signed "B2B Treasury Dashboard Design System"');
}

export function logActivity(
  userId: string,
  proposalId: string | null,
  source: 'mcp' | 'web' | 'client',
  action: string,
  details: string
): void {
  db.prepare(
    `INSERT INTO activity_events (id, user_id, proposal_id, source, action, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(newId('act'), userId, proposalId, source, action, details, new Date().toISOString());
}

export function getUserById(id: string): UserAccount | null {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapUserRow(row) : null;
}

export function getUserByEmail(email: string): (UserAccount & { passwordHash: string }) | null {
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase()) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  return {
    ...mapUserRow(row),
    passwordHash: String(row.password_hash),
  };
}

export function getUserByMcpToken(token: string): UserAccount | null {
  const row = db.prepare('SELECT * FROM users WHERE mcp_token = ?').get(token) as
    | Record<string, unknown>
    | undefined;
  return row ? mapUserRow(row) : null;
}

export function createUser(
  email: string,
  password: string,
  name: string,
  companyName: string
): UserAccount {
  const id = newId('usr');
  const mcpToken = `cd_${crypto.randomBytes(16).toString('hex')}`;
  const now = new Date().toISOString();
  const passwordHash = bcrypt.hashSync(password, 10);

  db.prepare(
    `INSERT INTO users (id, email, password_hash, name, company_name, mcp_token, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, email.toLowerCase(), passwordHash, name, companyName, mcpToken, now);

  return {
    id,
    email: email.toLowerCase(),
    name,
    companyName,
    mcpToken,
    createdAt: now,
  };
}

export function rotateUserMcpToken(userId: string): string {
  const nextToken = `cd_${crypto.randomBytes(16).toString('hex')}`;
  db.prepare('UPDATE users SET mcp_token = ? WHERE id = ?').run(nextToken, userId);
  return nextToken;
}

export function listProposalsForUser(userId: string): Proposal[] {
  const rows = db
    .prepare('SELECT * FROM proposals WHERE user_id = ? ORDER BY updated_at DESC')
    .all(userId) as Record<string, unknown>[];
  return rows.map(mapProposalRow);
}

export function getProposalByIdForUser(proposalId: string, userId: string): Proposal | null {
  const row = db
    .prepare('SELECT * FROM proposals WHERE id = ? AND user_id = ?')
    .get(proposalId, userId) as Record<string, unknown> | undefined;
  return row ? mapProposalRow(row) : null;
}

export function getProposalBySlug(slug: string): Proposal | null {
  const row = db.prepare('SELECT * FROM proposals WHERE slug = ?').get(slug) as
    | Record<string, unknown>
    | undefined;
  return row ? mapProposalRow(row) : null;
}

export interface CreateProposalInput {
  title: string;
  summary: string;
  clientName: string;
  clientCompany?: string;
  clientEmail?: string;
  senderCompany?: string;
  senderEmail?: string;
  accentColor?: string;
  currency?: string;
  discountPercent?: number;
  taxRate?: number;
  validUntil?: string;
  deliverables?: Array<Omit<DeliverableItem, 'id'> & { id?: string }>;
  lineItems?: Array<Omit<LineItem, 'id'> & { id?: string }>;
  terms?: string;
  notes?: string;
  createdVia?: 'mcp' | 'web';
  publishImmediately?: boolean;
}

export function createProposalForUser(user: UserAccount, input: CreateProposalInput): Proposal {
  const id = newId('prop');
  const slug = slugify(`${input.clientCompany || input.clientName}-${input.title}`);
  const now = new Date().toISOString();
  const defaultValidUntil = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const deliverables: DeliverableItem[] = (input.deliverables || []).map((d) => ({
    id: d.id || newId('del'),
    title: d.title,
    description: d.description,
    timeline: d.timeline || 'TBD',
  }));

  const lineItems: LineItem[] = (input.lineItems || []).map((item) => ({
    id: item.id || newId('li'),
    name: item.name,
    description: item.description || '',
    quantity: Number(item.quantity ?? 1),
    unitPrice: Number(item.unitPrice ?? 0),
    optional: Boolean(item.optional),
    selected: item.optional ? (item.selected ?? false) : true,
  }));

  const status: ProposalStatus = input.publishImmediately ? 'published' : 'draft';
  const publishedAt = input.publishImmediately ? now : null;

  db.prepare(
    `INSERT INTO proposals (
      id, user_id, slug, status, title, summary, sender_company, sender_email, accent_color,
      client_name, client_company, client_email, currency, discount_percent, tax_rate, valid_until,
      deliverables_json, line_items_json, terms, notes, view_count, last_viewed_at, published_at,
      created_via, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    user.id,
    slug,
    status,
    input.title.trim(),
    input.summary.trim(),
    (input.senderCompany || user.companyName).trim(),
    (input.senderEmail || user.email).trim(),
    input.accentColor || '#4f46e5',
    input.clientName.trim(),
    (input.clientCompany || '').trim(),
    (input.clientEmail || '').trim(),
    (input.currency || 'USD').toUpperCase(),
    Number(input.discountPercent ?? 0),
    Number(input.taxRate ?? 0),
    input.validUntil || defaultValidUntil,
    JSON.stringify(deliverables),
    JSON.stringify(lineItems),
    input.terms || '50% upfront upon acceptance, 50% on final delivery. Net 14 days.',
    input.notes || '',
    0,
    null,
    publishedAt,
    input.createdVia || 'web',
    now,
    now
  );

  const created = getProposalByIdForUser(id, user.id)!;
  logActivity(
    user.id,
    id,
    input.createdVia || 'web',
    'proposal_created',
    `${input.createdVia === 'mcp' ? 'Claude drafted' : 'Created'} "${created.title}" for ${created.clientCompany || created.clientName}`
  );
  return created;
}

export type UpdateProposalInput = Partial<Omit<CreateProposalInput, 'createdVia' | 'publishImmediately'>> & {
  status?: ProposalStatus;
};

export function updateProposalForUser(
  proposalId: string,
  userId: string,
  patch: UpdateProposalInput,
  source: 'mcp' | 'web' = 'web'
): Proposal | null {
  const existing = getProposalByIdForUser(proposalId, userId);
  if (!existing) return null;

  const deliverables: DeliverableItem[] = patch.deliverables
    ? patch.deliverables.map((d) => ({
        id: d.id || newId('del'),
        title: d.title,
        description: d.description,
        timeline: d.timeline || 'TBD',
      }))
    : existing.deliverables;

  const lineItems: LineItem[] = patch.lineItems
    ? patch.lineItems.map((item) => ({
        id: item.id || newId('li'),
        name: item.name,
        description: item.description || '',
        quantity: Number(item.quantity ?? 1),
        unitPrice: Number(item.unitPrice ?? 0),
        optional: Boolean(item.optional),
        selected: item.optional ? (item.selected ?? false) : true,
      }))
    : existing.lineItems;

  const now = new Date().toISOString();
  const nextStatus = patch.status ?? existing.status;
  const publishedAt =
    nextStatus === 'published' && !existing.publishedAt ? now : existing.publishedAt;

  db.prepare(
    `UPDATE proposals SET
      status = ?, title = ?, summary = ?, sender_company = ?, sender_email = ?, accent_color = ?,
      client_name = ?, client_company = ?, client_email = ?, currency = ?,
      discount_percent = ?, tax_rate = ?, valid_until = ?,
      deliverables_json = ?, line_items_json = ?, terms = ?, notes = ?,
      published_at = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    nextStatus,
    (patch.title ?? existing.title).trim(),
    (patch.summary ?? existing.summary).trim(),
    (patch.senderCompany ?? existing.senderCompany).trim(),
    (patch.senderEmail ?? existing.senderEmail).trim(),
    patch.accentColor ?? existing.accentColor,
    (patch.clientName ?? existing.clientName).trim(),
    (patch.clientCompany ?? existing.clientCompany).trim(),
    (patch.clientEmail ?? existing.clientEmail).trim(),
    (patch.currency ?? existing.currency).toUpperCase(),
    Number(patch.discountPercent ?? existing.discountPercent),
    Number(patch.taxRate ?? existing.taxRate),
    patch.validUntil ?? existing.validUntil,
    JSON.stringify(deliverables),
    JSON.stringify(lineItems),
    patch.terms ?? existing.terms,
    patch.notes ?? existing.notes,
    publishedAt,
    now,
    proposalId,
    userId
  );

  const updated = getProposalByIdForUser(proposalId, userId)!;
  logActivity(
    userId,
    proposalId,
    source,
    'proposal_updated',
    `${source === 'mcp' ? 'Claude updated' : 'Edited'} "${updated.title}"`
  );
  return updated;
}

export function deleteProposalForUser(proposalId: string, userId: string): boolean {
  const existing = getProposalByIdForUser(proposalId, userId);
  if (!existing) return false;
  db.prepare('DELETE FROM proposals WHERE id = ? AND user_id = ?').run(proposalId, userId);
  logActivity(userId, null, 'web', 'proposal_deleted', `Deleted "${existing.title}"`);
  return true;
}

export function publishProposalForUser(
  proposalId: string,
  userId: string,
  source: 'mcp' | 'web' = 'web'
): Proposal | null {
  const existing = getProposalByIdForUser(proposalId, userId);
  if (!existing) return null;
  const now = new Date().toISOString();
  const nextStatus: ProposalStatus =
    existing.status === 'accepted' ? 'accepted' : 'published';

  db.prepare(
    'UPDATE proposals SET status = ?, published_at = COALESCE(published_at, ?), updated_at = ? WHERE id = ? AND user_id = ?'
  ).run(nextStatus, now, now, proposalId, userId);

  const updated = getProposalByIdForUser(proposalId, userId)!;
  logActivity(
    userId,
    proposalId,
    source,
    'proposal_published',
    `Published live client portal for "${updated.title}"`
  );
  return updated;
}

export function recordPublicView(proposal: Proposal): Proposal {
  const now = new Date().toISOString();
  const nextStatus: ProposalStatus =
    proposal.status === 'published' ? 'viewed' : proposal.status;
  db.prepare(
    'UPDATE proposals SET view_count = view_count + 1, last_viewed_at = ?, status = ? WHERE id = ?'
  ).run(now, nextStatus, proposal.id);

  if (proposal.status === 'published') {
    logActivity(
      proposal.userId,
      proposal.id,
      'client',
      'proposal_viewed',
      `Client opened live proposal "${proposal.title}"`
    );
  }
  return getProposalBySlug(proposal.slug)!;
}

export function listCommentsForProposal(proposalId: string): ProposalComment[] {
  const rows = db
    .prepare('SELECT * FROM proposal_comments WHERE proposal_id = ? ORDER BY created_at ASC')
    .all(proposalId) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    proposalId: String(r.proposal_id),
    authorName: String(r.author_name),
    authorRole: String(r.author_role) as 'client' | 'owner',
    message: String(r.message),
    createdAt: String(r.created_at),
  }));
}

export function addProposalComment(
  proposal: Proposal,
  authorName: string,
  authorRole: 'client' | 'owner',
  message: string
): ProposalComment {
  const id = newId('cmt');
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO proposal_comments (id, proposal_id, author_name, author_role, message, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, proposal.id, authorName.trim(), authorRole, message.trim(), now);

  if (authorRole === 'client' && proposal.status !== 'accepted') {
    db.prepare('UPDATE proposals SET status = ?, updated_at = ? WHERE id = ?').run(
      'changes_requested',
      now,
      proposal.id
    );
    logActivity(
      proposal.userId,
      proposal.id,
      'client',
      'changes_requested',
      `${authorName.trim()} left feedback on "${proposal.title}"`
    );
  }

  return {
    id,
    proposalId: proposal.id,
    authorName: authorName.trim(),
    authorRole,
    message: message.trim(),
    createdAt: now,
  };
}

export function getSignatureForProposal(proposalId: string): ProposalSignature | null {
  const row = db
    .prepare('SELECT * FROM proposal_signatures WHERE proposal_id = ? ORDER BY signed_at DESC LIMIT 1')
    .get(proposalId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    proposalId: String(row.proposal_id),
    signerName: String(row.signer_name),
    signerTitle: String(row.signer_title),
    signerEmail: String(row.signer_email),
    signerCompany: String(row.signer_company),
    signatureType: String(row.signature_type) as 'drawn' | 'typed',
    signatureValue: String(row.signature_value),
    ipAddress: String(row.ip_address),
    userAgent: String(row.user_agent),
    signedAt: String(row.signed_at),
  };
}

export function signProposal(
  proposal: Proposal,
  input: {
    signerName: string;
    signerTitle: string;
    signerEmail: string;
    signerCompany: string;
    signatureType: 'drawn' | 'typed';
    signatureValue: string;
    ipAddress: string;
    userAgent: string;
    selectedOptionalIds?: string[];
  }
): ProposalSignature {
  const now = new Date().toISOString();
  const sigId = newId('sig');

  // If client toggled optional add-ons on the public page, persist their selections before locking!
  let updatedLineItems = proposal.lineItems;
  if (Array.isArray(input.selectedOptionalIds)) {
    const selectedSet = new Set(input.selectedOptionalIds);
    updatedLineItems = proposal.lineItems.map((item) =>
      item.optional ? { ...item, selected: selectedSet.has(item.id) } : item
    );
  }

  db.prepare(
    `INSERT INTO proposal_signatures (
      id, proposal_id, signer_name, signer_title, signer_email, signer_company,
      signature_type, signature_value, ip_address, user_agent, signed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    sigId,
    proposal.id,
    input.signerName.trim(),
    input.signerTitle.trim(),
    input.signerEmail.trim(),
    input.signerCompany.trim(),
    input.signatureType,
    input.signatureValue,
    input.ipAddress,
    input.userAgent,
    now
  );

  db.prepare(
    'UPDATE proposals SET status = ?, line_items_json = ?, updated_at = ? WHERE id = ?'
  ).run('accepted', JSON.stringify(updatedLineItems), now, proposal.id);

  logActivity(
    proposal.userId,
    proposal.id,
    'client',
    'proposal_signed',
    `${input.signerName.trim()} (${input.signerCompany.trim() || 'Client'}) accepted & signed "${proposal.title}"`
  );

  return getSignatureForProposal(proposal.id)!;
}

export function listActivityForUser(userId: string, limit = 25): ActivityEvent[] {
  const rows = db
    .prepare('SELECT * FROM activity_events WHERE user_id = ? ORDER BY created_at DESC LIMIT ?')
    .all(userId, limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    proposalId: r.proposal_id ? String(r.proposal_id) : null,
    source: String(r.source) as 'mcp' | 'web' | 'client',
    action: String(r.action),
    details: String(r.details),
    createdAt: String(r.created_at),
  }));
}
