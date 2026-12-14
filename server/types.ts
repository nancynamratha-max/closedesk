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

/**
 * Pure deterministic pricing calculator — zero AI, pure arithmetic.
 */
export function calculateProposalTotals(
  lineItems: LineItem[],
  discountPercent: number,
  taxRate: number
): ProposalTotals {
  const safeDiscount = Math.max(0, Math.min(100, Number(discountPercent) || 0));
  const safeTax = Math.max(0, Math.min(100, Number(taxRate) || 0));

  const subtotal = lineItems.reduce((sum, item) => {
    if (item.optional && item.selected === false) {
      return sum;
    }
    const qty = Math.max(0, Number(item.quantity) || 0);
    const price = Math.max(0, Number(item.unitPrice) || 0);
    return sum + qty * price;
  }, 0);

  const discountAmount = roundCurrency(subtotal * (safeDiscount / 100));
  const taxableAmount = roundCurrency(Math.max(0, subtotal - discountAmount));
  const taxAmount = roundCurrency(taxableAmount * (safeTax / 100));
  const total = roundCurrency(taxableAmount + taxAmount);

  return {
    subtotal: roundCurrency(subtotal),
    discountAmount,
    taxableAmount,
    taxAmount,
    total,
  };
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
