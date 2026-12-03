import React from 'react';
import {
  HeartHandshake,
  Users,
  MailWarning,
  Award,
  Plus,
  ArrowRight,
  CalendarClock,
  Landmark,
  TrendingUp,
  Upload,
} from 'lucide-react';
import type { AppView, DashboardSummary, OrgSettings } from '../../shared/types';
import { formatCurrency, formatDateDisplay } from '../../shared/formatters';
import { GrantStatusBadge, StatCard, ThankYouBadge } from '../components/ui';

export const DashboardView: React.FC<{
  summary: DashboardSummary | null;
  org: OrgSettings;
  onNavigate: (view: AppView) => void;
  onQuickModal: (
    modal: 'new-donor' | 'new-donation' | 'new-grantor' | 'new-grant' | 'import-center'
  ) => void;
}> = ({ summary, org, onNavigate, onQuickModal }) => {
  if (!summary) {
    return (
      <div className="p-8 text-center text-slate-500 text-sm">Loading dashboard metrics...</div>
    );
  }

  const sym = org.currency_symbol || '$';
  const maxMonthly = Math.max(
    1,
    ...summary.monthlyGiving.map((m) => m.donations + m.grants)
  );

  const isEmptyLedger =
    summary.activeDonorsCount === 0 &&
    summary.donationCountAllTime === 0 &&
    summary.grantorsCount === 0 &&
    summary.activeGrantApplicationsCount === 0;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {org.org_name || 'New Non-Profit Organization'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {org.tagline || 'Non-Profit Donor, Donation & Grant Stewardship Overview'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onQuickModal('import-center')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition"
          >
            <Upload className="w-4 h-4 text-emerald-600" />
            Import Data
          </button>
          <button
            type="button"
            onClick={() => onQuickModal('new-donor')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
          >
            <Plus className="w-4 h-4" />
            Add Donor
          </button>
          <button
            type="button"
            onClick={() => onQuickModal('new-grant')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition"
          >
            <Plus className="w-4 h-4" />
            Track Grant
          </button>
          <button
            type="button"
            onClick={() => onQuickModal('new-donation')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            Record Donation
          </button>
        </div>
      </div>

      {/* Empty Database Import Prompt */}
      {isEmptyLedger && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/70 px-6 py-5">
          <div>
            <p className="text-sm font-bold text-emerald-950">
              Empty Database Ready — Import Your Existing Records or Start Entering Gifts
            </p>
            <p className="text-xs text-emerald-800 mt-0.5">
              Bring in Donors CSV, Donations CSV, Grantors/Grants CSV, or a full Habitat-Track JSON archive anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onQuickModal('import-center')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 shadow-xs transition"
          >
            <Upload className="w-4 h-4" />
            Open Import Data Wizard...
          </button>
        </div>
      )}

      {/* Pending Thank-You Alert Banner */}
      {summary.pendingThankYouCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-300 bg-amber-50/90 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-200/70 text-amber-800">
              <MailWarning className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-amber-950">
                {summary.pendingThankYouCount} donation
                {summary.pendingThankYouCount === 1 ? ' awaits' : 's await'} a Thank-You Letter (
                {formatCurrency(summary.pendingThankYouAmount, sym)} total)
              </p>
              <p className="text-xs text-amber-800">
                Generate personalized acknowledgment letters &amp; IRS tax receipts or mark letters sent.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('thank-yous')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-800 text-white text-xs font-semibold hover:bg-amber-900 transition"
          >
            Open Thank-You Queue
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Donations YTD"
          value={formatCurrency(summary.totalDonationsYTD, sym)}
          subtext={`${summary.donationCountYTD} gifts • Avg ${formatCurrency(
            summary.averageGiftYTD,
            sym
          )}`}
          icon={<HeartHandshake className="w-5 h-5" />}
          accentClass="bg-emerald-100 text-emerald-700"
          onClick={() => onNavigate('donations')}
        />
        <StatCard
          label="Active Donors"
          value={String(summary.activeDonorsCount)}
          subtext={`Lifetime gifts: ${formatCurrency(summary.totalDonationsAllTime, sym)}`}
          icon={<Users className="w-5 h-5" />}
          accentClass="bg-sky-100 text-sky-700"
          onClick={() => onNavigate('donors')}
        />
        <StatCard
          label="Grants Awarded / Received"
          value={formatCurrency(summary.totalGrantsReceivedAllTime, sym)}
          subtext={`Awarded: ${formatCurrency(summary.totalGrantsAwardedAllTime, sym)} across ${
            summary.grantorsCount
          } grantors`}
          icon={<Award className="w-5 h-5" />}
          accentClass="bg-indigo-100 text-indigo-700"
          onClick={() => onNavigate('grants')}
        />
        <StatCard
          label="Active Grant Pipeline"
          value={String(summary.activeGrantApplicationsCount)}
          subtext={`${formatCurrency(summary.pipelinePendingRequested, sym)} in pending proposals`}
          icon={<Landmark className="w-5 h-5" />}
          accentClass="bg-violet-100 text-violet-700"
          onClick={() => onNavigate('grants')}
        />
      </div>

      {/* Middle Row: 12-Month Revenue Chart + Fund Goal Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                12-Month Funding Inflow (Donations &amp; Grant Disbursements)
              </h2>
              <p className="text-xs text-slate-500">
                Monthly comparison of individual/corporate donations and grant payments received
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
                Donations
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-indigo-500" />
                Grants Received
              </span>
            </div>
          </div>

          <div className="h-56 flex items-end gap-2 pt-6 pb-2 px-1 border-b border-slate-100">
            {summary.monthlyGiving.map((m) => {
              const total = m.donations + m.grants;
              const dPct = (m.donations / maxMonthly) * 100;
              const gPct = (m.grants / maxMonthly) * 100;
              return (
                <div
                  key={m.month}
                  className="flex-1 flex flex-col items-center justify-end h-full group relative"
                  title={`${m.label}: Donations ${formatCurrency(
                    m.donations,
                    sym
                  )} | Grants ${formatCurrency(m.grants, sym)}`}
                >
                  {total > 0 && (
                    <span className="text-[10px] font-semibold text-slate-500 mb-1 opacity-0 group-hover:opacity-100 transition">
                      {formatCurrency(total, sym).replace('.00', '')}
                    </span>
                  )}
                  <div className="w-full max-w-[30px] flex flex-col justify-end h-40 bg-slate-50 rounded-t-md overflow-hidden">
                    {gPct > 0 && (
                      <div
                        style={{ height: `${Math.max(gPct, 3)}%` }}
                        className="w-full bg-indigo-500 transition-all"
                      />
                    )}
                    {dPct > 0 && (
                      <div
                        style={{ height: `${Math.max(dPct, 3)}%` }}
                        className="w-full bg-emerald-500 transition-all"
                      />
                    )}
                  </div>
                  <span className="text-[11px] text-slate-500 mt-2 font-medium">{m.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Fund Progress */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Funds &amp; Campaigns</h2>
              <p className="text-xs text-slate-500">Donor contributions toward fund goals</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('funds')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
            >
              Manage →
            </button>
          </div>
          <div className="space-y-4 flex-1 overflow-y-auto">
            {summary.fundBreakdown.slice(0, 5).map((f) => {
              const pct = f.goal > 0 ? Math.min(100, Math.round((f.amount / f.goal) * 100)) : 0;
              return (
                <div key={f.fund_name}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-800 truncate pr-2">
                      {f.fund_name}
                    </span>
                    <span className="text-slate-600 shrink-0 font-medium">
                      {formatCurrency(f.amount, sym)}
                      {f.goal > 0 ? ` / ${formatCurrency(f.goal, sym).replace('.00', '')}` : ''}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${f.goal > 0 ? pct : f.amount > 0 ? 100 : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Donations & Grant Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900">Recent Donations</h2>
            <button
              type="button"
              onClick={() => onNavigate('donations')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
            >
              View All →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Donor</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5">Thank-You</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.recentDonations.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-slate-400 text-xs">
                      No donations recorded yet.
                    </td>
                  </tr>
                ) : (
                  summary.recentDonations.map((dn) => (
                    <tr key={dn.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateDisplay(dn.donation_date)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900 text-xs">
                          {dn.donor_display_name}
                        </div>
                        <div className="text-[11px] text-slate-500">{dn.fund_name}</div>
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-slate-900 text-xs">
                        {formatCurrency(dn.amount, sym)}
                      </td>
                      <td className="px-4 py-2.5">
                        <ThankYouBadge status={dn.thank_you_status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4 text-indigo-600" />
              Active Grants &amp; Upcoming Deadlines
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('grants')}
              className="text-xs font-semibold text-indigo-700 hover:text-indigo-800"
            >
              Open Grants →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-2.5">Grant / Grantor</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Req / Awarded</th>
                  <th className="px-4 py-2.5">Next Key Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.upcomingGrantDeadlines.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-slate-400 text-xs">
                      No active grant applications.
                    </td>
                  </tr>
                ) : (
                  summary.upcomingGrantDeadlines.map((g) => {
                    const keyDate =
                      g.next_report_due_date || g.application_deadline || g.loi_due_date;
                    const keyLabel = g.next_report_due_date
                      ? 'Report Due'
                      : g.application_deadline
                      ? 'Deadline'
                      : g.loi_due_date
                      ? 'LOI Due'
                      : '';
                    return (
                      <tr key={g.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900 text-xs line-clamp-1">
                            {g.grant_title}
                          </div>
                          <div className="text-[11px] text-slate-500">{g.grantor_name}</div>
                        </td>
                        <td className="px-4 py-2.5">
                          <GrantStatusBadge status={g.status} />
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs font-semibold text-slate-800 whitespace-nowrap">
                          {g.amount_awarded > 0
                            ? formatCurrency(g.amount_awarded, sym)
                            : formatCurrency(g.amount_requested, sym)}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                          {keyDate ? (
                            <div>
                              <span className="font-medium text-slate-800">
                                {formatDateDisplay(keyDate)}
                              </span>
                              <span className="block text-[10px] text-slate-400">{keyLabel}</span>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
