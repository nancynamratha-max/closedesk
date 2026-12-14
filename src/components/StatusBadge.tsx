import React from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  FileEdit,
  Globe,
  MessageSquareWarning,
  Plug,
} from 'lucide-react';
import type { ProposalStatus } from '../types';

const STATUS_META: Record<
  ProposalStatus,
  { label: string; classes: string; icon: React.ReactNode }
> = {
  draft: {
    label: 'Draft',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: <Clock className="w-3.5 h-3.5" />,
  },
  published: {
    label: 'Live',
    classes: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: <Globe className="w-3.5 h-3.5" />,
  },
  viewed: {
    label: 'Viewed by Client',
    classes: 'bg-sky-50 text-sky-700 border-sky-200',
    icon: <Eye className="w-3.5 h-3.5" />,
  },
  changes_requested: {
    label: 'Changes Requested',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: <MessageSquareWarning className="w-3.5 h-3.5" />,
  },
  accepted: {
    label: 'Accepted & Signed',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
  },
};

export function StatusBadge({ status }: { status: ProposalStatus }) {
  const meta = STATUS_META[status] || STATUS_META.draft;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${meta.classes}`}
    >
      {meta.icon}
      {meta.label}
    </span>
  );
}

export function SourceBadge({ createdVia }: { createdVia: 'mcp' | 'web' }) {
  if (createdVia === 'mcp') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-violet-50 text-violet-700 border border-violet-200">
        <Plug className="w-3 h-3" />
        Claude MCP
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
      <FileEdit className="w-3 h-3" />
      Manual
    </span>
  );
}
