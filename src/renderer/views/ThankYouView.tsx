import React, { useState } from 'react';
import {
  MailCheck,
  Printer,
  FileDown,
  CheckSquare,
  Square,
  Sparkles,
  Image as ImageIcon,
  RotateCcw,
  Save,
} from 'lucide-react';
import type {
  Donation,
  OrgSettings,
  ThankYouLogoPosition,
  ThankYouMethod,
  ThankYouSignatureFont,
} from '../../shared/types';
import {
  formatCurrency,
  formatDateDisplay,
  isUnvaluedInKindDonation,
} from '../../shared/formatters';
import { ThankYouLetterSheet } from '../components/ThankYouLetterSheet';
import { inputCls, labelCls, ThankYouBadge } from '../components/ui';

const todayIso = () => new Date().toISOString().slice(0, 10);

export const ThankYouView: React.FC<{
  donations: Donation[];
  org: OrgSettings;
  onUpdateOrg?: (updated: Partial<OrgSettings>) => Promise<void>;
  onMarkSent: (
    ids: number[],
    sentDate: string,
    method: ThankYouMethod,
    sentBy: string
  ) => Promise<void>;
  onExportPdf: (filename: string) => Promise<void>;
  onPrint: () => Promise<void>;
}> = ({ donations, org, onUpdateOrg, onMarkSent, onExportPdf, onPrint }) => {
  const [filterMode, setFilterMode] = useState<'Pending' | 'Sent' | 'All'>('Pending');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [sentDate, setSentDate] = useState(todayIso());
  const [method, setMethod] = useState<ThankYouMethod>('Mail / Printed Letter');
  const [sentBy, setSentBy] = useState(org.signatory_name || '');
  const [logoEnabled, setLogoEnabled] = useState(org.thank_you_logo_enabled !== false);
  const [logoPosition, setLogoPosition] = useState<ThankYouLogoPosition>(
    org.thank_you_logo_position || 'top-left'
  );
  const [logoHeight, setLogoHeight] = useState<number>(org.thank_you_logo_height || 56);
  const [logoOffsetX, setLogoOffsetX] = useState<number>(org.thank_you_logo_offset_x || 0);
  const [logoOffsetY, setLogoOffsetY] = useState<number>(org.thank_you_logo_offset_y || 0);
  const [signatureEnabled, setSignatureEnabled] = useState<boolean>(
    Boolean(org.thank_you_signature_enabled)
  );
  const [signatureFont, setSignatureFont] = useState<ThankYouSignatureFont>(
    org.thank_you_signature_font || 'Great Vibes'
  );
  const [signatureText, setSignatureText] = useState<string>(
    org.thank_you_signature_text || ''
  );
  const [signatureSize, setSignatureSize] = useState<number>(
    org.thank_you_signature_size || 32
  );
  const [signatureColor, setSignatureColor] = useState<string>(
    org.thank_you_signature_color || '#1e3a8a'
  );
  const [savingLogo, setSavingLogo] = useState(false);

  React.useEffect(() => {
    setLogoEnabled(org.thank_you_logo_enabled !== false);
    setLogoPosition(org.thank_you_logo_position || 'top-left');
    setLogoHeight(org.thank_you_logo_height || 56);
    setLogoOffsetX(org.thank_you_logo_offset_x || 0);
    setLogoOffsetY(org.thank_you_logo_offset_y || 0);
    setSignatureEnabled(Boolean(org.thank_you_signature_enabled));
    setSignatureFont(org.thank_you_signature_font || 'Great Vibes');
    setSignatureText(org.thank_you_signature_text || '');
    setSignatureSize(org.thank_you_signature_size || 32);
    setSignatureColor(org.thank_you_signature_color || '#1e3a8a');
  }, [
    org.thank_you_logo_enabled,
    org.thank_you_logo_position,
    org.thank_you_logo_height,
    org.thank_you_logo_offset_x,
    org.thank_you_logo_offset_y,
    org.thank_you_signature_enabled,
    org.thank_you_signature_font,
    org.thank_you_signature_text,
    org.thank_you_signature_size,
    org.thank_you_signature_color,
  ]);

  const previewOrg: OrgSettings = {
    ...org,
    thank_you_logo_enabled: logoEnabled,
    thank_you_logo_position: logoPosition,
    thank_you_logo_height: logoHeight,
    thank_you_logo_offset_x: logoOffsetX,
    thank_you_logo_offset_y: logoOffsetY,
    thank_you_signature_enabled: signatureEnabled,
    thank_you_signature_font: signatureFont,
    thank_you_signature_text: signatureText,
    thank_you_signature_size: signatureSize,
    thank_you_signature_color: signatureColor,
  };

  const handleSaveLogoLayout = async () => {
    if (!onUpdateOrg || savingLogo) return;
    setSavingLogo(true);
    try {
      await onUpdateOrg({
        thank_you_logo_enabled: logoEnabled,
        thank_you_logo_position: logoPosition,
        thank_you_logo_height: logoHeight,
        thank_you_logo_offset_x: logoOffsetX,
        thank_you_logo_offset_y: logoOffsetY,
        thank_you_signature_enabled: signatureEnabled,
        thank_you_signature_font: signatureFont,
        thank_you_signature_text: signatureText,
        thank_you_signature_size: signatureSize,
        thank_you_signature_color: signatureColor,
      });
    } finally {
      setSavingLogo(false);
    }
  };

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
                      <td className="px-3 py-2.5 text-slate-700">
                        <div>{d.fund_name}</div>
                        {d.in_kind_description && (
                          <div className="text-[11px] text-amber-700">{d.in_kind_description}</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                        {isUnvaluedInKindDonation(d) ? (
                          <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                            In-Kind
                          </span>
                        ) : (
                          formatCurrency(d.amount, sym)
                        )}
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
          {/* Adjustable Logo Positioning Controls */}
          <div className="no-print bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
                <ImageIcon className="w-4 h-4 text-emerald-600" />
                Letterhead Logo &amp; Script Signature
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer mr-2">
                  <input
                    type="checkbox"
                    checked={logoEnabled}
                    onChange={(e) => setLogoEnabled(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  Show Logo
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setLogoPosition('top-left');
                    setLogoHeight(56);
                    setLogoOffsetX(0);
                    setLogoOffsetY(0);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
                {onUpdateOrg && (
                  <button
                    type="button"
                    disabled={savingLogo}
                    onClick={handleSaveLogoLayout}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {savingLogo ? 'Saving...' : 'Save Logo Layout'}
                  </button>
                )}
              </div>
            </div>

            {logoEnabled && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
                <div>
                  <label className={labelCls}>Alignment</label>
                  <div className="inline-flex rounded-lg bg-slate-100 p-1 w-full">
                    {(
                      [
                        { id: 'top-left', label: 'Left' },
                        { id: 'top-center', label: 'Center' },
                        { id: 'top-right', label: 'Right' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setLogoPosition(opt.id)}
                        className={`flex-1 px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                          logoPosition === opt.id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Logo Height ({logoHeight}px)</label>
                  <input
                    type="range"
                    min={28}
                    max={120}
                    step={2}
                    value={logoHeight}
                    onChange={(e) => setLogoHeight(Number(e.target.value))}
                    className="w-full accent-emerald-600 mt-2"
                  />
                </div>

                <div>
                  <label className={labelCls}>
                    Horizontal Offset ({logoOffsetX > 0 ? `+${logoOffsetX}` : logoOffsetX}px)
                  </label>
                  <input
                    type="range"
                    min={-120}
                    max={120}
                    step={2}
                    value={logoOffsetX}
                    onChange={(e) => setLogoOffsetX(Number(e.target.value))}
                    className="w-full accent-emerald-600 mt-2"
                  />
                </div>

                <div>
                  <label className={labelCls}>
                    Vertical Offset ({logoOffsetY > 0 ? `+${logoOffsetY}` : logoOffsetY}px)
                  </label>
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    step={2}
                    value={logoOffsetY}
                    onChange={(e) => setLogoOffsetY(Number(e.target.value))}
                    className="w-full accent-emerald-600 mt-2"
                  />
                </div>
              </div>
            )}

            {/* Script Signature Line Controls */}
            <div className="border-t border-slate-100 pt-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={signatureEnabled}
                    onChange={(e) => setSignatureEnabled(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  Insert Script Signature Line Above Signer Line
                </label>
                {signatureEnabled && (
                  <span
                    style={{
                      fontFamily: `'${signatureFont}', cursive`,
                      fontSize: '22px',
                      color: signatureColor,
                    }}
                  >
                    {(signatureText || org.signatory_name || 'Executive Director').trim()}
                  </span>
                )}
              </div>

              {signatureEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className={labelCls}>Script Font</label>
                    <select
                      className={`${inputCls} py-1.5 text-xs`}
                      value={signatureFont}
                      onChange={(e) =>
                        setSignatureFont(e.target.value as ThankYouSignatureFont)
                      }
                    >
                      <option value="Great Vibes">Great Vibes</option>
                      <option value="Alex Brush">Alex Brush</option>
                      <option value="Auto Signature">Auto Signature</option>
                      <option value="Dancing Script">Dancing Script</option>
                      <option value="Marck Script">Marck Script</option>
                      <option value="Satisfy">Satisfy</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Signature Text (Optional Override)</label>
                    <input
                      className={`${inputCls} py-1.5 text-xs`}
                      value={signatureText}
                      onChange={(e) => setSignatureText(e.target.value)}
                      placeholder={org.signatory_name || 'Defaults to Signatory Name'}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Signature Size ({signatureSize}px)</label>
                    <input
                      type="range"
                      min={20}
                      max={56}
                      step={2}
                      value={signatureSize}
                      onChange={(e) => setSignatureSize(Number(e.target.value))}
                      className="w-full accent-emerald-600 mt-2"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Signature Color</label>
                    <div className="flex items-center gap-1.5 mt-1">
                      {[
                        { hex: '#1e3a8a', label: 'Dark Blue' },
                        { hex: '#0f172a', label: 'Ink Black' },
                        { hex: '#14532d', label: 'Forest Green' },
                        { hex: '#7f1d1d', label: 'Burgundy' },
                      ].map((swatch) => (
                        <button
                          key={swatch.hex}
                          type="button"
                          title={swatch.label}
                          aria-label={swatch.label}
                          onClick={() => setSignatureColor(swatch.hex)}
                          style={{ backgroundColor: swatch.hex }}
                          className={`w-6 h-6 rounded-full border-2 transition ${
                            signatureColor.toLowerCase() === swatch.hex
                              ? 'border-emerald-500 scale-110'
                              : 'border-white shadow-xs'
                          }`}
                        />
                      ))}
                      <input
                        type="color"
                        aria-label="Custom signature color"
                        value={signatureColor}
                        onChange={(e) => setSignatureColor(e.target.value)}
                        className="w-7 h-7 p-0 border border-slate-300 rounded cursor-pointer bg-white"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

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
              <ThankYouLetterSheet
                donation={dn}
                org={previewOrg}
                letterDate={sentDate}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
