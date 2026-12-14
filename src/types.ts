export type ProposalStatus =
  | 'draft'
  | 'published'
  | 'viewed'
  | 'changes_requested'
  | 'accepted';

export interface DeliverableItem {
  id: string;
  title: string;
  description: string;
  timeline: string;
}

export interface LineItem {
  id: string;
  name: string;
  description: string;
  quantity: number;
  unitPrice: number;
  optional?: boolean;
  selected?: boolean;
}

export interface ProposalTotals {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  total: number;
}

export interface ProposalComment {
  id: string;
  proposalId: string;
  authorName: string;
  authorRole: 'client' | 'owner';
  message: string;
  createdAt: string;
}

export interface ProposalSignature {
  id: string;
  proposalId: string;
  signerName: string;
  signerTitle: string;
  signerEmail: string;
  signerCompany: string;
  signatureType: 'drawn' | 'typed';
  signatureValue: string;
  ipAddress: string;
  userAgent: string;
  signedAt: string;
}

export interface ActivityEvent {
  id: string;
  userId: string;
  proposalId: string | null;
  source: 'mcp' | 'web' | 'client';
  action: string;
  details: string;
  createdAt: string;
}

export interface Proposal {
  id: string;
  userId: string;
  slug: string;
  status: ProposalStatus;
  title: string;
  summary: string;
  senderCompany: string;
  senderEmail: string;
  accentColor: string;
  clientName: string;
  clientCompany: string;
  clientEmail: string;
  currency: string;
  discountPercent: number;
  taxRate: number;
  validUntil: string;
  deliverables: DeliverableItem[];
  lineItems: LineItem[];
  terms: string;
  notes: string;
  viewCount: number;
  lastViewedAt: string | null;
  publishedAt: string | null;
  createdVia: 'mcp' | 'web';
  createdAt: string;
  updatedAt: string;
  totals: ProposalTotals;
}

export interface UserAccount {
  id: string;
  email: string;
  name: string;
  companyName: string;
  mcpToken: string;
  createdAt: string;
}

export function calculateTotals(
  lineItems: LineItem[],
  discountPercent: number,
  taxRate: number
): ProposalTotals {
  const safeDiscount = Math.max(0, Math.min(100, Number(discountPercent) || 0));
  const safeTax = Math.max(0, Math.min(100, Number(taxRate) || 0));

  const subtotal = lineItems.reduce((sum, item) => {
    if (item.optional && item.selected === false) return sum;
    return sum + Math.max(0, Number(item.quantity) || 0) * Math.max(0, Number(item.unitPrice) || 0);
  }, 0);

  const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const discountAmount = round(subtotal * (safeDiscount / 100));
  const taxableAmount = round(Math.max(0, subtotal - discountAmount));
  const taxAmount = round(taxableAmount * (safeTax / 100));
  const total = round(taxableAmount + taxAmount);

  return {
    subtotal: round(subtotal),
    discountAmount,
    taxableAmount,
    taxAmount,
    total,
  };
}

export function formatMoney(amount: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function formatRelativeDate(iso: string | null): string {
  if (!iso) return 'Never';
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
