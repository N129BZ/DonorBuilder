import React, { useEffect, useState } from 'react';
import type { Donation, OrgSettings } from '../../shared/types';
import {
  formatCurrency,
  formatDateDisplay,
  isUnvaluedInKindDonation,
  renderThankYouLetterBody,
} from '../../shared/formatters';

export const ThankYouLetterSheet: React.FC<{
  donation: Donation;
  org: OrgSettings;
  letterDate: string;
}> = ({ donation, org, letterDate }) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [org.thank_you_logo_url]);

  const sym = org.currency_symbol || '$';
  const showLogo = org.thank_you_logo_enabled !== false;
  const logoUrl = (org.thank_you_logo_url ?? './images/donorbuilder-icon.svg').trim();
  const logoPos = org.thank_you_logo_position || 'top-left';
  const logoHeight = Math.min(140, Math.max(24, org.thank_you_logo_height || 56));
  const offsetX = org.thank_you_logo_offset_x || 0;
  const offsetY = org.thank_you_logo_offset_y || 0;

  const showSignature = Boolean(org.thank_you_signature_enabled);
  const signatureFont = org.thank_you_signature_font || 'Great Vibes';
  const signatureSize = Math.min(56, Math.max(20, org.thank_you_signature_size || 32));
  const signatureColor = org.thank_you_signature_color || '#1e3a8a';
  const signatureText = (
    org.thank_you_signature_text ||
    org.signatory_name ||
    'Executive Director'
  ).trim();

  const renderBodyWithSignature = () => {
    if (!showSignature || !signatureText) {
      return (
        <div className="whitespace-pre-line text-sm leading-relaxed text-slate-900">
          {renderThankYouLetterBody(donation, org)}
        </div>
      );
    }

    const sigBlock = (
      <div
        data-testid="thank-you-script-signature"
        style={{
          fontFamily: `'${signatureFont}', cursive`,
          fontSize: `${signatureSize}px`,
          color: signatureColor,
          lineHeight: 1.15,
        }}
        className="pt-2 pb-0.5 select-none"
      >
        {signatureText}
      </div>
    );

    const rawTemplate = org.thank_you_template || '';
    const sigToken = '{{signature}}';
    const signerToken = '{{signatory_name}}';

    if (rawTemplate.includes(sigToken)) {
      const idx = rawTemplate.indexOf(sigToken);
      const before = renderThankYouLetterBody(donation, {
        ...org,
        thank_you_template: rawTemplate.slice(0, idx).replace(/\n+$/, ''),
      });
      const after = renderThankYouLetterBody(donation, {
        ...org,
        thank_you_template: rawTemplate.slice(idx + sigToken.length).replace(/^\n+/, ''),
      });
      return (
        <div className="text-sm leading-relaxed text-slate-900">
          {before && <div className="whitespace-pre-line">{before}</div>}
          {sigBlock}
          {after && <div className="whitespace-pre-line">{after}</div>}
        </div>
      );
    }

    if (rawTemplate.includes(signerToken) || !rawTemplate) {
      const effectiveTemplate =
        rawTemplate ||
        `Dear {{salutation}},\n\nOn behalf of everyone at {{org_name}}, thank you sincerely for your generous contribution of {{amount}} received on {{donation_date}} in support of our {{fund_name}}.{{tribute_note}}\n\nYour partnership directly sustains our mission and makes a lasting, measurable impact in our community.\n\n{{tax_statement}}\n\nWith heartfelt gratitude,\n\n{{signatory_name}}\n{{signatory_title}}\n{{org_name}}`;
      const idx = effectiveTemplate.indexOf(signerToken);
      if (idx !== -1) {
        const before = renderThankYouLetterBody(donation, {
          ...org,
          thank_you_template: effectiveTemplate.slice(0, idx).replace(/\n+$/, ''),
        });
        const after = renderThankYouLetterBody(donation, {
          ...org,
          thank_you_template: effectiveTemplate.slice(idx),
        });
        return (
          <div className="text-sm leading-relaxed text-slate-900">
            {before && <div className="whitespace-pre-line">{before}</div>}
            {sigBlock}
            {after && <div className="whitespace-pre-line">{after}</div>}
          </div>
        );
      }
    }

    return (
      <div className="text-sm leading-relaxed text-slate-900">
        <div className="whitespace-pre-line">{renderThankYouLetterBody(donation, org)}</div>
        {sigBlock}
      </div>
    );
  };

  const justifyClass =
    logoPos === 'top-center'
      ? 'justify-center'
      : logoPos === 'top-right'
      ? 'justify-end'
      : 'justify-start';

  return (
    <div className="space-y-6 text-slate-900">
      {showLogo && (
        <div
          data-testid="thank-you-logo-container"
          className={`flex ${justifyClass} overflow-visible`}
        >
          <div
            style={{
              transform: `translate(${offsetX}px, ${offsetY}px)`,
            }}
            className="inline-flex items-center"
          >
            {logoUrl && !imgError ? (
              <img
                src={logoUrl}
                alt={org.org_name ? `${org.org_name} logo` : 'Organization Logo'}
                onError={() => setImgError(true)}
                style={{ height: `${logoHeight}px` }}
                className="w-auto max-w-full object-contain select-none"
              />
            ) : (
              <div
                data-testid="thank-you-logo-placeholder"
                style={{ height: `${logoHeight}px`, minWidth: `${Math.round(logoHeight * 2.4)}px` }}
                className="px-4 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 text-slate-400 text-xs font-semibold flex items-center justify-center"
              >
                Organization Logo Placeholder
              </div>
            )}
          </div>
        </div>
      )}

      <div className="border-b-2 border-emerald-700 pb-4 flex justify-between items-start">
        <div>
          <h2 className="text-xl font-bold text-emerald-900">{org.org_name}</h2>
          {org.tagline && <p className="text-xs text-slate-600">{org.tagline}</p>}
        </div>
        <div className="text-right text-xs text-slate-600">
          <div>{org.address_line1}</div>
          <div>{[org.city, org.state, org.postal_code].filter(Boolean).join(', ')}</div>
          {org.phone && <div>{org.phone}</div>}
          {org.ein && <div className="font-semibold">EIN: {org.ein}</div>}
        </div>
      </div>

      <div className="flex justify-between text-sm">
        <div className="space-y-0.5">
          <div className="font-semibold">{donation.donor_envelope_name}</div>
          {donation.donor_address_line1 && <div>{donation.donor_address_line1}</div>}
          {donation.donor_address_line2 && <div>{donation.donor_address_line2}</div>}
          {(donation.donor_city || donation.donor_state) && (
            <div>
              {[donation.donor_city, donation.donor_state, donation.donor_postal_code]
                .filter(Boolean)
                .join(', ')}
            </div>
          )}
        </div>
        <div className="text-right text-xs text-slate-600">
          <div>Date: {formatDateDisplay(letterDate)}</div>
          <div className="font-mono mt-0.5">Receipt #: {donation.receipt_number}</div>
        </div>
      </div>

      {renderBodyWithSignature()}

      <div className="pt-4 border-t border-dashed border-slate-300 bg-slate-50 rounded-lg p-4 text-xs">
        <div className="font-bold uppercase text-slate-700 mb-2">
          Official Tax Contribution Receipt
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <span className="text-slate-500 block">Receipt #</span>
            <span className="font-mono font-semibold">{donation.receipt_number}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Date Received</span>
            <span className="font-semibold">{formatDateDisplay(donation.donation_date)}</span>
          </div>
          <div>
            <span className="text-slate-500 block">
              {isUnvaluedInKindDonation(donation) ? 'In-Kind Gift' : 'Gift Amount'}
            </span>
            <span className="font-semibold">
              {isUnvaluedInKindDonation(donation)
                ? donation.in_kind_description || 'Non-Cash Item'
                : formatCurrency(donation.amount, sym)}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Tax-Deductible</span>
            <span className="font-bold text-emerald-800">
              {isUnvaluedInKindDonation(donation)
                ? 'Donor Valued (Non-Cash)'
                : formatCurrency(donation.tax_deductible_amount, sym)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
