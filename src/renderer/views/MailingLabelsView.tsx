import React, { useEffect, useState } from 'react';
import {
  Tag,
  Printer,
  FileDown,
  Download,
  CheckSquare,
  Square,
  Minus,
  Plus,
  Type,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  MoveVertical,
} from 'lucide-react';
import type { Fund, MailingRecipient, OrgSettings } from '../../shared/types';
import { toCsvString } from '../../shared/formatters';
import { api } from '../api';
import { inputCls, labelCls } from '../components/ui';

type LabelPresetId =
  | 'avery-5160'
  | 'avery-5161'
  | 'avery-5162'
  | 'avery-5163'
  | 'envelope-10';

interface LabelPreset {
  id: LabelPresetId;
  name: string;
  subtitle: string;
  cols: number;
  rows: number;
  widthIn: number;
  heightIn: number;
  colGapIn: number;
  pagePadTopIn: number;
  pagePadSideIn: number;
  isEnvelope?: boolean;
}

const PRESETS: Record<LabelPresetId, LabelPreset> = {
  'avery-5160': {
    id: 'avery-5160',
    name: 'Avery 5160 / 8160 (30 per sheet)',
    subtitle: '1" × 2-5/8" • 3 columns × 10 rows on 8.5"×11" Letter',
    cols: 3,
    rows: 10,
    widthIn: 2.625,
    heightIn: 1.0,
    colGapIn: 0.125,
    pagePadTopIn: 0.5,
    pagePadSideIn: 0.1875,
  },
  'avery-5161': {
    id: 'avery-5161',
    name: 'Avery 5161 / 8161 (20 per sheet)',
    subtitle: '1" × 4" • 2 columns × 10 rows on 8.5"×11" Letter',
    cols: 2,
    rows: 10,
    widthIn: 4.0,
    heightIn: 1.0,
    colGapIn: 0.1875,
    pagePadTopIn: 0.5,
    pagePadSideIn: 0.156,
  },
  'avery-5162': {
    id: 'avery-5162',
    name: 'Avery 5162 / 8162 (14 per sheet)',
    subtitle: '1-1/3" × 4" • 2 columns × 7 rows on 8.5"×11" Letter',
    cols: 2,
    rows: 7,
    widthIn: 4.0,
    heightIn: 1.333,
    colGapIn: 0.1875,
    pagePadTopIn: 0.83,
    pagePadSideIn: 0.156,
  },
  'avery-5163': {
    id: 'avery-5163',
    name: 'Avery 5163 / 8163 Shipping (10 per sheet)',
    subtitle: '2" × 4" • 2 columns × 5 rows (supports Return Address)',
    cols: 2,
    rows: 5,
    widthIn: 4.0,
    heightIn: 2.0,
    colGapIn: 0.1875,
    pagePadTopIn: 0.5,
    pagePadSideIn: 0.156,
  },
  'envelope-10': {
    id: 'envelope-10',
    name: '#10 Business Envelope (4-1/8" × 9-1/2")',
    subtitle: 'One envelope per page with Return Address & Recipient Block',
    cols: 1,
    rows: 1,
    widthIn: 9.5,
    heightIn: 4.125,
    colGapIn: 0,
    pagePadTopIn: 0.35,
    pagePadSideIn: 0.45,
    isEnvelope: true,
  },
};

export const MailingLabelsView: React.FC<{
  funds: Fund[];
  org: OrgSettings;
  onExportPdf: (
    filename: string,
    options?: { landscape?: boolean; noMargins?: boolean }
  ) => Promise<void>;
  onPrint: (options?: { noMargins?: boolean; landscape?: boolean }) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}> = ({ funds, org, onExportPdf, onPrint, onNotify }) => {
  const [presetId, setPresetId] = useState<LabelPresetId>('avery-5160');
  const [audience, setAudience] = useState<'donors' | 'grantors' | 'both' | 'community' | 'all'>('donors');
  const [donorTier, setDonorTier] = useState('All');
  const [fundId, setFundId] = useState<string>('');
  const [minLifetime, setMinLifetime] = useState(0);
  const [onlyPendingThankYou, setOnlyPendingThankYou] = useState(false);
  const [respectMailOptIn, setRespectMailOptIn] = useState(true);
  const [nameFormat, setNameFormat] = useState<
    'envelope' | 'full_name' | 'organization_first'
  >('envelope');
  const [skipPositions, setSkipPositions] = useState(0);
  const [includeReturnAddress, setIncludeReturnAddress] = useState(true);
  const [showGuidesOnScreen, setShowGuidesOnScreen] = useState(true);
  const [fontSizePt, setFontSizePt] = useState<number>(() => {
    const saved = Number(
      localStorage.getItem('habitat-track_label_font_pt') ||
      localStorage.getItem('donortrack_label_font_pt')
    );
    return saved >= 6 && saved <= 20 ? saved : 9.5;
  });
  const [wrapLongLines, setWrapLongLines] = useState<boolean>(() => {
    return (
      localStorage.getItem('habitat-track_label_wrap') === '1' ||
      localStorage.getItem('donortrack_label_wrap') === '1'
    );
  });
  const [boldFirstLine, setBoldFirstLine] = useState<boolean>(() => {
    const saved = localStorage.getItem('habitat-track_label_bold_line1');
    return saved === null ? true : saved === '1';
  });

  type VerticalAlignMode = 'top' | 'center' | 'bottom';
  interface PositionCalibration {
    verticalAlign: VerticalAlignMode;
    verticalOffsetIn: number;
    horizontalOffsetIn: number;
  }

  const loadCalibration = (id: LabelPresetId): PositionCalibration => {
    try {
      const raw = localStorage.getItem(`habitat-track_label_pos_${id}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PositionCalibration>;
        return {
          verticalAlign:
            parsed.verticalAlign === 'top' ||
              parsed.verticalAlign === 'center' ||
              parsed.verticalAlign === 'bottom'
              ? parsed.verticalAlign
              : 'center',
          verticalOffsetIn:
            typeof parsed.verticalOffsetIn === 'number' && !isNaN(parsed.verticalOffsetIn)
              ? parsed.verticalOffsetIn
              : 0,
          horizontalOffsetIn:
            typeof parsed.horizontalOffsetIn === 'number' &&
              !isNaN(parsed.horizontalOffsetIn)
              ? parsed.horizontalOffsetIn
              : 0,
        };
      }
    } catch {
      // ignore corrupted storage
    }
    return { verticalAlign: 'center', verticalOffsetIn: 0, horizontalOffsetIn: 0 };
  };

  const [calibration, setCalibration] = useState<PositionCalibration>(() =>
    loadCalibration('avery-5160')
  );

  useEffect(() => {
    setCalibration(loadCalibration(presetId));
  }, [presetId]);

  const updateCalibration = (patch: Partial<PositionCalibration>) => {
    setCalibration((prev) => {
      const clampOffset = (val: number) =>
        Math.round(Math.min(0.75, Math.max(-0.75, val)) * 100) / 100;
      const next: PositionCalibration = {
        verticalAlign: patch.verticalAlign ?? prev.verticalAlign,
        verticalOffsetIn:
          patch.verticalOffsetIn !== undefined
            ? clampOffset(patch.verticalOffsetIn)
            : prev.verticalOffsetIn,
        horizontalOffsetIn:
          patch.horizontalOffsetIn !== undefined
            ? clampOffset(patch.horizontalOffsetIn)
            : prev.horizontalOffsetIn,
      };
      localStorage.setItem(`habitat-track_label_pos_${presetId}`, JSON.stringify(next));
      return next;
    });
  };

  const updateFontSize = (nextPt: number) => {
    const clamped = Math.round(Math.min(18, Math.max(6, nextPt)) * 2) / 2;
    setFontSizePt(clamped);
    localStorage.setItem('habitat-track_label_font_pt', String(clamped));
  };

  const [recipients, setRecipients] = useState<MailingRecipient[]>([]);
  const [excludedKeys, setExcludedKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    api
      .getMailingRecipients({
        audience,
        respectMailOptIn,
        onlyCompleteAddresses: true,
        donorTier,
        fundId: fundId ? Number(fundId) : null,
        minLifetimeDonated: minLifetime,
        onlyPendingThankYou,
        nameFormat,
      })
      .then((list) => {
        if (active) {
          setRecipients(list);
          setExcludedKeys(new Set());
        }
      });
    return () => {
      active = false;
    };
  }, [
    audience,
    respectMailOptIn,
    donorTier,
    fundId,
    minLifetime,
    onlyPendingThankYou,
    nameFormat,
  ]);

  const preset = PRESETS[presetId];
  const perSheet = preset.cols * preset.rows;

  const activeRecipients = recipients.filter((r) => !excludedKeys.has(r.key));

  // Build padded slots with blank leading positions when reusing a partially used Avery sheet
  const allSlots: Array<MailingRecipient | null> = [
    ...Array.from({ length: preset.isEnvelope ? 0 : Math.max(0, skipPositions) }, () => null),
    ...activeRecipients,
  ];

  const sheets: Array<Array<MailingRecipient | null>> = [];
  for (let i = 0; i < allSlots.length; i += perSheet) {
    sheets.push(allSlots.slice(i, i + perSheet));
  }

  const toggleRecipient = (key: string) => {
    const next = new Set(excludedKeys);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setExcludedKeys(next);
  };

  const handleExportCsv = async () => {
    const csv = toCsvString(
      [
        'Source',
        'Recipient Line 1',
        'Recipient Line 2',
        'Street Line 1',
        'Street Line 2',
        'City',
        'State',
        'Postal Code',
        'Country',
      ],
      activeRecipients.map((r) => [
        r.source,
        r.recipientLine1,
        r.recipientLine2,
        r.addressLine1,
        r.addressLine2,
        r.city,
        r.state,
        r.postalCode,
        r.country,
      ])
    );
    const res = await api.saveCsvFile('Mailing-Labels-List.csv', csv);
    if (!res.canceled && res.filePath) {
      onNotify('success', `Saved mailing list CSV to ${res.filePath}`);
    }
  };

  const alignJustifyClass =
    calibration.verticalAlign === 'top'
      ? 'justify-start pt-2'
      : calibration.verticalAlign === 'bottom'
        ? 'justify-end pb-2'
        : 'justify-center py-1';

  return (
    <div className="space-y-6 print:space-y-0">
      {/* Force exact zero-margin page geometry when printing Avery sheets or #10 envelopes */}
      <style>{`
        @media print {
          @page {
            size: ${preset.isEnvelope ? '9.5in 4.125in' : '8.5in 11in'};
            margin: 0 !important;
          }
        }
      `}</style>
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Tag className="w-5 h-5 text-emerald-600" />
            Mailing Labels &amp; Envelopes Studio
          </h1>
          <p className="text-sm text-slate-500">
            Generate inch-accurate Avery 5160 / 5161 / 5162 / 5163 label sheets and #10 envelopes for donors &amp; grantors
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={activeRecipients.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Export Mailing CSV
          </button>
          <button
            type="button"
            disabled={activeRecipients.length === 0}
            onClick={() =>
              onExportPdf(`Mailing-${preset.id}.pdf`, {
                landscape: Boolean(preset.isEnvelope),
                noMargins: true,
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40"
          >
            <FileDown className="w-4 h-4" />
            Save Labels as PDF ({sheets.length} {preset.isEnvelope ? 'Env' : 'Sheet'}
            {sheets.length === 1 ? '' : 's'})
          </button>
          <button
            type="button"
            disabled={activeRecipients.length === 0}
            onClick={() =>
              onPrint({
                noMargins: true,
                landscape: Boolean(preset.isEnvelope),
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-40"
          >
            <Printer className="w-4 h-4" />
            Print ({activeRecipients.length} Labels)
          </button>
        </div>
      </div>

      {/* Configuration Panel */}
      <div className="no-print bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2">
            <label className={labelCls}>Label / Envelope Template</label>
            <select
              className={inputCls}
              value={presetId}
              onChange={(e) => setPresetId(e.target.value as LabelPresetId)}
            >
              {Object.values(PRESETS).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.subtitle}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Recipient Group</label>
            <select
              className={inputCls}
              value={audience}
              onChange={(e) => setAudience(e.target.value as typeof audience)}
            >
              <option value="donors">Active Donors</option>
              <option value="grantors">Grantor Organizations</option>
              <option value="both">Both Donors &amp; Grantors</option>
              <option value="community">Community Directory</option>
              <option value="all">All (Donors, Grantors &amp; Community)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Name Line Style</label>
            <select
              className={inputCls}
              value={nameFormat}
              onChange={(e) => setNameFormat(e.target.value as typeof nameFormat)}
            >
              <option value="envelope">Formal Envelope Name</option>
              <option value="full_name">Person Full Name First</option>
              <option value="organization_first">Organization Name First</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className={labelCls}>Donor Tier Filter</label>
            <select
              className={inputCls}
              disabled={audience === 'grantors' || audience === 'community'}
              value={donorTier}
              onChange={(e) => setDonorTier(e.target.value)}
            >
              <option value="All">All Donor Tiers</option>
              <option value="Major Donor">Major Donor</option>
              <option value="Recurring Sustainer">Recurring Sustainer</option>
              <option value="Board Member">Board Member</option>
              <option value="Standard">Standard</option>
              <option value="Volunteer">Volunteer</option>
              <option value="Legacy Society">Legacy Society</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Donated to Fund</label>
            <select
              className={inputCls}
              disabled={audience === 'grantors' || audience === 'community'}
              value={fundId}
              onChange={(e) => setFundId(e.target.value)}
            >
              <option value="">Any Fund</option>
              {funds.map((f) => (
                <option key={f.id} value={String(f.id)}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Min Lifetime Donated ($)</label>
            <input
              type="number"
              min="0"
              step="50"
              disabled={audience === 'grantors' || audience === 'community'}
              className={inputCls}
              value={minLifetime}
              onChange={(e) => setMinLifetime(Number(e.target.value))}
            />
          </div>
          <div>
            <label className={labelCls}>Skip Used Labels on Sheet 1</label>
            <input
              type="number"
              min="0"
              max={Math.max(0, perSheet - 1)}
              disabled={Boolean(preset.isEnvelope)}
              className={inputCls}
              value={skipPositions}
              onChange={(e) => setSkipPositions(Math.max(0, Number(e.target.value)))}
              title="Start printing at label N+1 on a partially used Avery sheet"
            />
          </div>
          <div>
            <label className={labelCls}>
              <Type className="w-3.5 h-3.5 inline mr-1 text-emerald-600" />
              Label Font Size (pt)
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => updateFontSize(fontSizePt - 0.5)}
                disabled={fontSizePt <= 6}
                aria-label="Decrease label font size"
                className="p-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                title="Smaller font (-0.5 pt)"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                type="number"
                min="6"
                max="18"
                step="0.5"
                aria-label="Label Font Size (pt)"
                className={`${inputCls} text-center font-semibold px-2`}
                value={fontSizePt}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (!isNaN(v)) updateFontSize(v);
                }}
              />
              <button
                type="button"
                onClick={() => updateFontSize(fontSizePt + 0.5)}
                disabled={fontSizePt >= 18}
                aria-label="Increase label font size"
                className="p-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                title="Larger font (+0.5 pt)"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Print Alignment & Fine Position Calibration */}
        <div className="bg-slate-50/90 rounded-xl border border-slate-200 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <MoveVertical className="w-3.5 h-3.5 text-emerald-600" />
              Label Text Vertical &amp; Horizontal Positioning (Saved for {preset.name.split(' (')[0]})
            </span>
            {(calibration.verticalAlign !== 'center' ||
              calibration.verticalOffsetIn !== 0 ||
              calibration.horizontalOffsetIn !== 0) && (
                <button
                  type="button"
                  onClick={() =>
                    updateCalibration({
                      verticalAlign: 'center',
                      verticalOffsetIn: 0,
                      horizontalOffsetIn: 0,
                    })
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-300 px-2.5 py-1 rounded-lg"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset Position
                </button>
              )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Vertical Anchor inside Label */}
            <div>
              <label className={labelCls}>Vertical Alignment in Label</label>
              <select
                aria-label="Vertical Alignment in Label"
                className={inputCls}
                disabled={Boolean(preset.isEnvelope)}
                value={calibration.verticalAlign}
                onChange={(e) =>
                  updateCalibration({
                    verticalAlign: e.target.value as VerticalAlignMode,
                  })
                }
              >
                <option value="top">Top of Label</option>
                <option value="center">Middle (Centered)</option>
                <option value="bottom">Bottom of Label</option>
              </select>
            </div>

            {/* Fine Vertical Up / Down Offset */}
            <div>
              <label className={labelCls}>
                Vertical Offset (in){' '}
                <span className="font-normal text-slate-500">
                  {calibration.verticalOffsetIn === 0
                    ? '• 0.00"'
                    : calibration.verticalOffsetIn < 0
                      ? `• ${Math.abs(calibration.verticalOffsetIn).toFixed(2)}" Higher`
                      : `• ${calibration.verticalOffsetIn.toFixed(2)}" Lower`}
                </span>
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    updateCalibration({
                      verticalOffsetIn: calibration.verticalOffsetIn - 0.02,
                    })
                  }
                  aria-label="Move labels up"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  title="Shift printed text UP by 0.02 inches"
                >
                  <ArrowUp className="w-3.5 h-3.5 text-emerald-600" />
                  Up
                </button>
                <input
                  type="number"
                  min="-0.75"
                  max="0.75"
                  step="0.01"
                  aria-label="Vertical Offset (in)"
                  className={`${inputCls} text-center font-mono text-xs px-2`}
                  value={calibration.verticalOffsetIn}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (!isNaN(v)) updateCalibration({ verticalOffsetIn: v });
                  }}
                />
                <button
                  type="button"
                  onClick={() =>
                    updateCalibration({
                      verticalOffsetIn: calibration.verticalOffsetIn + 0.02,
                    })
                  }
                  aria-label="Move labels down"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  title="Shift printed text DOWN by 0.02 inches"
                >
                  <ArrowDown className="w-3.5 h-3.5 text-slate-600" />
                  Down
                </button>
              </div>
            </div>

            {/* Fine Horizontal Left / Right Offset */}
            <div>
              <label className={labelCls}>
                Horizontal Offset (in){' '}
                <span className="font-normal text-slate-500">
                  {calibration.horizontalOffsetIn === 0
                    ? '• 0.00"'
                    : calibration.horizontalOffsetIn < 0
                      ? `• ${Math.abs(calibration.horizontalOffsetIn).toFixed(2)}" Left`
                      : `• ${calibration.horizontalOffsetIn.toFixed(2)}" Right`}
                </span>
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    updateCalibration({
                      horizontalOffsetIn: calibration.horizontalOffsetIn - 0.02,
                    })
                  }
                  aria-label="Move labels left"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  title="Shift printed text LEFT by 0.02 inches"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-slate-600" />
                  Left
                </button>
                <input
                  type="number"
                  min="-0.75"
                  max="0.75"
                  step="0.01"
                  aria-label="Horizontal Offset (in)"
                  className={`${inputCls} text-center font-mono text-xs px-2`}
                  value={calibration.horizontalOffsetIn}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (!isNaN(v)) updateCalibration({ horizontalOffsetIn: v });
                  }}
                />
                <button
                  type="button"
                  onClick={() =>
                    updateCalibration({
                      horizontalOffsetIn: calibration.horizontalOffsetIn + 0.02,
                    })
                  }
                  aria-label="Move labels right"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  title="Shift printed text RIGHT by 0.02 inches"
                >
                  <ArrowRight className="w-3.5 h-3.5 text-slate-600" />
                  Right
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-slate-700">
          <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={respectMailOptIn}
              onChange={(e) => setRespectMailOptIn(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600"
            />
            Respect Donor Mail Opt-In Preferences
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={onlyPendingThankYou}
              disabled={audience === 'grantors'}
              onChange={(e) => setOnlyPendingThankYou(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600"
            />
            Only Donors with Pending Thank-You Letters
          </label>
          {(presetId === 'avery-5163' || presetId === 'envelope-10') && (
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={includeReturnAddress}
                onChange={(e) => setIncludeReturnAddress(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600"
              />
              Print Organization Return Address
            </label>
          )}
          <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={boldFirstLine}
              onChange={(e) => {
                setBoldFirstLine(e.target.checked);
                localStorage.setItem(
                  'habitat-track_label_bold_line1',
                  e.target.checked ? '1' : '0'
                );
              }}
              className="rounded border-slate-300 text-emerald-600"
            />
            Bold First Line
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={wrapLongLines}
              onChange={(e) => {
                setWrapLongLines(e.target.checked);
                localStorage.setItem('habitat-track_label_wrap', e.target.checked ? '1' : '0');
              }}
              className="rounded border-slate-300 text-emerald-600"
            />
            Wrap Long Names / Addresses
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={showGuidesOnScreen}
              onChange={(e) => setShowGuidesOnScreen(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600"
            />
            Show Label Cut Outlines on Screen
          </label>
        </div>

        {/* Recipient Checklist Strip */}
        {recipients.length > 0 && (
          <div className="pt-3 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <p className="text-xs font-semibold text-slate-600">
                Selected Recipients ({activeRecipients.length} of {recipients.length}) — click to include/exclude:
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setExcludedKeys(new Set())}
                  disabled={excludedKeys.size === 0}
                  className="px-2.5 py-1 rounded-md border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => setExcludedKeys(new Set(recipients.map((r) => r.key)))}
                  disabled={activeRecipients.length === 0}
                  className="px-2.5 py-1 rounded-md border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                  De-select All
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
              {recipients.map((r) => {
                const included = !excludedKeys.has(r.key);
                return (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => toggleRecipient(r.key)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border transition ${included
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-medium'
                        : 'bg-slate-50 border-slate-200 text-slate-400 line-through'
                      }`}
                  >
                    {included ? (
                      <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Square className="w-3.5 h-3.5" />
                    )}
                    {r.recipientLine1} ({r.city}, {r.state})
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* LIVE PRINTABLE LABEL / ENVELOPE SHEETS */}
      {activeRecipients.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-400">
          No mailable recipients match the current filters.
        </div>
      ) : (
        <div className="space-y-8 overflow-x-auto pb-6 print:space-y-0 print:pb-0 print:overflow-visible">
          {sheets.map((sheetSlots, sheetIdx) =>
            preset.isEnvelope ? (
              /* #10 Business Envelope Sheet */
              <div
                key={sheetIdx}
                style={{
                  width: `${preset.widthIn}in`,
                  height: `${preset.heightIn}in`,
                  boxSizing: 'border-box',
                  padding: `${preset.pagePadTopIn}in ${preset.pagePadSideIn}in`,
                }}
                className={`bg-white mx-auto relative flex flex-col justify-between text-slate-900 shadow-md border border-slate-300 print:shadow-none print:border-0 ${sheetIdx < sheets.length - 1 ? 'print-page-break' : ''
                  }`}
              >
                <div
                  style={{
                    fontSize: `${Math.max(6, fontSizePt - 1.5)}pt`,
                    lineHeight: 1.25,
                  }}
                >
                  {includeReturnAddress && (
                    <>
                      <div className="font-bold">{org.org_name}</div>
                      <div>{org.address_line1}</div>
                      {org.address_line2 && <div>{org.address_line2}</div>}
                      <div>
                        {[org.city, org.state, org.postal_code].filter(Boolean).join(', ')}
                      </div>
                    </>
                  )}
                </div>

                {sheetSlots[0] && (
                  <div
                    style={{
                      fontSize: `${fontSizePt}pt`,
                      lineHeight: 1.28,
                      transform:
                        calibration.horizontalOffsetIn !== 0 ||
                          calibration.verticalOffsetIn !== 0
                          ? `translate(${calibration.horizontalOffsetIn}in, ${calibration.verticalOffsetIn}in)`
                          : undefined,
                    }}
                    className="pl-[3.6in] pb-[0.75in]"
                  >
                    <div
                      style={{ fontWeight: boldFirstLine ? 700 : 400 }}
                      className={boldFirstLine ? 'font-bold' : 'font-normal'}
                    >
                      {sheetSlots[0].recipientLine1}
                    </div>
                    {sheetSlots[0].recipientLine2 && (
                      <div>{sheetSlots[0].recipientLine2}</div>
                    )}
                    <div>{sheetSlots[0].addressLine1}</div>
                    {sheetSlots[0].addressLine2 && <div>{sheetSlots[0].addressLine2}</div>}
                    <div>
                      {sheetSlots[0].city}, {sheetSlots[0].state} {sheetSlots[0].postalCode}
                    </div>
                    {sheetSlots[0].country &&
                      sheetSlots[0].country.toUpperCase() !== 'USA' && (
                        <div>{sheetSlots[0].country}</div>
                      )}
                  </div>
                )}
              </div>
            ) : (
              /* Standard 8.5" x 11" Avery Sheet */
              <div
                key={sheetIdx}
                style={{
                  width: '8.5in',
                  height: '11in',
                  boxSizing: 'border-box',
                  paddingTop: `${preset.pagePadTopIn}in`,
                  paddingLeft: `${preset.pagePadSideIn}in`,
                  paddingRight: `${preset.pagePadSideIn}in`,
                }}
                className={`bg-white mx-auto shadow-md border border-slate-300 print:shadow-none print:border-0 ${sheetIdx < sheets.length - 1 ? 'print-page-break' : ''
                  }`}
              >
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${preset.cols}, ${preset.widthIn}in)`,
                    columnGap: `${preset.colGapIn}in`,
                    rowGap: '0in',
                  }}
                >
                  {Array.from({ length: perSheet }).map((_, slotIdx) => {
                    const rec = sheetSlots[slotIdx] || null;
                    return (
                      <div
                        key={slotIdx}
                        style={{
                          width: `${preset.widthIn}in`,
                          height: `${preset.heightIn}in`,
                          boxSizing: 'border-box',
                        }}
                        className={`px-3 flex flex-col ${alignJustifyClass} overflow-x-hidden text-slate-900 ${showGuidesOnScreen
                            ? 'border border-dashed border-slate-200 print:border-transparent'
                            : ''
                          }`}
                      >
                        {rec && (
                          <div
                            data-testid="avery-label-pos-wrapper"
                            style={{
                              transform:
                                calibration.horizontalOffsetIn !== 0 ||
                                  calibration.verticalOffsetIn !== 0
                                  ? `translate(${calibration.horizontalOffsetIn}in, ${calibration.verticalOffsetIn}in)`
                                  : undefined,
                            }}
                          >
                            {presetId === 'avery-5163' && includeReturnAddress && (
                              <div
                                style={{
                                  fontSize: `${Math.max(6, fontSizePt - 2)}pt`,
                                  lineHeight: 1.2,
                                }}
                                className="text-slate-500 border-b border-slate-200 pb-1 mb-1.5"
                              >
                                <span className="font-bold text-slate-700">{org.org_name}</span> •{' '}
                                {org.address_line1}, {org.city}, {org.state} {org.postal_code}
                              </div>
                            )}
                            <div
                              data-testid="avery-label-text"
                              style={{
                                fontSize: `${fontSizePt}pt`,
                                lineHeight: 1.26,
                              }}
                            >
                              <div
                                data-testid="avery-label-line1"
                                style={{ fontWeight: boldFirstLine ? 700 : 400 }}
                                className={`${boldFirstLine ? 'font-bold' : 'font-normal'} ${wrapLongLines ? 'break-words' : 'truncate'
                                  }`}
                              >
                                {rec.recipientLine1}
                              </div>
                              {rec.recipientLine2 && (
                                <div
                                  style={{
                                    fontSize: `${Math.max(6, fontSizePt - 0.75)}pt`,
                                  }}
                                  className={wrapLongLines ? 'break-words' : 'truncate'}
                                >
                                  {rec.recipientLine2}
                                </div>
                              )}
                              <div className={wrapLongLines ? 'break-words' : 'truncate'}>
                                {rec.addressLine1}
                              </div>
                              {rec.addressLine2 && (
                                <div className={wrapLongLines ? 'break-words' : 'truncate'}>
                                  {rec.addressLine2}
                                </div>
                              )}
                              <div className={wrapLongLines ? 'break-words' : 'truncate'}>
                                {rec.city}
                                {rec.city && rec.state ? ', ' : ''}
                                {rec.state} {rec.postalCode}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
};
