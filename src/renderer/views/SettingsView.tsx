import React, { useState } from 'react';
import {
  Building2,
  Save,
  Database,
  HardDriveDownload,
  FileJson,
  FileText,
  Lock,
  ArrowLeft,
  ImagePlus,
} from 'lucide-react';
import type { AppView, OrgSettings } from '../../shared/types';
import { api, type AppInfo } from '../api';
import { inputCls, labelCls } from '../components/ui';

export const SettingsView: React.FC<{
  org: OrgSettings;
  appInfo: AppInfo | null;
  onSaveOrg: (updated: Partial<OrgSettings>) => Promise<void>;
  onBackupDb: () => Promise<void>;
  onExportJsonArchive: () => Promise<void>;
  onNavigate: (view: AppView) => void;
  onBackToAdmin?: () => void;
}> = ({
  org,
  appInfo,
  onSaveOrg,
  onBackupDb,
  onExportJsonArchive,
  onNavigate,
  onBackToAdmin,
}) => {
    const [form, setForm] = useState<OrgSettings>(org);

    React.useEffect(() => {
      setForm(org);
    }, [org]);

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      await onSaveOrg(form);
    };

    const mergePlaceholders = [
      '{{salutation}}',
      '{{donor_name}}',
      '{{amount}}',
      '{{tax_deductible_amount}}',
      '{{donation_date}}',
      '{{fund_name}}',
      '{{receipt_number}}',
      '{{tribute_note}}',
      '{{tax_statement}}',
      '{{org_name}}',
      '{{ein}}',
      '{{signatory_name}}',
      '{{signatory_title}}',
    ];

    return (
      <div className="space-y-6 max-w-5xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-emerald-600" />
              Organization &amp; Tax Receipt Settings
            </h1>
            <p className="text-sm text-slate-500">
              Configure your non-profit identity, return mailing address, and IRS 501(c)(3) acknowledgment letter templates
            </p>
          </div>
          {onBackToAdmin && (
            <button
              type="button"
              onClick={onBackToAdmin}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Administrator Console
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
              Non-Profit Organization Profile &amp; Return Mailing Address
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className={labelCls}>Organization Legal / Display Name *</label>
                <input
                  required
                  className={inputCls}
                  value={form.org_name}
                  onChange={(e) => setForm({ ...form, org_name: e.target.value })}
                  placeholder="Enter your non-profit organization name"
                />
              </div>
              <div>
                <label className={labelCls}>EIN / Tax ID Number</label>
                <input
                  className={inputCls}
                  value={form.ein}
                  onChange={(e) => setForm({ ...form, ein: e.target.value })}
                  placeholder="XX-XXXXXXX"
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Mission Tagline</label>
              <input
                className={inputCls}
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Street Address Line 1</label>
                <input
                  className={inputCls}
                  value={form.address_line1}
                  onChange={(e) => setForm({ ...form, address_line1: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Address Line 2 (Suite / PO Box)</label>
                <input
                  className={inputCls}
                  value={form.address_line2}
                  onChange={(e) => setForm({ ...form, address_line2: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className={labelCls}>City</label>
                <input
                  className={inputCls}
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>State / Province</label>
                <input
                  className={inputCls}
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>ZIP / Postal Code</label>
                <input
                  className={inputCls}
                  value={form.postal_code}
                  onChange={(e) => setForm({ ...form, postal_code: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Country</label>
                <input
                  className={inputCls}
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>Phone</label>
                <input
                  className={inputCls}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Email</label>
                <input
                  className={inputCls}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Website</label>
                <input
                  className={inputCls}
                  value={form.website}
                  onChange={(e) => setForm({ ...form, website: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Thank-You Letter & Tax Receipt Template */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2.5">
              <FileText className="w-4 h-4 text-emerald-600" />
              Thank-You Letter &amp; IRS Tax Acknowledgment Template
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>Default Letter Signer Name</label>
                <input
                  className={inputCls}
                  value={form.signatory_name}
                  onChange={(e) => setForm({ ...form, signatory_name: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Signer Title</label>
                <input
                  className={inputCls}
                  value={form.signatory_title}
                  onChange={(e) => setForm({ ...form, signatory_title: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Currency Symbol</label>
                <input
                  className={inputCls}
                  value={form.currency_symbol}
                  onChange={(e) => setForm({ ...form, currency_symbol: e.target.value })}
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-800">
                    Thank-You Letterhead Logo &amp; Positioning
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Customize the logo image and its position on printed/PDF thank-you letters.
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.thank_you_logo_enabled !== false}
                    onChange={(e) =>
                      setForm({ ...form, thank_you_logo_enabled: e.target.checked })
                    }
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  Show Logo on Thank-You Letters
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className={labelCls}>Logo Image Path / URL</label>
                  <div className="flex gap-2">
                    <input
                      className={inputCls}
                      value={form.thank_you_logo_url}
                      onChange={(e) => setForm({ ...form, thank_you_logo_url: e.target.value })}
                      placeholder="./images/donorbuilder-icon.svg"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await api.importLogoImage();
                        if (!res.canceled && res.logoUrl) {
                          setForm({ ...form, thank_you_logo_url: res.logoUrl });
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-xs font-medium text-emerald-800 hover:bg-emerald-100 shrink-0"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      Import Image...
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, thank_you_logo_url: './images/donorbuilder-icon.svg' })
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                    >
                      Use Default
                    </button>
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Alignment</label>
                  <select
                    className={inputCls}
                    value={form.thank_you_logo_position || 'top-left'}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        thank_you_logo_position: e.target.value as OrgSettings['thank_you_logo_position'],
                      })
                    }
                  >
                    <option value="top-left">Top Left</option>
                    <option value="top-center">Top Center</option>
                    <option value="top-right">Top Right</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>
                    Logo Height ({form.thank_you_logo_height || 56}px)
                  </label>
                  <input
                    type="range"
                    min={28}
                    max={120}
                    step={2}
                    value={form.thank_you_logo_height || 56}
                    onChange={(e) =>
                      setForm({ ...form, thank_you_logo_height: Number(e.target.value) })
                    }
                    className="w-full accent-emerald-600 mt-1"
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Horizontal Offset ({form.thank_you_logo_offset_x || 0}px)
                  </label>
                  <input
                    type="range"
                    min={-120}
                    max={120}
                    step={2}
                    value={form.thank_you_logo_offset_x || 0}
                    onChange={(e) =>
                      setForm({ ...form, thank_you_logo_offset_x: Number(e.target.value) })
                    }
                    className="w-full accent-emerald-600 mt-1"
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Vertical Offset ({form.thank_you_logo_offset_y || 0}px)
                  </label>
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    step={2}
                    value={form.thank_you_logo_offset_y || 0}
                    onChange={(e) =>
                      setForm({ ...form, thank_you_logo_offset_y: Number(e.target.value) })
                    }
                    className="w-full accent-emerald-600 mt-1"
                  />
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3 space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.thank_you_signature_enabled)}
                    onChange={(e) =>
                      setForm({ ...form, thank_you_signature_enabled: e.target.checked })
                    }
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  Insert Script Signature Line Above Signer Line
                </label>

                {form.thank_you_signature_enabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className={labelCls}>Script Font</label>
                      <select
                        className={inputCls}
                        value={form.thank_you_signature_font || 'Great Vibes'}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            thank_you_signature_font: e.target
                              .value as OrgSettings['thank_you_signature_font'],
                          })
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
                      <label className={labelCls}>Signature Text (Optional)</label>
                      <input
                        className={inputCls}
                        value={form.thank_you_signature_text || ''}
                        onChange={(e) =>
                          setForm({ ...form, thank_you_signature_text: e.target.value })
                        }
                        placeholder={form.signatory_name || 'Defaults to Signatory Name'}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>
                        Signature Size ({form.thank_you_signature_size || 32}px)
                      </label>
                      <input
                        type="range"
                        min={20}
                        max={56}
                        step={2}
                        value={form.thank_you_signature_size || 32}
                        onChange={(e) =>
                          setForm({ ...form, thank_you_signature_size: Number(e.target.value) })
                        }
                        className="w-full accent-emerald-600 mt-1"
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
                            onClick={() =>
                              setForm({ ...form, thank_you_signature_color: swatch.hex })
                            }
                            style={{ backgroundColor: swatch.hex }}
                            className={`w-6 h-6 rounded-full border-2 transition ${
                              (form.thank_you_signature_color || '#1e3a8a').toLowerCase() ===
                              swatch.hex
                                ? 'border-emerald-500 scale-110'
                                : 'border-white shadow-xs'
                            }`}
                          />
                        ))}
                        <input
                          type="color"
                          value={form.thank_you_signature_color || '#1e3a8a'}
                          onChange={(e) =>
                            setForm({ ...form, thank_you_signature_color: e.target.value })
                          }
                          className="w-7 h-7 p-0 border border-slate-300 rounded cursor-pointer bg-white"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className={labelCls}>Thank-You Letter Body Template</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {mergePlaceholders.map((ph) => (
                  <button
                    key={ph}
                    type="button"
                    onClick={() =>
                      setForm({ ...form, thank_you_template: `${form.thank_you_template} ${ph}` })
                    }
                    className="px-2 py-0.5 text-[11px] font-mono bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 rounded border border-slate-200"
                    title="Click to append placeholder"
                  >
                    {ph}
                  </button>
                ))}
              </div>
              <textarea
                rows={9}
                className={`${inputCls} font-mono text-xs leading-relaxed`}
                value={form.thank_you_template}
                onChange={(e) => setForm({ ...form, thank_you_template: e.target.value })}
              />
            </div>

            <div>
              <label className={labelCls}>Standard Tax-Exempt Compliance Statement</label>
              <textarea
                rows={2}
                className={inputCls}
                value={form.tax_statement_boilerplate}
                onChange={(e) => setForm({ ...form, tax_statement_boilerplate: e.target.value })}
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-xs"
              >
                <Save className="w-4 h-4" />
                Save Organization Settings
              </button>
            </div>
          </div>
        </form>

        {/* Safe Database Backups + Link to Restricted Admin Console */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <Database className="w-4 h-4 text-indigo-600" />
            Local SQLite Backups
          </h2>
          {appInfo && (
            <div className="bg-slate-50 rounded-lg p-3.5 border border-slate-200 text-xs text-slate-600 space-y-1">
              <div>
                <span className="font-semibold text-slate-800">Active Database File:</span>{' '}
                <code className="bg-white px-1.5 py-0.5 rounded border border-slate-200">
                  {appInfo.dbPath}
                </code>
              </div>
              <div>
                <span className="font-semibold text-slate-800">Self-Contained Runtime:</span>{' '}
                DonorBuilder v{appInfo.version} • Electron {appInfo.electronVersion} • Chromium{' '}
                {appInfo.chromeVersion} • Node {appInfo.nodeVersion} ({appInfo.platform}/
                {appInfo.arch})
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onBackupDb}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                <HardDriveDownload className="w-4 h-4" />
                Save SQLite Backup (.sqlite)
              </button>
              <button
                type="button"
                onClick={onExportJsonArchive}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
              >
                <FileJson className="w-4 h-4" />
                Export Full JSON Archive (.json)
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
            >
              <Lock className="w-3.5 h-3.5 text-slate-500" />
              Admin Console (Reset / Restore)...
            </button>
          </div>
        </div>
      </div>
    );
  };
