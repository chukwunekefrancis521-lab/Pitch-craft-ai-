import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import { formatCurrency } from '../data/presets';
import { PricingModel } from '../types/proposal';

interface ScopeLine {
  id: string;
  task: string;
  hours: number;
}

interface RateCalculatorViewProps {
  defaultHourlyRate: number;
  defaultCurrency: string;
  onApplyQuoteToStudio: (quote: {
    targetBudget: string;
    timeline: string;
    pricingModel: PricingModel;
    scopeNotes: string;
  }) => void;
}

const INITIAL_LINES: ScopeLine[] = [
  { id: '1', task: 'Discovery, audit & architecture plan', hours: 8 },
  { id: '2', task: 'Core implementation / design execution', hours: 28 },
  { id: '3', task: 'QA, revisions & production handoff', hours: 8 },
];

const SPLIT_PRESETS: Record<string, number[]> = {
  '50% / 50% (Deposit + Delivery)': [50, 50],
  '40% / 30% / 30% (3-Milestone Split)': [40, 30, 30],
  '33% / 33% / 34% (Equal Thirds)': [33, 33, 34],
  '100% Upfront (Sprint)': [100],
};

export const RateCalculatorView: React.FC<RateCalculatorViewProps> = ({
  defaultHourlyRate,
  defaultCurrency,
  onApplyQuoteToStudio,
}) => {
  const [hourlyRate, setHourlyRate] = useState<number>(defaultHourlyRate || 125);
  const [bufferPercent, setBufferPercent] = useState<number>(15);
  const [splitKey, setSplitKey] = useState<string>('40% / 30% / 30% (3-Milestone Split)');
  const [lines, setLines] = useState<ScopeLine[]>(INITIAL_LINES);
  const [weeklyCapacity, setWeeklyCapacity] = useState<number>(20);

  useEffect(() => {
    if (defaultHourlyRate > 0) {
      setHourlyRate(defaultHourlyRate);
    }
  }, [defaultHourlyRate]);

  const totals = useMemo(() => {
    const totalHours = lines.reduce((sum, l) => sum + (Number(l.hours) || 0), 0);
    const subtotal = totalHours * hourlyRate;
    const bufferAmount = Math.round(subtotal * (bufferPercent / 100));
    const totalQuote = Math.round(subtotal + bufferAmount);
    const estimatedWeeks = Math.max(
      1,
      Math.ceil((totalHours * (1 + bufferPercent / 100)) / Math.max(1, weeklyCapacity))
    );
    const splits = SPLIT_PRESETS[splitKey] || [50, 50];
    const milestoneSchedule = splits.map((pct, idx) => ({
      label: `Payment ${idx + 1}`,
      pct,
      amount: Math.round((totalQuote * pct) / 100),
    }));

    return {
      totalHours,
      subtotal,
      bufferAmount,
      totalQuote,
      estimatedWeeks,
      milestoneSchedule,
    };
  }, [lines, hourlyRate, bufferPercent, splitKey, weeklyCapacity]);

  const handleAddLine = () => {
    setLines((prev) => [
      ...prev,
      { id: String(Date.now()), task: 'Additional scope item', hours: 6 },
    ]);
  };

  const handleUpdateLine = (id: string, field: 'task' | 'hours', value: string) => {
    setLines((prev) =>
      prev.map((l) =>
        l.id === id
          ? { ...l, [field]: field === 'hours' ? Math.max(0, Number(value) || 0) : value }
          : l
      )
    );
  };

  const handleRemoveLine = (id: string) => {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((l) => l.id !== id));
  };

  const handleSendToStudio = () => {
    const scopeSummary = lines.map((l) => `${l.task} (${l.hours} hrs)`).join('; ');
    onApplyQuoteToStudio({
      targetBudget: String(totals.totalQuote),
      timeline: `${totals.estimatedWeeks} ${totals.estimatedWeeks === 1 ? 'week' : 'weeks'}`,
      pricingModel: totals.milestoneSchedule.length > 1 ? 'milestone' : 'fixed',
      scopeNotes: `Estimated scope breakdown: ${scopeSummary}. Payment schedule: ${splitKey}.`,
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="pb-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Scope &amp; Effort Estimator
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Price milestones with realistic contingency before generating your proposal.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddLine}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Phase
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="calc-rate"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Hourly Rate ({defaultCurrency})
            </label>
            <input
              id="calc-rate"
              type="number"
              min={1}
              value={hourlyRate}
              onChange={(e) => setHourlyRate(Math.max(0, Number(e.target.value) || 0))}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
            />
          </div>
          <div>
            <label
              htmlFor="calc-buffer"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Revision Buffer (%)
            </label>
            <input
              id="calc-buffer"
              type="number"
              min={0}
              max={50}
              value={bufferPercent}
              onChange={(e) =>
                setBufferPercent(Math.max(0, Math.min(50, Number(e.target.value) || 0)))
              }
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
            />
          </div>
          <div>
            <label
              htmlFor="calc-capacity"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Weekly Capacity (hrs)
            </label>
            <input
              id="calc-capacity"
              type="number"
              min={1}
              max={60}
              value={weeklyCapacity}
              onChange={(e) => setWeeklyCapacity(Math.max(1, Number(e.target.value) || 1))}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
            />
          </div>
        </div>

        <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300">
                <th className="py-2.5 px-3.5">Deliverable / Workstream</th>
                <th className="py-2.5 px-3.5 w-28 text-right">Hours</th>
                <th className="py-2.5 px-3.5 w-32 text-right">Subtotal</th>
                <th className="py-2.5 px-2 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {lines.map((line) => (
                <tr key={line.id}>
                  <td className="py-2 px-3">
                    <input
                      type="text"
                      value={line.task}
                      onChange={(e) => handleUpdateLine(line.id, 'task', e.target.value)}
                      className="w-full h-9 px-2.5 text-sm border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-indigo-600 bg-transparent rounded-md text-slate-900 dark:text-slate-100 focus:outline-none"
                    />
                  </td>
                  <td className="py-2 px-3">
                    <input
                      type="number"
                      min={0}
                      value={line.hours}
                      onChange={(e) => handleUpdateLine(line.id, 'hours', e.target.value)}
                      className="w-full h-9 px-2.5 text-sm text-right font-mono tabular-nums border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-600"
                    />
                  </td>
                  <td className="py-2 px-3.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {formatCurrency(line.hours * hourlyRate, defaultCurrency)}
                  </td>
                  <td className="py-2 px-2 text-right">
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(line.id)}
                      disabled={lines.length <= 1}
                      aria-label="Remove phase"
                      className="p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30 rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <label
            htmlFor="calc-split"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
          >
            Payment Milestone Structure
          </label>
          <select
            id="calc-split"
            value={splitKey}
            onChange={(e) => setSplitKey(e.target.value)}
            className="w-full h-10 px-3 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
          >
            {Object.keys(SPLIT_PRESETS).map((key) => (
              <option key={key} value={key}>
                {key}
              </option>
            ))}
          </select>
        </div>
      </section>

      <aside className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Calculated Commercial Quote
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Estimated duration: {totals.estimatedWeeks}{' '}
            {totals.estimatedWeeks === 1 ? 'week' : 'weeks'} at {weeklyCapacity} hrs/wk
          </p>
        </div>

        <div className="space-y-2.5 text-sm">
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
            <span>Base Effort ({totals.totalHours} hrs)</span>
            <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatCurrency(totals.subtotal, defaultCurrency)}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
            <span>Contingency Buffer ({bufferPercent}%)</span>
            <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatCurrency(totals.bufferAmount, defaultCurrency)}
            </span>
          </div>
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-baseline justify-between">
            <span className="font-semibold text-slate-900 dark:text-white">
              Recommended Project Quote
            </span>
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
              {formatCurrency(totals.totalQuote, defaultCurrency)}
            </span>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Milestone Payment Schedule
          </p>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
            {totals.milestoneSchedule.map((m) => (
              <div
                key={m.label}
                className="px-3.5 py-2.5 flex items-center justify-between text-xs"
              >
                <span className="text-slate-700 dark:text-slate-300 font-medium">
                  {m.label} ({m.pct}%)
                </span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-white font-medium">
                  {formatCurrency(m.amount, defaultCurrency)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleSendToStudio}
          className="w-full h-11 px-4 bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white text-sm font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
        >
          Use Quote in Proposal Studio
          <ArrowRight className="w-4 h-4" />
        </button>
      </aside>
    </div>
  );
};
