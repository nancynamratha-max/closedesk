import type {
  ActivityEvent,
  Proposal,
  ProposalComment,
  ProposalSignature,
  UserAccount,
} from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  // Auth
  me: () => request<{ user: UserAccount }>('/api/auth/me'),
  login: (email: string, password: string) =>
    request<{ user: UserAccount; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (payload: {
    email: string;
    password: string;
    name: string;
    companyName: string;
  }) =>
    request<{ user: UserAccount; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  rotateMcpToken: () =>
    request<{ mcpToken: string }>('/api/auth/rotate-mcp-token', { method: 'POST' }),

  // Proposals
  listProposals: () =>
    request<{ proposals: Proposal[]; activity: ActivityEvent[] }>('/api/proposals'),
  createProposal: (payload: Partial<Proposal>) =>
    request<{ proposal: Proposal }>('/api/proposals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getProposal: (id: string) =>
    request<{
      proposal: Proposal;
      comments: ProposalComment[];
      signature: ProposalSignature | null;
    }>(`/api/proposals/${id}`),
  updateProposal: (id: string, payload: Partial<Proposal>) =>
    request<{ proposal: Proposal }>(`/api/proposals/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteProposal: (id: string) =>
    request<{ ok: boolean }>(`/api/proposals/${id}`, { method: 'DELETE' }),
  publishProposal: (id: string) =>
    request<{ proposal: Proposal }>(`/api/proposals/${id}/publish`, { method: 'POST' }),
  replyToProposal: (id: string, message: string) =>
    request<{ comment: ProposalComment }>(`/api/proposals/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  // Public client endpoints
  getPublicProposal: (slug: string, preview = false) =>
    request<{
      proposal: Proposal;
      comments: ProposalComment[];
      signature: ProposalSignature | null;
    }>(`/api/public/proposals/${slug}${preview ? '?preview=1' : ''}`),
  postPublicComment: (slug: string, authorName: string, message: string) =>
    request<{ comment: ProposalComment; status: string }>(
      `/api/public/proposals/${slug}/comments`,
      {
        method: 'POST',
        body: JSON.stringify({ authorName, message }),
      }
    ),
  signPublicProposal: (
    slug: string,
    payload: {
      signerName: string;
      signerTitle: string;
      signerEmail: string;
      signerCompany: string;
      signatureType: 'drawn' | 'typed';
      signatureValue: string;
      selectedOptionalIds: string[];
    }
  ) =>
    request<{ signature: ProposalSignature; proposal: Proposal }>(
      `/api/public/proposals/${slug}/sign`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
};
