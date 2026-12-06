import React, { useMemo, useState } from 'react';
import { Copy, FolderOpen, Plus, Search, Trash2 } from 'lucide-react';
import { FORMAT_LABELS, formatCurrency } from '../data/presets';
import { ProposalStatus, SavedProposal } from '../types/proposal';

interface SavedLibraryProps {
  proposals: SavedProposal[];
  defaultCurrency: string;
  onOpenProposal: (item: SavedProposal) => void;
  onUpdateStatus: (id: string, status: ProposalStatus) => Promise<void>;
  onDuplicateProposal: (item: SavedProposal) => Promise<void>;
  onDeleteProposal: (id: string) => Promise<void>;
  onCreateNew: () => void;
}

const STATUS_FILTERS: Array<'All' | ProposalStatus> = ['All', 'Draft', 'Sent', 'Won', 'Archived'];

const STATUS_TEXT_COLOR: Record<ProposalStatus, string> = {
  Draft: 'text-slate-700 dark:text-slate-300',
  Sent: 'text-indigo-600 dark:text-indigo-400',
  Won: 'text-emerald-700 dark:text-emerald-400 font-medium',
  Archived: 'text-slate-400 dark:text-slate-500',
};

export const SavedLibrary: React.FC<SavedLibraryProps> = ({
  proposals,
  defaultCurrency,
  onOpenProposal,
  onUpdateStatus,
  onDuplicateProposal,
  onDeleteProposal,
  onCreateNew,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ProposalStatus>('All');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return proposals.filter((item) => {
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.content.title.toLowerCase().includes(q) ||
        item.input.clientName.toLowerCase().includes(q) ||
        item.input.companyName.toLowerCase().includes(q) ||
        item.job_title.toLowerCase().includes(q)
      );
    });
  }, [proposals, searchQuery, statusFilter]);

  const metrics = useMemo(() => {
    const sentCount = proposals.filter((p) => p.status === 'Sent').length;
    const wonList = proposals.filter((p) => p.status === 'Won');
    const wonValue = wonList.reduce((acc, p) => acc + (p.totalInvestment || 0), 0);
    const pipelineValue = proposals
      .filter((p) => p.status === 'Sent' || p.status === 'Draft')
      .reduce((acc, p) => acc + (p.totalInvestment || 0), 0);

    return {
      total: proposals.length,
      sentCount,
      wonCount: wonList.length,
      wonValue,
      pipelineValue,
    };
  }, [proposals]);

  const formatShortDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date(iso));
    } catch {
      return iso.slice(0, 10);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Saved Pitches</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {metrics.total}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Sent</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {metrics.sentCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Open Pipeline</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {formatCurrency(metrics.pipelineValue, defaultCurrency)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Won Value ({metrics.wonCount})
          </p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
            {formatCurrency(metrics.wonValue, defaultCurrency)}
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto">
            {STATUS_FILTERS.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === status
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search client, company, or title..."
              className="w-full h-9 pl-9 pr-3 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              {proposals.length === 0
                ? 'No saved proposals or pitches yet'
                : 'No drafts match your current filter'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
              {proposals.length === 0
                ? 'Generate a proposal package in the studio and it will appear here in your account.'
                : 'Try clearing the search query or switching the status tab above.'}
            </p>
            {proposals.length === 0 && (
              <button
                type="button"
                onClick={onCreateNew}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Create First Proposal
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-4">Proposal / Pitch</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Client</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Format</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Quote</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Updated</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-2.5 px-4 max-w-xs">
                      <button
                        type="button"
                        onClick={() => onOpenProposal(item)}
                        className="font-medium text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 text-left truncate block w-full cursor-pointer"
                      >
                        {item.content.title}
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {item.input.companyName || item.input.clientName || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {FORMAT_LABELS[item.input.format]}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <select
                        aria-label={`Status for ${item.content.title}`}
                        value={item.status}
                        onChange={(e) =>
                          void onUpdateStatus(item.id, e.target.value as ProposalStatus)
                        }
                        className={`text-xs bg-transparent border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 focus:outline-none focus:border-indigo-600 cursor-pointer ${
                          STATUS_TEXT_COLOR[item.status]
                        }`}
                      >
                        <option value="Draft" className="bg-white dark:bg-slate-900">
                          Draft
                        </option>
                        <option value="Sent" className="bg-white dark:bg-slate-900">
                          Sent
                        </option>
                        <option value="Won" className="bg-white dark:bg-slate-900">
                          Won
                        </option>
                        <option value="Archived" className="bg-white dark:bg-slate-900">
                          Archived
                        </option>
                      </select>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {item.totalInvestment > 0
                        ? formatCurrency(
                            item.totalInvestment,
                            item.input.currency || defaultCurrency
                          )
                        : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatShortDate(item.updatedAt)}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenProposal(item)}
                          title="Open in Studio"
                          className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <FolderOpen className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDuplicateProposal(item)}
                          title="Duplicate"
                          className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteProposal(item.id)}
                          title="Delete"
                          className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
