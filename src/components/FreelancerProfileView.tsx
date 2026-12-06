import React, { useEffect, useState } from 'react';
import { Check, Save } from 'lucide-react';
import { FreelancerProfile } from '../types/proposal';

interface FreelancerProfileViewProps {
  profile: FreelancerProfile;
  onSaveProfile: (updated: FreelancerProfile) => Promise<void>;
}

const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD'];

export const FreelancerProfileView: React.FC<FreelancerProfileViewProps> = ({
  profile,
  onSaveProfile,
}) => {
  const [form, setForm] = useState<FreelancerProfile>(profile);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  const initials = (form.full_name || 'FL')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSaveProfile(form);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
      >
        <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            My Freelancer Profile
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Save your bio, skills, rates, and 2–3 past achievements once so you never have to
            re-type them when pitching clients.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="prof-name"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              maxLength={120}
              value={form.full_name}
              onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
              className="w-full h-10 px-3 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
            />
          </div>
          <div>
            <label
              htmlFor="prof-specialty"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Bio &amp; Specialty Title
            </label>
            <input
              id="prof-specialty"
              type="text"
              required
              maxLength={160}
              value={form.specialty_title}
              onChange={(e) => setForm((p) => ({ ...p, specialty_title: e.target.value }))}
              placeholder="e.g. Senior React & SaaS Designer helping B2B teams convert"
              className="w-full h-10 px-3 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="prof-skills"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
          >
            Core Skills
          </label>
          <input
            id="prof-skills"
            type="text"
            maxLength={500}
            value={form.core_skills}
            onChange={(e) => setForm((p) => ({ ...p, core_skills: e.target.value }))}
            placeholder="e.g. React, TypeScript, Next.js, Figma, Stripe Billing"
            className="w-full h-10 px-3 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="prof-rate-label"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Hourly or Project Rate
            </label>
            <input
              id="prof-rate-label"
              type="text"
              maxLength={80}
              value={form.hourly_or_project_rate}
              onChange={(e) =>
                setForm((p) => ({ ...p, hourly_or_project_rate: e.target.value }))
              }
              placeholder="e.g. $135/hr or $3,500+ fixed"
              className="w-full h-10 px-3 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
            />
          </div>
          <div>
            <label
              htmlFor="prof-rate-num"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Hourly Rate ({form.currency})
            </label>
            <input
              id="prof-rate-num"
              type="number"
              min={1}
              value={form.hourly_rate_numeric}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  hourly_rate_numeric: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
            />
          </div>
          <div>
            <label
              htmlFor="prof-currency"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Currency
            </label>
            <select
              id="prof-currency"
              value={form.currency}
              onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value }))}
              className="w-full h-10 px-3 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="prof-wins"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
          >
            2–3 Past Achievements &amp; Portfolio Links
          </label>
          <textarea
            id="prof-wins"
            rows={5}
            maxLength={4000}
            value={form.past_wins_and_portfolio}
            onChange={(e) => setForm((p) => ({ ...p, past_wins_and_portfolio: e.target.value }))}
            placeholder="List 2–3 quantified wins (e.g. '• Rebuilt Stripe checkout for SaaS client, lifting conversion +24%') and your portfolio URL..."
            className="w-full p-3 text-sm leading-relaxed border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
          />
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="pt-2 flex items-center justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 disabled:opacity-60 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {saved ? (
              <>
                <Check className="w-4 h-4" />
                Saved to Account
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Profile'}
              </>
            )}
          </button>
        </div>
      </form>

      <aside className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Proposal Sender Preview
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            How PitchCraft AI frames your background on client documents.
          </p>
        </div>

        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-lg bg-indigo-600 dark:bg-indigo-500 text-white font-display font-semibold text-base flex items-center justify-center shrink-0">
            {initials || 'FL'}
          </div>
          <div className="min-w-0">
            <p className="text-base font-semibold text-slate-900 dark:text-white truncate">
              {form.full_name || 'Your Name'}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              {form.specialty_title || 'Independent Specialist'}
            </p>
            <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1">
              {form.hourly_or_project_rate || `${form.currency} ${form.hourly_rate_numeric}/hr`}
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">Core Skills</p>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {form.core_skills || 'Add your core technical or creative stack.'}
          </p>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Past Wins &amp; Portfolio
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-line">
            {form.past_wins_and_portfolio || 'Add case study outcomes and links.'}
          </p>
        </div>
      </aside>
    </div>
  );
};
