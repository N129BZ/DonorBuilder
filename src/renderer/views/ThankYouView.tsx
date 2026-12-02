import React, { useState } from 'react';
import {
  MailCheck,
  Printer,
  FileDown,
  CheckSquare,
  Square,
  Sparkles,
} from 'lucide-react';
import type { Donation, OrgSettings, ThankYouMethod } from '../../shared/types';
import {
  formatCurrency,
  formatDateDisplay,
  renderThankYouLetterBody,
} from '../../shared/formatters';
import { inputCls, labelCls, ThankYouBadge } from '../components/ui';

const todayIso = () => new Date().toISOString().slice(0, 10);

export const ThankYouView: React.FC<{
  donations: Donation[];
  org: OrgSettings;
  onMarkSent: (
    ids: number[],
    sentDate: string,
    method: ThankYouMethod,
    sentBy: string
  ) => Promise<void>;
  onExportPdf: (filename: string) => Promise<void>;
  onPrint: () => Promise<void>;
}> = ({ donations, org, onMarkSent, onExportPdf, onPrint }) => {
  const [filterMode, setFilterMode] = useState<'Pending' | 'Sent' | 'All'>('Pending');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [sentDate, setSentDate] = useState(todayIso());
  const [method, setMethod] = useState<ThankYouMethod>('Mail / Printed Letter');
  const [sentBy, setSentBy] = useState(org.signatory_name || '');

  const visibleDonations = donations.filter((d) =>
    filterMode === 'All' ? true : d.thank_you_status === filterMode
  );

  // Auto-select pending donations on first load
  React.useEffect(() => {
    const pending = donations
      .filter((d) => d.thank_you_status === 'Pending')
      .map((d) => d.id);
    setSelectedIds(new Set(pending));
  }, [donations.length]);

  const toggleId = (id: number) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const toggleAllVisible = () => {
    const allSelected =
      visibleDonations.length > 0 && visibleDonations.every((d) => selectedIds.has(d.id));
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visibleDonations.map((d) => d.id)));
    }
  };

  const selectedDonations = donations.filter((d) => selectedIds.has(d.id));
  const sym = org.currency_symbol || '$';

  return (
    <div className="space-y-6">
      {/* Control Header */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <MailCheck className="w-5 h-5 text-emerald-600" />
            Thank-You Letters &amp; Tax Acknowledgments Queue
          </h1>
          <p className="text-sm text-slate-500">
            Track pending acknowledgments, batch-generate personalized letters &amp; IRS receipts, and log sent dates
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={selectedDonations.length === 0}
            onClick={() => onExportPdf(`ThankYou-Letters-Batch-${todayIso()}.pdf`)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40"
          >
            <FileDown className="w-4 h-4" />
            Save Selected Letters as PDF ({selectedDonations.length})
          </button>
          <button
            type="button"
            disabled={selectedDonations.length === 0}
            onClick={onPrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-40"
          >
            <Printer className="w-4 h-4" />
            Print Selected Letters ({selectedDonations.length})
          </button>
        </div>
      </div>

      {/* Queue Controls & Batch Mark Sent Bar */}
      <div className="no-print bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            {(['Pending', 'Sent', 'All'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterMode(tab)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition ${
                  filterMode === tab
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'Pending'
                  ? `Pending Letters (${
                      donations.filter((d) => d.thank_you_status === 'Pending').length
                    })`
                  : tab === 'Sent'
                  ? `Sent History (${
                      donations.filter((d) => d.thank_you_status === 'Sent').length
                    })`
                  : `All Donations (${donations.length})`}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-end gap-2.5">
            <div>
              <label className={labelCls}>Sent Date</label>
              <input
                type="date"
                className={`${inputCls} py-1.5 text-xs`}
                value={sentDate}
                onChange={(e) => setSentDate(e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>Delivery Method</label>
              <select
                className={`${inputCls} py-1.5 text-xs`}
                value={method}
                onChange={(e) => setMethod(e.target.value as ThankYouMethod)}
              >
                <option value="Mail / Printed Letter">Mail / Printed Letter</option>
                <option value="Email">Email</option>
                <option value="Hand-Delivered">Hand-Delivered</option>
                <option value="Phone Call">Phone Call</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Sent / Signed By</label>
              <input
                className={`${inputCls} py-1.5 text-xs`}
                value={sentBy}
                onChange={(e) => setSentBy(e.target.value)}
              />
            </div>
            <button
              type="button"
              disabled={selectedIds.size === 0}
              onClick={async () => {
                await onMarkSent(Array.from(selectedIds), sentDate, method, sentBy);
                setSelectedIds(new Set());
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-40"
            >
              <MailCheck className="w-4 h-4" />
              Mark {selectedIds.size} Selected as Sent
            </button>
          </div>
        </div>

        {/* Selection Table */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase">
              <tr>
                <th className="px-3 py-2.5 w-10">
                  <button
                    type="button"
                    onClick={toggleAllVisible}
                    className="text-slate-500 hover:text-slate-900"
                  >
                    {visibleDonations.length > 0 &&
                    visibleDonations.every((d) => selectedIds.has(d.id)) ? (
                      <CheckSquare className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </th>
                <th className="px-3 py-2.5">Gift Date</th>
                <th className="px-3 py-2.5">Donor &amp; Mailing Address</th>
                <th className="px-3 py-2.5">Fund</th>
                <th className="px-3 py-2.5 text-right">Amount</th>
                <th className="px-3 py-2.5">Current Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleDonations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    {filterMode === 'Pending'
                      ? 'All caught up! Every donation has been acknowledged.'
                      : 'No donations in this view.'}
                  </td>
                </tr>
              ) : (
                visibleDonations.map((d) => {
                  const checked = selectedIds.has(d.id);
                  return (
                    <tr
                      key={d.id}
                      onClick={() => toggleId(d.id)}
                      className={`cursor-pointer transition ${
                        checked ? 'bg-emerald-50/50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-3 py-2.5">
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400" />
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="font-medium text-slate-900">
                          {formatDateDisplay(d.donation_date)}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {d.receipt_number}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900">{d.donor_display_name}</div>
                        <div className="text-slate-500">
                          {[d.donor_address_line1, d.donor_city, d.donor_state, d.donor_postal_code]
                            .filter(Boolean)
                            .join(', ') || 'No street address on file'}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">{d.fund_name}</td>
                      <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                        {formatCurrency(d.amount, sym)}
                      </td>
                      <td className="px-3 py-2.5">
                        <ThankYouBadge
                          status={d.thank_you_status}
                          sentDate={d.thank_you_sent_date}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Printable Batch Letters Preview */}
      {selectedDonations.length > 0 && (
        <div className="space-y-6">
          <div className="no-print flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            Print-Ready Letter Preview ({selectedDonations.length} Page
            {selectedDonations.length === 1 ? '' : 's'})
          </div>

          {selectedDonations.map((dn, idx) => (
            <div
              key={dn.id}
              className={`bg-white rounded-xl border border-slate-300 shadow-xs p-8 max-w-3xl mx-auto ${
                idx < selectedDonations.length - 1 ? 'print-page-break' : ''
              }`}
            >
              <div className="border-b-2 border-emerald-700 pb-4 flex justify-between items-start mb-6">
                <div>
                  <h2 className="text-xl font-bold text-emerald-900">{org.org_name}</h2>
                  {org.tagline && <p className="text-xs text-slate-600">{org.tagline}</p>}
                </div>
                <div className="text-right text-xs text-slate-600">
                  <div>{org.address_line1}</div>
                  <div>
                    {[org.city, org.state, org.postal_code].filter(Boolean).join(', ')}
                  </div>
                  {org.phone && <div>{org.phone}</div>}
                  {org.ein && <div className="font-semibold">EIN: {org.ein}</div>}
                </div>
              </div>

              <div className="flex justify-between text-sm mb-6">
                <div className="space-y-0.5">
                  <div className="font-semibold">{dn.donor_envelope_name}</div>
                  {dn.donor_address_line1 && <div>{dn.donor_address_line1}</div>}
                  {dn.donor_address_line2 && <div>{dn.donor_address_line2}</div>}
                  {(dn.donor_city || dn.donor_state) && (
                    <div>
                      {[dn.donor_city, dn.donor_state, dn.donor_postal_code]
                        .filter(Boolean)
                        .join(', ')}
                    </div>
                  )}
                </div>
                <div className="text-right text-xs text-slate-600">
                  <div>Date: {formatDateDisplay(sentDate)}</div>
                  <div className="font-mono mt-0.5">Receipt #: {dn.receipt_number}</div>
                </div>
              </div>

              <div className="whitespace-pre-line text-sm leading-relaxed text-slate-900 mb-6">
                {renderThankYouLetterBody(dn, org)}
              </div>

              <div className="pt-4 border-t border-dashed border-slate-300 bg-slate-50 rounded-lg p-4 text-xs">
                <div className="font-bold uppercase text-slate-700 mb-2">
                  Official Tax Contribution Receipt
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <span className="text-slate-500 block">Receipt #</span>
                    <span className="font-mono font-semibold">{dn.receipt_number}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Date Received</span>
                    <span className="font-semibold">{formatDateDisplay(dn.donation_date)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Gift Amount</span>
                    <span className="font-semibold">{formatCurrency(dn.amount, sym)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Tax-Deductible</span>
                    <span className="font-bold text-emerald-800">
                      {formatCurrency(dn.tax_deductible_amount, sym)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
