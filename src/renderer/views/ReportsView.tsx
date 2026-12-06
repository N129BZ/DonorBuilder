import React, { useEffect, useState } from 'react';
import {
  FileBarChart2,
  Printer,
  FileDown,
  Download,
  Calendar,
} from 'lucide-react';
import type {
  AnnualTaxStatement,
  Donor,
  OrgSettings,
  ReportsBundle,
} from '../../shared/types';
import {
  formatCurrency,
  formatDateDisplay,
  isUnvaluedInKindDonation,
  toCsvString,
} from '../../shared/formatters';
import { api } from '../api';
import { GrantStatusBadge, inputCls, labelCls } from '../components/ui';

type ReportTab =
  | 'financial'
  | 'top-donors'
  | 'retention'
  | 'grants'
  | 'tax-statements';

export const ReportsView: React.FC<{
  donors: Donor[];
  org: OrgSettings;
  onExportPdf: (filename: string) => Promise<void>;
  onPrint: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}> = ({ donors, org, onExportPdf, onPrint, onNotify }) => {
  const currentYear = new Date().getFullYear();
  const [activeTab, setActiveTab] = useState<ReportTab>('financial');
  const [startDate, setStartDate] = useState(`${currentYear}-01-01`);
  const [endDate, setEndDate] = useState(`${currentYear}-12-31`);
  const [taxYear, setTaxYear] = useState(currentYear);
  const [taxDonorId, setTaxDonorId] = useState<string>('all');

  const [bundle, setBundle] = useState<ReportsBundle | null>(null);
  const [taxStatements, setTaxStatements] = useState<AnnualTaxStatement[]>([]);
  const [loading, setLoading] = useState(false);

  const sym = org.currency_symbol || '$';

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.getReportsBundle(startDate, endDate, Number(endDate.slice(0, 4)) || currentYear),
      api.getAnnualTaxStatements(
        taxYear,
        taxDonorId === 'all' ? undefined : Number(taxDonorId)
      ),
    ])
      .then(([b, stmts]) => {
        if (active) {
          setBundle(b);
          setTaxStatements(stmts);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [startDate, endDate, taxYear, taxDonorId, donors.length]);

  const applyPreset = (preset: 'ytd' | 'prior-year' | 'all-time') => {
    if (preset === 'ytd') {
      setStartDate(`${currentYear}-01-01`);
      setEndDate(`${currentYear}-12-31`);
    } else if (preset === 'prior-year') {
      setStartDate(`${currentYear - 1}-01-01`);
      setEndDate(`${currentYear - 1}-12-31`);
    } else {
      setStartDate('2000-01-01');
      setEndDate(`${currentYear + 1}-12-31`);
    }
  };

  const handleExportActiveCsv = async () => {
    if (!bundle) return;
    let filename = `DonorBuilder-Report-${activeTab}.csv`;
    let csv = '';

    if (activeTab === 'financial') {
      filename = `Donations-Summary-${startDate}-to-${endDate}.csv`;
      csv = toCsvString(
        [
          'Receipt #',
          'Date',
          'Donor',
          'Fund',
          'Campaign',
          'Payment Method',
          'Reference',
          'Amount',
          'Tax Deductible',
          'Thank-You Status',
        ],
        bundle.donationsInPeriod.map((d) => [
          d.receipt_number,
          d.donation_date,
          d.donor_display_name,
          d.fund_name,
          d.campaign_name,
          d.payment_method,
          d.reference_number,
          d.amount,
          d.tax_deductible_amount,
          d.thank_you_status,
        ])
      );
    } else if (activeTab === 'top-donors') {
      filename = `Top-Donors-${startDate}-to-${endDate}.csv`;
      csv = toCsvString(
        [
          'Donor',
          'Type',
          'Tier',
          'Email',
          'Phone',
          'Period Gifts',
          'Period Total',
          'Lifetime Total',
          'Last Gift Date',
        ],
        bundle.topDonorsInPeriod.map((d) => [
          d.display_name,
          d.donor_type,
          d.donor_tier,
          d.email,
          d.phone,
          d.period_count,
          d.period_total,
          d.lifetime_total,
          d.last_gift_date,
        ])
      );
    } else if (activeTab === 'retention') {
      filename = `LYBUNT-SYBUNT-Retention-${endDate.slice(0, 4)}.csv`;
      csv = toCsvString(
        [
          'Segment',
          'Donor',
          'Tier',
          'Email',
          'Phone',
          'City',
          'State',
          'Prior Year Total',
          'Lifetime Total',
          'Last Gift Date',
        ],
        [
          ...bundle.lybuntDonors.map((d) => [
            'LYBUNT',
            d.display_name,
            d.donor_tier,
            d.email,
            d.phone,
            d.city,
            d.state,
            d.prior_year_total,
            d.lifetime_total,
            d.last_donation_date,
          ]),
          ...bundle.sybuntDonors.map((d) => [
            'SYBUNT',
            d.display_name,
            d.donor_tier,
            d.email,
            d.phone,
            d.city,
            d.state,
            d.prior_year_total,
            d.lifetime_total,
            d.last_donation_date,
          ]),
        ]
      );
    } else if (activeTab === 'grants') {
      filename = `Grants-Status-Report-${endDate.slice(0, 4)}.csv`;
      csv = toCsvString(
        ['Grant Status', 'Applications Count', 'Total Requested', 'Total Awarded', 'Total Received'],
        bundle.grantsByStatus.map((g) => [
          g.status,
          g.count,
          g.requested,
          g.awarded,
          g.received,
        ])
      );
    } else {
      filename = `Annual-Tax-Statements-${taxYear}.csv`;
      csv = toCsvString(
        ['Tax Year', 'Donor', 'Email', 'Gifts Count', 'Total Contributed', 'Total Tax Deductible'],
        taxStatements.map((s) => [
          s.year,
          s.donor.display_name,
          s.donor.email,
          s.donations.length,
          s.totalAmount,
          s.totalTaxDeductible,
        ])
      );
    }

    const res = await api.saveCsvFile(filename, csv);
    if (!res.canceled && res.filePath) {
      onNotify('success', `Saved CSV report to ${res.filePath}`);
    }
  };

  const periodDonationsTotal =
    bundle?.donationsInPeriod.reduce((acc, d) => acc + d.amount, 0) || 0;
  const periodGrantPaymentsTotal =
    bundle?.grantPaymentsInPeriod.reduce((acc, g) => acc + g.amount, 0) || 0;

  return (
    <div className="space-y-5">
      {/* Screen Header */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <FileBarChart2 className="w-5 h-5 text-emerald-600" />
            Reports &amp; Annual Tax Statements
          </h1>
          <p className="text-sm text-slate-500">
            Generate financial giving summaries, donor retention (LYBUNT/SYBUNT), grant pipeline reports, and IRS year-end statements
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportActiveCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => onExportPdf(`DonorBuilder-Report-${activeTab}.pdf`)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
          >
            <FileDown className="w-4 h-4" />
            Save Report PDF
          </button>
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
          >
            <Printer className="w-4 h-4" />
            Print Report
          </button>
        </div>
      </div>

      {/* Report Selector Tabs & Date Range */}
      <div className="no-print bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-4">
        <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-lg">
          {[
            { id: 'financial', label: 'Financial & Fund Summary' },
            { id: 'top-donors', label: 'Top Donors Ranking' },
            { id: 'retention', label: 'LYBUNT & SYBUNT Retention' },
            { id: 'grants', label: 'Grants & Disbursements' },
            { id: 'tax-statements', label: 'Year-End Tax Statements' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as ReportTab)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition ${activeTab === t.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === 'tax-statements' ? (
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label className={labelCls}>Tax Statement Calendar Year</label>
              <select
                className={inputCls}
                value={taxYear}
                onChange={(e) => setTaxYear(Number(e.target.value))}
              >
                {[currentYear, currentYear - 1, currentYear - 2, currentYear - 3].map((yr) => (
                  <option key={yr} value={yr}>
                    {yr} Tax Year
                  </option>
                ))}
              </select>
            </div>
            <div className="w-72">
              <label className={labelCls}>Filter Specific Donor</label>
              <select
                className={inputCls}
                value={taxDonorId}
                onChange={(e) => setTaxDonorId(e.target.value)}
              >
                <option value="all">All Donors with {taxYear} Contributions</option>
                {donors.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {d.display_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className={labelCls}>Start Date</label>
              <input
                type="date"
                className={inputCls}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>End Date</label>
              <input
                type="date"
                className={inputCls}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyPreset('ytd')}
                className="px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg"
              >
                <Calendar className="w-3.5 h-3.5 inline mr-1" />
                This Year ({currentYear})
              </button>
              <button
                type="button"
                onClick={() => applyPreset('prior-year')}
                className="px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg"
              >
                Last Year ({currentYear - 1})
              </button>
              <button
                type="button"
                onClick={() => applyPreset('all-time')}
                className="px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg"
              >
                All Time
              </button>
            </div>
          </div>
        )}
      </div>

      {loading && <div className="text-xs text-slate-500">Refreshing report data...</div>}

      {/* PRINTABLE REPORT SHEET */}
      {activeTab !== 'tax-statements' && bundle && (
        <div className="bg-white rounded-xl border border-slate-200 p-7 shadow-xs space-y-6">
          {/* Formal Report Header */}
          <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
            <div>
              <h2 className="text-lg font-bold text-slate-900">{org.org_name}</h2>
              <p className="text-xs text-slate-600 font-semibold uppercase tracking-wider mt-0.5">
                {activeTab === 'financial' && 'Financial Giving & Fund Performance Report'}
                {activeTab === 'top-donors' && 'Donor Giving & Major Supporters Report'}
                {activeTab === 'retention' &&
                  `LYBUNT & SYBUNT Donor Retention Report (Ref Year ${endDate.slice(0, 4)})`}
                {activeTab === 'grants' && 'Grant Pipeline, Awards & Disbursements Report'}
              </p>
            </div>
            <div className="text-right text-xs text-slate-500">
              <div>
                Period: {formatDateDisplay(startDate)} – {formatDateDisplay(endDate)}
              </div>
              <div>EIN: {org.ein || 'On File'}</div>
            </div>
          </div>

          {activeTab === 'financial' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                  <span className="text-xs text-slate-500 uppercase font-semibold">
                    Donations in Period ({bundle.donationsInPeriod.length})
                  </span>
                  <p className="text-xl font-bold text-emerald-800 mt-1">
                    {formatCurrency(periodDonationsTotal, sym)}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                  <span className="text-xs text-slate-500 uppercase font-semibold">
                    Grant Payments Received ({bundle.grantPaymentsInPeriod.length})
                  </span>
                  <p className="text-xl font-bold text-indigo-800 mt-1">
                    {formatCurrency(periodGrantPaymentsTotal, sym)}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                  <span className="text-xs text-slate-500 uppercase font-semibold">
                    Combined Total Inflow
                  </span>
                  <p className="text-xl font-bold text-slate-900 mt-1">
                    {formatCurrency(periodDonationsTotal + periodGrantPaymentsTotal, sym)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-xs font-bold uppercase text-slate-700 mb-2">
                    Breakdown by Fund / Designation
                  </h3>
                  <table className="w-full text-xs border border-slate-200">
                    <thead className="bg-slate-50 text-slate-600 font-semibold">
                      <tr>
                        <th className="px-3 py-2 text-left">Fund</th>
                        <th className="px-3 py-2 text-center">Gifts</th>
                        <th className="px-3 py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bundle.donationsByFund.map((f) => (
                        <tr key={f.fund_name}>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {f.fund_name}{' '}
                            {f.is_restricted && (
                              <span className="text-[10px] text-amber-700">(Restricted)</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-center">{f.count}</td>
                          <td className="px-3 py-2 text-right font-semibold">
                            {formatCurrency(f.total, sym)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase text-slate-700 mb-2">
                    Breakdown by Payment Method
                  </h3>
                  <table className="w-full text-xs border border-slate-200">
                    <thead className="bg-slate-50 text-slate-600 font-semibold">
                      <tr>
                        <th className="px-3 py-2 text-left">Payment Method</th>
                        <th className="px-3 py-2 text-center">Count</th>
                        <th className="px-3 py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bundle.donationsByPaymentMethod.map((m) => (
                        <tr key={m.method}>
                          <td className="px-3 py-2 font-medium text-slate-900">{m.method}</td>
                          <td className="px-3 py-2 text-center">{m.count}</td>
                          <td className="px-3 py-2 text-right font-semibold">
                            {formatCurrency(m.total, sym)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase text-slate-700 mb-2">
                  Itemized Donations Ledger ({bundle.donationsInPeriod.length})
                </h3>
                <table className="w-full text-xs border border-slate-200">
                  <thead className="bg-slate-50 text-slate-600 font-semibold">
                    <tr>
                      <th className="px-3 py-2 text-left">Date</th>
                      <th className="px-3 py-2 text-left">Receipt #</th>
                      <th className="px-3 py-2 text-left">Donor</th>
                      <th className="px-3 py-2 text-left">Fund</th>
                      <th className="px-3 py-2 text-left">Method</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bundle.donationsInPeriod.map((dn) => (
                      <tr key={dn.id}>
                        <td className="px-3 py-2">{formatDateDisplay(dn.donation_date)}</td>
                        <td className="px-3 py-2 font-mono">{dn.receipt_number}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {dn.donor_display_name}
                        </td>
                        <td className="px-3 py-2">{dn.fund_name}</td>
                        <td className="px-3 py-2">{dn.payment_method}</td>
                        <td className="px-3 py-2 text-right font-semibold">
                          {formatCurrency(dn.amount, sym)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'top-donors' && (
            <div>
              <table className="w-full text-xs border border-slate-200">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase">
                  <tr>
                    <th className="px-3 py-2.5 text-left">Rank</th>
                    <th className="px-3 py-2.5 text-left">Donor</th>
                    <th className="px-3 py-2.5 text-left">Tier / Type</th>
                    <th className="px-3 py-2.5 text-left">Contact</th>
                    <th className="px-3 py-2.5 text-center">Gifts</th>
                    <th className="px-3 py-2.5 text-right">Period Total</th>
                    <th className="px-3 py-2.5 text-right">Lifetime Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bundle.topDonorsInPeriod.map((d, idx) => (
                    <tr key={d.donor_id}>
                      <td className="px-3 py-2.5 font-bold text-slate-500">#{idx + 1}</td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        {d.display_name}
                      </td>
                      <td className="px-3 py-2.5">
                        {d.donor_tier} ({d.donor_type})
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {[d.email, d.phone].filter(Boolean).join(' • ') || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-center">{d.period_count}</td>
                      <td className="px-3 py-2.5 text-right font-bold text-emerald-800">
                        {formatCurrency(d.period_total, sym)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium">
                        {formatCurrency(d.lifetime_total, sym)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'retention' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-1">
                  LYBUNT Donors — Gave Last Year, Not Yet Renewed This Year (
                  {bundle.lybuntDonors.length})
                </h3>
                <p className="text-xs text-slate-500 mb-2">
                  High-priority warm supporters who contributed in the prior year and have $0 recorded in the reference year.
                </p>
                <table className="w-full text-xs border border-slate-200">
                  <thead className="bg-amber-50 text-amber-900 font-semibold">
                    <tr>
                      <th className="px-3 py-2 text-left">Donor</th>
                      <th className="px-3 py-2 text-left">Contact</th>
                      <th className="px-3 py-2 text-left">Last Gift Date</th>
                      <th className="px-3 py-2 text-right">Last Year Gift</th>
                      <th className="px-3 py-2 text-right">Lifetime Giving</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bundle.lybuntDonors.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-4 text-center text-slate-400">
                          No LYBUNT lapsed donors found!
                        </td>
                      </tr>
                    ) : (
                      bundle.lybuntDonors.map((d) => (
                        <tr key={d.id}>
                          <td className="px-3 py-2 font-semibold text-slate-900">
                            {d.display_name}
                          </td>
                          <td className="px-3 py-2 text-slate-600">
                            {[d.email, d.phone].filter(Boolean).join(' • ')}
                          </td>
                          <td className="px-3 py-2">{formatDateDisplay(d.last_donation_date)}</td>
                          <td className="px-3 py-2 text-right font-semibold">
                            {formatCurrency(d.prior_year_total, sym)}
                          </td>
                          <td className="px-3 py-2 text-right font-bold">
                            {formatCurrency(d.lifetime_total, sym)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-1">
                  SYBUNT Donors — Gave Some Prior Year, Not Yet This Year (
                  {bundle.sybuntDonors.length})
                </h3>
                <table className="w-full text-xs border border-slate-200">
                  <thead className="bg-slate-50 text-slate-600 font-semibold">
                    <tr>
                      <th className="px-3 py-2 text-left">Donor</th>
                      <th className="px-3 py-2 text-left">Contact</th>
                      <th className="px-3 py-2 text-left">Last Gift Date</th>
                      <th className="px-3 py-2 text-right">Lifetime Giving</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bundle.sybuntDonors.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3 py-4 text-center text-slate-400">
                          No SYBUNT donors found.
                        </td>
                      </tr>
                    ) : (
                      bundle.sybuntDonors.map((d) => (
                        <tr key={d.id}>
                          <td className="px-3 py-2 font-semibold text-slate-900">
                            {d.display_name}
                          </td>
                          <td className="px-3 py-2 text-slate-600">
                            {[d.email, d.phone].filter(Boolean).join(' • ')}
                          </td>
                          <td className="px-3 py-2">{formatDateDisplay(d.last_donation_date)}</td>
                          <td className="px-3 py-2 text-right font-bold">
                            {formatCurrency(d.lifetime_total, sym)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'grants' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xs font-bold uppercase text-slate-700 mb-2">
                  Grant Applications &amp; Awards by Stage
                </h3>
                <table className="w-full text-xs border border-slate-200">
                  <thead className="bg-slate-50 text-slate-600 font-semibold">
                    <tr>
                      <th className="px-3 py-2 text-left">Pipeline Stage</th>
                      <th className="px-3 py-2 text-center">Applications</th>
                      <th className="px-3 py-2 text-right">Amount Requested</th>
                      <th className="px-3 py-2 text-right">Amount Awarded</th>
                      <th className="px-3 py-2 text-right">Disbursed / Received</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bundle.grantsByStatus.map((g) => (
                      <tr key={g.status}>
                        <td className="px-3 py-2">
                          <GrantStatusBadge status={g.status} />
                        </td>
                        <td className="px-3 py-2 text-center font-semibold">{g.count}</td>
                        <td className="px-3 py-2 text-right">
                          {formatCurrency(g.requested, sym)}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-indigo-800">
                          {formatCurrency(g.awarded, sym)}
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-emerald-700">
                          {formatCurrency(g.received, sym)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase text-slate-700 mb-2">
                  Grant Payments Received in Selected Period ({bundle.grantPaymentsInPeriod.length})
                </h3>
                <table className="w-full text-xs border border-slate-200">
                  <thead className="bg-slate-50 text-slate-600 font-semibold">
                    <tr>
                      <th className="px-3 py-2 text-left">Date</th>
                      <th className="px-3 py-2 text-left">Grantor</th>
                      <th className="px-3 py-2 text-left">Grant Title</th>
                      <th className="px-3 py-2 text-left">Method / Ref</th>
                      <th className="px-3 py-2 text-right">Amount Received</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bundle.grantPaymentsInPeriod.map((gp) => (
                      <tr key={gp.id}>
                        <td className="px-3 py-2">{formatDateDisplay(gp.payment_date)}</td>
                        <td className="px-3 py-2 font-semibold">{gp.grantor_name}</td>
                        <td className="px-3 py-2">{gp.grant_title}</td>
                        <td className="px-3 py-2">
                          {gp.payment_method} {gp.reference_number ? `(${gp.reference_number})` : ''}
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-emerald-700">
                          {formatCurrency(gp.amount, sym)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ANNUAL TAX STATEMENTS PRINTABLE STACK */}
      {activeTab === 'tax-statements' && (
        <div className="space-y-6">
          {taxStatements.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-400">
              No donor contributions recorded for tax year {taxYear}.
            </div>
          ) : (
            taxStatements.map((stmt, idx) => (
              <div
                key={stmt.donor.id}
                className={`bg-white rounded-xl border border-slate-300 p-8 shadow-xs max-w-3xl mx-auto space-y-6 ${idx < taxStatements.length - 1 ? 'print-page-break' : ''
                  }`}
              >
                <div className="border-b-2 border-emerald-800 pb-4 flex justify-between items-start">
                  <div>
                    <h2 className="text-xl font-bold text-emerald-950">{org.org_name}</h2>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-600 mt-0.5">
                      {stmt.year} Annual Charitable Contribution Statement
                    </p>
                  </div>
                  <div className="text-right text-xs text-slate-600">
                    <div>{org.address_line1}</div>
                    <div>{[org.city, org.state, org.postal_code].filter(Boolean).join(', ')}</div>
                    <div className="font-semibold">Tax ID / EIN: {org.ein}</div>
                  </div>
                </div>

                <div className="flex justify-between text-sm">
                  <div>
                    <div className="font-bold text-slate-900">{stmt.donor.envelope_name}</div>
                    {stmt.donor.address_line1 && <div>{stmt.donor.address_line1}</div>}
                    {stmt.donor.address_line2 && <div>{stmt.donor.address_line2}</div>}
                    {(stmt.donor.city || stmt.donor.state) && (
                      <div>
                        {[stmt.donor.city, stmt.donor.state, stmt.donor.postal_code]
                          .filter(Boolean)
                          .join(', ')}
                      </div>
                    )}
                  </div>
                  <div className="text-right text-xs text-slate-500">
                    <div>Statement Year: {stmt.year}</div>
                    <div>Total Gifts: {stmt.donations.length}</div>
                  </div>
                </div>

                <p className="text-sm text-slate-800 leading-relaxed">
                  Dear {stmt.donor.salutation || 'Friend'}, thank you for your generous support of{' '}
                  <strong>{org.org_name}</strong> during {stmt.year}. Below is your official
                  itemized annual contribution record for tax filing purposes.
                </p>

                <table className="w-full text-xs border border-slate-200">
                  <thead className="bg-slate-50 text-slate-600 font-semibold">
                    <tr>
                      <th className="px-3 py-2 text-left">Date</th>
                      <th className="px-3 py-2 text-left">Receipt #</th>
                      <th className="px-3 py-2 text-left">Fund / Designation</th>
                      <th className="px-3 py-2 text-left">Method</th>
                      <th className="px-3 py-2 text-right">Gift Amount</th>
                      <th className="px-3 py-2 text-right">Tax-Deductible</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stmt.donations.map((dn) => (
                      <tr key={dn.id}>
                        <td className="px-3 py-2">{formatDateDisplay(dn.donation_date)}</td>
                        <td className="px-3 py-2 font-mono">{dn.receipt_number}</td>
                        <td className="px-3 py-2">
                          <div>{dn.fund_name}</div>
                          {dn.in_kind_description && (
                            <div className="text-[11px] text-slate-500">
                              In-Kind: {dn.in_kind_description}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2">{dn.payment_method}</td>
                        <td className="px-3 py-2 text-right">
                          {isUnvaluedInKindDonation(dn)
                            ? 'In-Kind (Non-Cash)'
                            : formatCurrency(dn.amount, sym)}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold">
                          {isUnvaluedInKindDonation(dn)
                            ? 'Donor Valued'
                            : formatCurrency(dn.tax_deductible_amount, sym)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-emerald-50 font-bold text-slate-900">
                    <tr>
                      <td colSpan={4} className="px-3 py-2.5 text-right">
                        {stmt.year} Annual Totals:
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {formatCurrency(stmt.totalAmount, sym)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-emerald-900">
                        {formatCurrency(stmt.totalTaxDeductible, sym)}
                      </td>
                    </tr>
                  </tfoot>
                </table>

                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-600 leading-relaxed">
                  {org.tax_statement_boilerplate
                    .replace(/\{\{org_name\}\}/g, org.org_name)
                    .replace(/\{\{ein\}\}/g, org.ein || 'On File')}
                </div>

                <div className="pt-2 text-xs text-slate-800">
                  <div className="font-semibold">{org.signatory_name}</div>
                  <div className="text-slate-500">
                    {org.signatory_title}, {org.org_name}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
