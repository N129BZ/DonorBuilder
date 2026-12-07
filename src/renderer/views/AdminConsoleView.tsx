import React, { useEffect, useRef, useState } from 'react';
import {
  ShieldAlert,
  Lock,
  Unlock,
  KeyRound,
  HardDriveDownload,
  HardDriveUpload,
  FileJson,
  Sparkles,
  RotateCcw,
  CheckCircle2,
  Eye,
  EyeOff,
  Upload,
  Download,
  Trash2,
  FileSpreadsheet,
  Building2,
} from 'lucide-react';
import type { AdminStatus } from '../../shared/types';
import type { AppInfo } from '../api';
import { api } from '../api';
import { ConfirmModal, inputCls, labelCls } from '../components/ui';

export const AdminConsoleView: React.FC<{
  adminStatus: AdminStatus;
  appInfo: AppInfo | null;
  highlightZeroOut?: boolean;
  onBackupDb: () => Promise<void>;
  onExportJsonArchive: () => Promise<void>;
  onImportDonorsCsv: () => Promise<void>;
  onExportDonorsCsv: () => Promise<void>;
  onImportCommunityCsv: () => Promise<void>;
  onExportCommunityCsv: () => Promise<void>;
  onOpenCsvMapper?: () => void;
  onOpenOrganizationSettings: () => void;
  onAfterZeroOut: () => Promise<void>;
  onAfterRestoreOrSeed: () => Promise<void>;
  onRefreshAdminStatus: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}> = ({
  adminStatus,
  appInfo,
  highlightZeroOut,
  onBackupDb,
  onExportJsonArchive,
  onImportDonorsCsv,
  onExportDonorsCsv,
  onImportCommunityCsv,
  onExportCommunityCsv,
  onOpenCsvMapper,
  onOpenOrganizationSettings,
  onAfterZeroOut,
  onAfterRestoreOrSeed,
  onRefreshAdminStatus,
  onNotify,
}) => {
    // Admin session is strictly ephemeral in component state (auto-locks when leaving view)
    const [unlockedPassphrase, setUnlockedPassphrase] = useState<string | null>(null);
    const [unlockInput, setUnlockInput] = useState('');
    const [showUnlockPassword, setShowUnlockPassword] = useState(false);
    const [authError, setAuthError] = useState('');

    // Zero-Out Confirmation State
    const [zeroOutConfirmText, setZeroOutConfirmText] = useState('');
    const [zeroOutPassConfirm, setZeroOutPassConfirm] = useState('');
    const [resetPassphraseToo, setResetPassphraseToo] = useState(false);
    const [zeroOutBusy, setZeroOutBusy] = useState(false);

    // Change Password State
    const [nextPassphrase, setNextPassphrase] = useState('');
    const [nextPassphraseConfirm, setNextPassphraseConfirm] = useState('');
    const [showNewPassword, setShowNewPassword] = useState(false);

    // Independent Partial Zero-Out State (Donors vs. Community)
    const [confirmPartialZeroOut, setConfirmPartialZeroOut] = useState<
      'donors' | 'community' | null
    >(null);
    const [partialZeroOutBusy, setPartialZeroOutBusy] = useState(false);

    const zeroOutSectionRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      if (unlockedPassphrase && highlightZeroOut && zeroOutSectionRef.current) {
        zeroOutSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, [unlockedPassphrase, highlightZeroOut]);

    const handleConfirmPartialZeroOut = async () => {
      if (!unlockedPassphrase || !confirmPartialZeroOut || partialZeroOutBusy) return;
      const target = confirmPartialZeroOut;
      setPartialZeroOutBusy(true);
      try {
        if (target === 'donors') {
          const res = await api.zeroOutDonorData(unlockedPassphrase);
          setConfirmPartialZeroOut(null);
          await onAfterRestoreOrSeed();
          onNotify(
            'success',
            `Zeroed out donor data (${res.deletedDonors} donor(s) and ${res.deletedDonations} donation(s) removed).`
          );
        } else {
          const res = await api.zeroOutCommunityData(unlockedPassphrase);
          setConfirmPartialZeroOut(null);
          await onAfterRestoreOrSeed();
          onNotify(
            'success',
            `Zeroed out community data (${res.deletedCommunityContacts} community contact(s) removed).`
          );
        }
      } catch (err) {
        onNotify('error', (err as Error).message);
      } finally {
        setPartialZeroOutBusy(false);
      }
    };

    const handleUnlock = async (e: React.FormEvent) => {
      e.preventDefault();
      setAuthError('');
      const ok = await api.verifyAdminPassphrase(unlockInput);
      if (!ok) {
        setAuthError('Invalid Administrator password. Access denied.');
        return;
      }
      setUnlockedPassphrase(unlockInput.trim());
      setUnlockInput('');
    };

    const handleExecuteZeroOut = async (e: React.FormEvent) => {
      e.preventDefault();
      if (zeroOutConfirmText.trim().toUpperCase() !== 'ZERO OUT') {
        onNotify('error', 'Please type ZERO OUT in all caps to confirm.');
        return;
      }
      setZeroOutBusy(true);
      try {
        await api.zeroOutForNewOrganization(zeroOutPassConfirm, resetPassphraseToo);
        setUnlockedPassphrase(null);
        setZeroOutConfirmText('');
        setZeroOutPassConfirm('');
        onNotify(
          'success',
          'Database completely zeroed out. Ready for new organization setup or import.'
        );
        await onAfterZeroOut();
      } catch (err) {
        onNotify('error', (err as Error).message);
      } finally {
        setZeroOutBusy(false);
      }
    };

    const handleChangePassphrase = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!unlockedPassphrase) return;
      if (nextPassphrase.trim().length < 4) {
        onNotify('error', 'New password must be at least 4 characters.');
        return;
      }
      if (nextPassphrase !== nextPassphraseConfirm) {
        onNotify('error', 'New password confirmation does not match.');
        return;
      }
      try {
        await api.changeAdminPassphrase(unlockedPassphrase, nextPassphrase.trim());
        setUnlockedPassphrase(nextPassphrase.trim());
        setNextPassphrase('');
        setNextPassphraseConfirm('');
        await onRefreshAdminStatus();
        onNotify('success', 'Administrator password updated');
      } catch (err) {
        onNotify('error', (err as Error).message);
      }
    };

    // LOCKED GATE: Require Administrator Password
    if (!unlockedPassphrase) {
      return (
        <div className="max-w-md mx-auto mt-12 bg-white rounded-2xl border border-slate-200 shadow-md p-7 space-y-5">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-slate-900 text-white shrink-0">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                Restricted Access
              </span>
              <h1 className="text-lg font-bold text-slate-900">
                Administrator Console Locked
              </h1>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Enter the Administrator Password to access organization reset (zero-out), database overwrite, and security settings.
              </p>
            </div>
          </div>

          {adminStatus.usingDefaultPassphrase && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-950">
              Initial default password: <code className="font-mono font-bold bg-white px-1.5 py-0.5 rounded border border-amber-300">admin</code>
              <span className="block text-[11px] text-amber-800 mt-0.5">
                You can set your own custom Administrator password once unlocked.
              </span>
            </div>
          )}

          <form onSubmit={handleUnlock} className="space-y-3.5" autoComplete="off">
            <div>
              <label className={labelCls}>Administrator Password</label>
              <div className="relative">
                <input
                  type={showUnlockPassword ? 'text' : 'password'}
                  required
                  autoFocus
                  autoComplete="new-password"
                  className={`${inputCls} pr-10`}
                  placeholder="Enter Admin Password..."
                  value={unlockInput}
                  onChange={(e) => setUnlockInput(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowUnlockPassword(!showUnlockPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                  title={showUnlockPassword ? 'Hide password' : 'Show password'}
                >
                  {showUnlockPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
            {authError && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 font-medium">
                {authError}
              </div>
            )}
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
            >
              <Unlock className="w-4 h-4" />
              Unlock Administrator Console
            </button>
          </form>
        </div>
      );
    }

    // UNLOCKED ADMINISTRATOR CONSOLE
    return (
      <div className="max-w-4xl space-y-6">
        {/* Header with Lock Session button */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 text-white rounded-xl p-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-300">
              <Unlock className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold">Administrator Console</h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-300">
                  Unlocked
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Session automatically locks as soon as you leave this screen.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setUnlockedPassphrase(null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white border border-slate-700"
          >
            <Lock className="w-3.5 h-3.5" />
            Lock Admin Console
          </button>
        </div>

        {/* Organization & Tax Receipt Settings (Admin Protected) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-emerald-600" />
              Organization &amp; Tax Receipt Settings
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Edit organization legal name, EIN, return mailing address, signatory, and IRS 501(c)(3) acknowledgment letter templates.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenOrganizationSettings}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 shadow-xs shrink-0"
          >
            <Building2 className="w-4 h-4" />
            Edit Organization Settings...
          </button>
        </div>

        {/* Donor & Community Data CSV Import, Export & Independent Zero-Out (Admin Protected) */}
        <div
          data-testid="admin-section-csv-import-export"
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-2.5">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Donor Data CSV Import &amp; Export (Admin Protected)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Bulk-import (with interactive CSV-to-database field mapping), export, or independently zero out Donor Directory records or Community Directory contacts without affecting the rest of the database.
              </p>
            </div>
            {onOpenCsvMapper && (
              <button
                type="button"
                onClick={onOpenCsvMapper}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 shrink-0"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Open CSV Field Mapper...
              </button>
            )}
          </div>

          {/* Donor Data Sub-Panel */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                  Donor Data
                </h3>
                <p className="text-xs text-slate-500">
                  Current:{' '}
                  {appInfo
                    ? `${appInfo.counts.donors} donor(s), ${appInfo.counts.donations} donation(s)`
                    : 'Loaded'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onImportDonorsCsv}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  <Upload className="w-4 h-4" />
                  Import Donors CSV...
                </button>
                <button
                  type="button"
                  onClick={onExportDonorsCsv}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                >
                  <Download className="w-4 h-4" />
                  Export Donors CSV...
                </button>
              </div>
              <button
                type="button"
                onClick={() => setConfirmPartialZeroOut('donors')}
                disabled={partialZeroOutBusy}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-100 disabled:opacity-40 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Zero Out Donor Data...
              </button>
            </div>
          </div>

          {/* Community Data Sub-Panel */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                  Community Directory Data
                </h3>
                <p className="text-xs text-slate-500">
                  Current:{' '}
                  {appInfo
                    ? `${appInfo.counts.communityContacts} community contact(s)`
                    : 'Loaded'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onImportCommunityCsv}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  <Upload className="w-4 h-4" />
                  Import Community CSV...
                </button>
                <button
                  type="button"
                  onClick={onExportCommunityCsv}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                >
                  <Download className="w-4 h-4" />
                  Export Community CSV...
                </button>
              </div>
              <button
                type="button"
                onClick={() => setConfirmPartialZeroOut('community')}
                disabled={partialZeroOutBusy}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-100 disabled:opacity-40 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Zero Out Community Data...
              </button>
            </div>
          </div>
        </div>

        {/* Admin Database Overwrite & Demo Seeding */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
            Database Restore &amp; Evaluation Utilities (Admin Protected)
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={async () => {
                try {
                  const res = await api.restoreDatabase(unlockedPassphrase);
                  if (!res.canceled) {
                    await onAfterRestoreOrSeed();
                    onNotify('success', `Restored database from ${res.filePath}`);
                  }
                } catch (err) {
                  onNotify('error', (err as Error).message);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              <HardDriveUpload className="w-4 h-4" />
              Overwrite / Restore from SQLite Backup (.sqlite)...
            </button>

            <button
              type="button"
              onClick={async () => {
                try {
                  const res = await api.overwriteJsonArchiveDialog(unlockedPassphrase);
                  if (!res.canceled) {
                    await onAfterRestoreOrSeed();
                    onNotify(
                      'success',
                      `Overwrote database from JSON (${res.donorsImported} donor(s), ${res.donationsImported} donation(s), ${res.grantsImported} grant(s))`
                    );
                  }
                } catch (err) {
                  onNotify('error', (err as Error).message);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
            >
              <FileJson className="w-4 h-4" />
              Import &amp; Overwrite from JSON Archive (.json)...
            </button>

            <button
              type="button"
              onClick={async () => {
                try {
                  await api.seedDemoData(unlockedPassphrase);
                  await onAfterRestoreOrSeed();
                  onNotify('success', 'Sample demo organization records loaded');
                } catch (err) {
                  onNotify('error', (err as Error).message);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold hover:bg-indigo-100"
            >
              <Sparkles className="w-4 h-4" />
              Inject Sample Demo Dataset
            </button>
          </div>
        </div>

        {/* Change Administrator Password */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-slate-600" />
              Change Administrator Password
            </h2>
            {adminStatus.usingDefaultPassphrase && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                Currently using default ("admin")
              </span>
            )}
          </div>
          <form
            onSubmit={handleChangePassphrase}
            autoComplete="off"
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <div>
              <label className={labelCls}>New Password</label>
              <div className="relative">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  minLength={4}
                  required
                  autoComplete="new-password"
                  className={`${inputCls} pr-9`}
                  placeholder="Min 4 characters"
                  value={nextPassphrase}
                  onChange={(e) => setNextPassphrase(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showNewPassword ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
            <div>
              <label className={labelCls}>Confirm New Password</label>
              <input
                type={showNewPassword ? 'text' : 'password'}
                minLength={4}
                required
                autoComplete="new-password"
                className={inputCls}
                placeholder="Repeat new password"
                value={nextPassphraseConfirm}
                onChange={(e) => setNextPassphraseConfirm(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
            >
              <CheckCircle2 className="w-4 h-4" />
              Save New Password
            </button>
          </form>
        </div>

        {/* DANGER ZONE (BOTTOM OF PAGE): ZERO OUT FOR NEW ORGANIZATION */}
        <div
          ref={zeroOutSectionRef}
          data-testid="admin-section-zero-out-app"
          className={`rounded-2xl border-2 p-6 space-y-5 bg-white shadow-xs ${highlightZeroOut ? 'border-rose-500 ring-4 ring-rose-500/10' : 'border-rose-300'
            }`}
        >
          <div className="flex items-start justify-between gap-4 border-b border-rose-100 pb-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-100 text-rose-700 shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                  Strictly Admin Function • Factory Reset
                </span>
                <h2 className="text-lg font-bold text-slate-900">
                  Zero Out Application for a New Organization
                </h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Permanently erases <strong>all donors, donations, thank-you records, community contacts, grantors, grant applications, grant payments, funds, receipt number counters, and organization identity settings</strong>, compacts the SQLite file (`VACUUM`), and immediately re-opens DonorBuilder at the <strong>Empty-Database Welcome &amp; Import Screen</strong>.
                </p>
              </div>
            </div>
          </div>

          {/* Step 1: Recommended Backup */}
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              <strong className="text-slate-900 block">
                Step 1 (Optional): Archive Current Database Before Zeroing Out
              </strong>
              Current records:{' '}
              {appInfo
                ? `${appInfo.counts.donors} donors, ${appInfo.counts.donations} donations, ${appInfo.counts.communityContacts} community contacts, ${appInfo.counts.grantors} grantors, ${appInfo.counts.grants} grants`
                : 'Loaded'}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onBackupDb}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                <HardDriveDownload className="w-3.5 h-3.5" />
                Save .sqlite Backup
              </button>
              <button
                type="button"
                onClick={onExportJsonArchive}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
              >
                <FileJson className="w-3.5 h-3.5" />
                Export .json Archive
              </button>
            </div>
          </div>

          {/* Step 2: Confirm & Execute Zero-Out */}
          <form onSubmit={handleExecuteZeroOut} className="space-y-4" autoComplete="off">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>
                  Type <code className="text-rose-700 font-bold">ZERO OUT</code> to confirm *
                </label>
                <input
                  required
                  className={inputCls}
                  placeholder="ZERO OUT"
                  value={zeroOutConfirmText}
                  onChange={(e) => setZeroOutConfirmText(e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Re-enter Administrator Password *</label>
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  className={inputCls}
                  placeholder="Confirm Admin Password"
                  value={zeroOutPassConfirm}
                  onChange={(e) => setZeroOutPassConfirm(e.target.value)}
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={resetPassphraseToo}
                onChange={(e) => setResetPassphraseToo(e.target.checked)}
                className="rounded border-slate-300 text-rose-600"
              />
              Reset Administrator Password back to default (<code className="font-mono">admin</code>) as well
            </label>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={
                  zeroOutBusy ||
                  zeroOutConfirmText.trim().toUpperCase() !== 'ZERO OUT' ||
                  !zeroOutPassConfirm
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 disabled:opacity-40 shadow-xs transition"
              >
                <RotateCcw className="w-4 h-4" />
                {zeroOutBusy
                  ? 'Zeroing Out Database...'
                  : 'Zero Out App for New Organization'}
              </button>
            </div>
          </form>
        </div>

        {/* Confirmation Modal for Independent Donor or Community Zero-Out */}
        <ConfirmModal
          open={confirmPartialZeroOut !== null}
          title={
            confirmPartialZeroOut === 'donors'
              ? 'Zero Out Donor Data'
              : 'Zero Out Community Directory Data'
          }
          message={
            confirmPartialZeroOut === 'donors'
              ? `Permanently delete all ${appInfo?.counts.donors ?? 0} donor(s) and ${appInfo?.counts.donations ?? 0} associated donation(s)? Community Directory contacts, Grantors, Grants, Funds, and Organization Settings will NOT be affected.`
              : `Permanently delete all ${appInfo?.counts.communityContacts ?? 0} Community Directory contact(s)? Donors, Donations, Grantors, Grants, Funds, and Organization Settings will NOT be affected.`
          }
          confirmLabel={
            confirmPartialZeroOut === 'donors'
              ? 'Zero Out Donor Data'
              : 'Zero Out Community Data'
          }
          danger
          onCancel={() => {
            if (!partialZeroOutBusy) setConfirmPartialZeroOut(null);
          }}
          onConfirm={handleConfirmPartialZeroOut}
        />
      </div>
    );
  };
