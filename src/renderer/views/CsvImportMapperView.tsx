import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  FolderOpen,
  RotateCcw,
  Sparkles,
  Table2,
  Upload,
} from 'lucide-react';
import type {
  CsvImportTarget,
  CsvPreviewResult,
  ImportSummary,
} from '../../shared/types';
import {
  applyColumnMappingToRow,
  buildAutoColumnMapping,
  CSV_TARGET_SCHEMAS,
} from '../../shared/csvMapping';
import { api } from '../api';
import { inputCls, labelCls } from '../components/ui';

export const CsvImportMapperView: React.FC<{
  initialTarget: CsvImportTarget;
  initialPreview: CsvPreviewResult | null;
  onCancel: () => void;
  onImportComplete: (
    target: CsvImportTarget,
    summary: ImportSummary
  ) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}> = ({
  initialTarget,
  initialPreview,
  onCancel,
  onImportComplete,
  onNotify,
}) => {
    const [target, setTarget] = useState<CsvImportTarget>(initialTarget);
    const [preview, setPreview] = useState<CsvPreviewResult | null>(initialPreview);
    const [columnMapping, setColumnMapping] = useState<Record<string, string>>(() =>
      initialPreview && !initialPreview.canceled
        ? buildAutoColumnMapping(initialPreview.normalizedHeaders, initialTarget)
        : {}
    );
    const [importing, setImporting] = useState(false);

    useEffect(() => {
      setTarget(initialTarget);
      setPreview(initialPreview);
      if (initialPreview && !initialPreview.canceled) {
        setColumnMapping(
          buildAutoColumnMapping(initialPreview.normalizedHeaders, initialTarget)
        );
      } else {
        setColumnMapping({});
      }
    }, [initialTarget, initialPreview]);

    const schema = CSV_TARGET_SCHEMAS[target];

    const groupedFields = useMemo(() => {
      const groups = new Map<string, typeof schema.fields>();
      for (const f of schema.fields) {
        const list = groups.get(f.group) || [];
        list.push(f);
        groups.set(f.group, list);
      }
      return Array.from(groups.entries());
    }, [schema]);

    const handleTargetChange = (nextTarget: CsvImportTarget) => {
      setTarget(nextTarget);
      if (preview && !preview.canceled) {
        setColumnMapping(buildAutoColumnMapping(preview.normalizedHeaders, nextTarget));
      }
    };

    const handlePickCsvFile = async () => {
      try {
        const res = await api.previewCsvFile();
        if (!res.canceled && res.filePath) {
          setPreview(res);
          setColumnMapping(buildAutoColumnMapping(res.normalizedHeaders, target));
        }
      } catch (err) {
        onNotify('error', `Failed to read CSV file: ${(err as Error).message}`);
      }
    };

    const handleAutoMatch = () => {
      if (!preview) return;
      setColumnMapping(buildAutoColumnMapping(preview.normalizedHeaders, target));
    };

    const handleClearMappings = () => {
      if (!preview) return;
      const cleared: Record<string, string> = {};
      for (const h of preview.normalizedHeaders) {
        cleared[h] = '';
      }
      setColumnMapping(cleared);
    };

    // Compute mapping stats, combined fields, and validation
    const {
      mappedCount,
      skippedCount,
      fieldUsageCounts,
      activeDbFields,
      validationError,
    } = useMemo(() => {
      const usage = new Map<string, number>();
      let mapped = 0;
      let skipped = 0;
      if (preview) {
        for (const normHeader of preview.normalizedHeaders) {
          const dbField = columnMapping[normHeader] || '';
          if (dbField) {
            mapped++;
            usage.set(dbField, (usage.get(dbField) || 0) + 1);
          } else {
            skipped++;
          }
        }
      }
      const mappedSet = new Set<string>(usage.keys());
      const activeFields = schema.fields.filter((f) => mappedSet.has(f.key));
      const err =
        !preview || preview.totalRows === 0
          ? null
          : schema.validateMappedFields(mappedSet);
      return {
        mappedCount: mapped,
        skippedCount: skipped,
        fieldUsageCounts: usage,
        activeDbFields: activeFields,
        validationError: err,
      };
    }, [preview, columnMapping, schema]);

    const mappedPreviewRows = useMemo(() => {
      if (!preview) return [];
      return preview.sampleRows
        .slice(0, 5)
        .map((r) => applyColumnMappingToRow(r, columnMapping));
    }, [preview, columnMapping]);

    const handleExecuteImport = async () => {
      if (!preview?.filePath || validationError || importing) return;
      setImporting(true);
      try {
        const summary = await api.importMappedCsv(
          target,
          preview.filePath,
          columnMapping
        );
        await onImportComplete(target, summary);
      } catch (err) {
        onNotify('error', `CSV import failed: ${(err as Error).message}`);
      } finally {
        setImporting(false);
      }
    };

    const hasValidFile = Boolean(
      preview && !preview.canceled && preview.filePath && preview.rawHeaders.length > 0
    );

    return (
      <div data-testid="csv-import-mapper-view" className="max-w-6xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
              CSV Field Mapping &amp; Import
            </h1>
            <p className="text-sm text-slate-500">
              Match columns from your CSV spreadsheet to DonorBuilder database fields before importing
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back / Cancel
          </button>
        </div>

        {/* Step 1: Target Table & CSV Source Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-5">
            <label className={labelCls}>1. Destination Database Table</label>
            <select
              aria-label="Destination Database Table"
              className={inputCls}
              value={target}
              onChange={(e) => handleTargetChange(e.target.value as CsvImportTarget)}
            >
              <option value="donors">Donors Directory (donors)</option>
              <option value="community">Community Directory (community_contacts)</option>
              <option value="donations">Donations Ledger (donations)</option>
              <option value="grants">Grantors &amp; Grants (grantors / grant_applications)</option>
            </select>
            <p className="text-[11px] text-slate-500 mt-1">{schema.description}</p>
          </div>

          <div className="md:col-span-7 flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                2. Source CSV Spreadsheet
              </div>
              {hasValidFile && preview ? (
                <div className="mt-0.5">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {preview.fileName}
                  </div>
                  <div className="text-xs text-slate-600">
                    <strong>{preview.totalRows}</strong> data row(s) •{' '}
                    <strong>{preview.rawHeaders.length}</strong> column(s) detected
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-500 mt-0.5">
                  No CSV file selected yet. Choose a `.csv` file to inspect and map its columns.
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={handlePickCsvFile}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 shrink-0"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              {hasValidFile ? 'Choose Different CSV...' : 'Select CSV File...'}
            </button>
          </div>
        </div>

        {/* Empty State when no file chosen yet */}
        {!hasValidFile && (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <Upload className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-slate-900">
              Select a CSV File to Begin Field Mapping
            </h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              {schema.requiredRuleDescription}
            </p>
            <div>
              <button
                type="button"
                onClick={handlePickCsvFile}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-xs"
              >
                <FolderOpen className="w-4 h-4" />
                Browse for CSV File...
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Interactive Column-to-Database Mapping Table */}
        {hasValidFile && preview && (
          <>
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    3. Map CSV Columns to {schema.title} Fields
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    <strong>{mappedCount}</strong> of {preview.rawHeaders.length} column(s) mapped •{' '}
                    <strong>{skippedCount}</strong> skipped • {schema.requiredRuleDescription}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAutoMatch}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold hover:bg-emerald-100"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Auto-Match Fields
                  </button>
                  <button
                    type="button"
                    onClick={handleClearMappings}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Skip All
                  </button>
                </div>
              </div>

              {/* Validation Banner */}
              {validationError ? (
                <div className="px-5 py-3 bg-amber-50 border-b border-amber-200 flex items-center gap-2.5 text-xs font-medium text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>{validationError}</span>
                </div>
              ) : (
                <div className="px-5 py-2.5 bg-emerald-50/70 border-b border-emerald-100 flex items-center gap-2 text-xs font-medium text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    Field mapping is valid and ready to import{' '}
                    <strong>{preview.totalRows}</strong> row(s) into{' '}
                    <strong>{schema.title}</strong>.
                  </span>
                </div>
              )}

              <div className="overflow-x-auto">
                <table
                  data-testid="csv-field-mapping-table"
                  className="w-full text-left border-collapse"
                >
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-4 w-12">#</th>
                      <th className="py-2.5 px-4">CSV Column Header</th>
                      <th className="py-2.5 px-4">Sample Values from File</th>
                      <th className="py-2.5 px-4 w-8" />
                      <th className="py-2.5 px-4 min-w-[290px]">Database Field</th>
                      <th className="py-2.5 px-4 w-28 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {preview.rawHeaders.map((rawHeader, idx) => {
                      const normKey = preview.normalizedHeaders[idx];
                      const selectedField = columnMapping[normKey] || '';
                      const isCombined =
                        Boolean(selectedField) &&
                        (fieldUsageCounts.get(selectedField) || 0) > 1;

                      const samples = Array.from(
                        new Set(
                          preview.sampleRows
                            .map((r) => (r[normKey] || '').trim())
                            .filter(Boolean)
                        )
                      ).slice(0, 3);

                      return (
                        <tr
                          key={normKey}
                          className={
                            selectedField
                              ? 'bg-white hover:bg-slate-50/70'
                              : 'bg-slate-50/40 text-slate-500 hover:bg-slate-50'
                          }
                        >
                          <td className="py-3 px-4 text-xs font-mono text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">
                              {rawHeader || `(Column ${idx + 1})`}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400">
                              {normKey}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {samples.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {samples.map((s, sIdx) => (
                                  <span
                                    key={sIdx}
                                    className="inline-block max-w-[220px] truncate px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs"
                                    title={s}
                                  >
                                    {s}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-xs italic text-slate-400">
                                (empty in sample rows)
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-2 text-center">
                            <ArrowRight
                              className={`w-4 h-4 mx-auto ${selectedField ? 'text-emerald-600' : 'text-slate-300'
                                }`}
                            />
                          </td>
                          <td className="py-3 px-4">
                            <select
                              aria-label={`Map CSV column ${rawHeader || normKey}`}
                              className={`${inputCls} ${selectedField
                                  ? 'border-emerald-300 bg-emerald-50/30 font-medium text-slate-900'
                                  : 'text-slate-500'
                                }`}
                              value={selectedField}
                              onChange={(e) =>
                                setColumnMapping((prev) => ({
                                  ...prev,
                                  [normKey]: e.target.value,
                                }))
                              }
                            >
                              <option value="">-- Do Not Import (Skip Column) --</option>
                              {groupedFields.map(([groupName, fields]) => (
                                <optgroup key={groupName} label={groupName}>
                                  {fields.map((f) => (
                                    <option key={f.key} value={f.key}>
                                      {f.label} [{f.key}]
                                    </option>
                                  ))}
                                </optgroup>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-4 text-right">
                            {!selectedField ? (
                              <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-500">
                                Skipped
                              </span>
                            ) : isCombined ? (
                              <span
                                title="Multiple CSV columns are mapped to this database field and will be combined with a space"
                                className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800"
                              >
                                Combined
                              </span>
                            ) : (
                              <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                                Mapped
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Step 3: Live Mapped Row Preview */}
            {activeDbFields.length > 0 && mappedPreviewRows.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center gap-2">
                  <Table2 className="w-4 h-4 text-emerald-600" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    4. Live Preview of Mapped Database Records (First{' '}
                    {mappedPreviewRows.length} Row{mappedPreviewRows.length === 1 ? '' : 's'})
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table
                    data-testid="csv-mapped-preview-table"
                    className="w-full text-left border-collapse text-xs"
                  >
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                        {activeDbFields.map((f) => (
                          <th key={f.key} className="py-2.5 px-3 whitespace-nowrap">
                            <div>{f.label.replace(' *', '')}</div>
                            <div className="text-[10px] font-mono text-slate-400">
                              {f.key}
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {mappedPreviewRows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50/60">
                          {activeDbFields.map((f) => (
                            <td
                              key={f.key}
                              className="py-2 px-3 text-slate-700 max-w-[220px] truncate"
                              title={row[f.key] || ''}
                            >
                              {row[f.key] || (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Action Footer */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-600">
                Importing from <strong>{preview.fileName}</strong> into{' '}
                <strong>{schema.title}</strong> ({preview.totalRows} row
                {preview.totalRows === 1 ? '' : 's'}).
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onCancel}
                  disabled={importing}
                  className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="confirm-mapped-csv-import"
                  disabled={Boolean(validationError) || preview.totalRows === 0 || importing}
                  onClick={handleExecuteImport}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-40 shadow-xs transition"
                >
                  <Upload className="w-4 h-4" />
                  {importing
                    ? 'Importing Mapped Records...'
                    : `Import ${preview.totalRows} Row${preview.totalRows === 1 ? '' : 's'} into ${schema.title}`}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    );
  };
