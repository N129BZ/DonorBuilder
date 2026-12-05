import React, { useState } from 'react';
import {
  Home,
  Building2,
  Upload,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  Database,
} from 'lucide-react';
import type { AdminStatus, OrgSettings } from '../../shared/types';
import { ImportOptionsGrid } from '../components/ImportCenterModal';
import { inputCls, labelCls } from '../components/ui';

export const WelcomeOnboardingView: React.FC<{
  adminStatus: AdminStatus;
  onInitializeOrg: (
    settings: Partial<OrgSettings>,
    options: { adminPassphrase?: string; createDefaultFund: boolean }
  ) => Promise<void>;
  onImportDonorsCsv: () => Promise<void>;
  onImportDonationsCsv: () => Promise<void>;
  onImportGrantsCsv: () => Promise<void>;
  onImportCommunityCsv?: () => Promise<void>;
  onImportJsonArchive: () => Promise<void>;
  onRestoreSqlite: () => Promise<void>;
  onLoadSampleOrg: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}> = ({
  adminStatus,
  onInitializeOrg,
  onImportDonorsCsv,
  onImportDonationsCsv,
  onImportGrantsCsv,
  onImportCommunityCsv,
  onImportJsonArchive,
  onRestoreSqlite,
  onLoadSampleOrg,
  onNotify,
}) => {
    const [orgName, setOrgName] = useState('');
    const [ein, setEin] = useState('');
    const [city, setCity] = useState('');
    const [state, setState] = useState('');
    const [signatoryName, setSignatoryName] = useState('');
    const [signatoryTitle, setSignatoryTitle] = useState('Executive Director');
    const [createDefaultFund, setCreateDefaultFund] = useState(true);
    const [formError, setFormError] = useState('');

    const handleStartFreshSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setFormError('');

      if (!orgName.trim()) {
        setFormError('Please enter your non-profit organization name.');
        return;
      }

      await onInitializeOrg(
        {
          org_name: orgName.trim(),
          ein: ein.trim(),
          city: city.trim(),
          state: state.trim(),
          signatory_name: signatoryName.trim(),
          signatory_title: signatoryTitle.trim(),
        },
        {
          createDefaultFund,
        }
      );
    };

    return (
      <div className="min-h-screen w-full bg-slate-100 flex flex-col justify-between p-6 overflow-y-auto">
        <div className="max-w-6xl w-full mx-auto space-y-6 my-auto py-4">
          {/* Hero Banner */}
          <div className="bg-slate-900 text-white rounded-2xl p-7 shadow-lg border border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500 flex items-center justify-center text-white shadow-md shrink-0">
                <Home className="w-6 h-6" />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold mb-1">
                  <Database className="w-3 h-3" />
                  Empty Database Ready • 0 Donors • 0 Donations • 0 Grants
                </div>
                <h1 className="text-2xl font-bold tracking-tight">
                  Welcome to DonorBuilder
                </h1>
                <p className="text-sm text-slate-300 mt-0.5">
                  Your local database is completely empty. Import existing records below or initialize a clean workspace for your organization.
                </p>
              </div>
            </div>
          </div>

          {/* Two Primary Paths: Import Existing Data vs. Initialize Empty Organization */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT: Import Data First */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  Option 1 — Bring Existing Records
                </span>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2 mt-0.5">
                  <Upload className="w-5 h-5 text-emerald-600" />
                  Import Data into Empty Database
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Import spreadsheets (CSV), restore a `.sqlite` database backup, or load a full `.json` organization archive. Download a CSV template if you want to check column headers first.
                </p>
              </div>

              <ImportOptionsGrid
                allowSqliteRestore={true}
                onImportDonorsCsv={onImportDonorsCsv}
                onImportDonationsCsv={onImportDonationsCsv}
                onImportGrantsCsv={onImportGrantsCsv}
                onImportCommunityCsv={onImportCommunityCsv}
                onImportJsonArchive={onImportJsonArchive}
                onRestoreSqlite={onRestoreSqlite}
                onNotify={onNotify}
              />
            </div>

            {/* RIGHT: Start Clean Empty Organization */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
              <div className="border-b border-slate-100 pb-3 mb-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                  Option 2 — Configure New Organization
                </span>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2 mt-0.5">
                  <Building2 className="w-5 h-5 text-indigo-600" />
                  Start with an Empty Ledger
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Set up your non-profit profile with zero pre-filled donors or grants.
                </p>
              </div>

              <form onSubmit={handleStartFreshSubmit} className="space-y-3.5">
                <div>
                  <label className={labelCls}>Organization Name *</label>
                  <input
                    required
                    className={inputCls}
                    placeholder="e.g., River Valley Community Pantry"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>EIN / Tax ID</label>
                    <input
                      className={inputCls}
                      placeholder="XX-XXXXXXX"
                      value={ein}
                      onChange={(e) => setEin(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>City</label>
                    <input
                      className={inputCls}
                      placeholder="City"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>State</label>
                    <input
                      className={inputCls}
                      placeholder="State"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Receipt Signer Name</label>
                    <input
                      className={inputCls}
                      placeholder="Optional"
                      value={signatoryName}
                      onChange={(e) => setSignatoryName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Signer Title</label>
                    <input
                      className={inputCls}
                      value={signatoryTitle}
                      onChange={(e) => setSignatoryTitle(e.target.value)}
                    />
                  </div>
                </div>

                {adminStatus.usingDefaultPassphrase !== false && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-600 flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      Admin Console initial password is <code className="font-mono font-bold text-slate-900 bg-white px-1.5 py-0.5 rounded border border-slate-200">admin</code> (changeable anytime inside <strong>Admin Console</strong>).
                    </span>
                  </div>
                )}

                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createDefaultFund}
                    onChange={(e) => setCreateDefaultFund(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  Include a blank "General Operating Fund" ($0 goal)
                </label>

                {formError && (
                  <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
                    {formError}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-xs transition"
                >
                  Open Empty Workspace
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>

          {/* Optional Demo Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white/80 rounded-xl border border-slate-200 px-5 py-3 text-xs text-slate-500">
            <span>
              Evaluating DonorBuilder before entering real non-profit records? You can load a sample organization and zero it out anytime from <strong>Administration → Admin Console</strong>.
            </span>
            <button
              type="button"
              onClick={onLoadSampleOrg}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold hover:bg-indigo-100 shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Load Sample Demo Organization
            </button>
          </div>
        </div>
      </div>
    );
  };
