import React from 'react';
import {
  Upload,
  Users,
  HeartHandshake,
  Award,
  FileJson,
  HardDriveUpload,
  FileSpreadsheet,
  Building2,
} from 'lucide-react';
import { toCsvString } from '../../shared/formatters';
import { api } from '../api';
import { Modal } from './ui';

export const ImportOptionsGrid: React.FC<{
  allowSqliteRestore: boolean;
  onImportDonorsCsv: () => Promise<void>;
  onImportDonationsCsv: () => Promise<void>;
  onImportGrantsCsv: () => Promise<void>;
  onImportCommunityCsv?: () => Promise<void>;
  onImportJsonArchive: () => Promise<void>;
  onRestoreSqlite?: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}> = ({
  allowSqliteRestore,
  onImportDonorsCsv,
  onImportDonationsCsv,
  onImportGrantsCsv,
  onImportCommunityCsv,
  onImportJsonArchive,
  onRestoreSqlite,
  onNotify,
}) => {
    const saveTemplate = async (kind: 'donors' | 'donations' | 'grants' | 'community') => {
      let filename = '';
      let csv = '';
      if (kind === 'donors') {
        filename = 'DonorBuilder-Donors-Template.csv';
        csv = toCsvString(
          [
            'donor_type',
            'title',
            'first_name',
            'last_name',
            'organization_name',
            'email',
            'phone',
            'address_line1',
            'address_line2',
            'city',
            'state',
            'postal_code',
            'country',
            'donor_tier',
            'tags',
            'notes',
          ],
          [
            [
              'Individual',
              'Ms.',
              'Jane',
              'Doe',
              '',
              'jane.doe@example.org',
              '(555) 123-4567',
              '100 Main Street',
              '',
              'Springfield',
              'IL',
              '62701',
              'USA',
              'Standard',
              'Newsletter',
              'Imported supporter',
            ],
          ]
        );
      } else if (kind === 'donations') {
        filename = 'DonorBuilder-Donations-Template.csv';
        csv = toCsvString(
          [
            'first_name',
            'last_name',
            'organization_name',
            'email',
            'donation_date',
            'amount',
            'fund_name',
            'payment_method',
            'reference_number',
            'campaign_name',
            'thank_you_status',
          ],
          [
            [
              'Jane',
              'Doe',
              '',
              'jane.doe@example.org',
              '2026-11-15',
              '250.00',
              'General Operating Fund',
              'Check',
              'CHK-101',
              'Annual Appeal',
              'Pending',
            ],
          ]
        );
      } else if (kind === 'grants') {
        filename = 'DonorBuilder-Grants-Template.csv';
        csv = toCsvString(
          [
            'grantor_name',
            'grantor_type',
            'contact_name',
            'email',
            'phone',
            'grant_title',
            'grant_number',
            'status',
            'application_deadline',
            'amount_requested',
            'amount_awarded',
            'amount_received',
            'fund_name',
          ],
          [
            [
              'Community Impact Foundation',
              'Community Foundation',
              'Alex Rivera',
              'grants@cif.example.org',
              '(555) 987-6543',
              '2026 Community Pantry Grant',
              'CIF-2026-01',
              'Awarded',
              '2026-09-01',
              '25000',
              '25000',
              '25000',
              'General Operating Fund',
            ],
          ]
        );
      } else if (kind === 'community') {
        filename = 'DonorBuilder-Community-Template.csv';
        csv = toCsvString(
          [
            'organization_name',
            'first_name',
            'last_name',
            'title',
            'email',
            'phone',
            'address_line1',
            'city',
            'state',
            'postal_code',
            'category',
            'opt_in_email',
            'opt_in_mail',
            'tags',
            'notes',
          ],
          [
            [
              'Springfield Chamber of Commerce',
              'Alex',
              'Morgan',
              'Membership Director',
              'alex@springfieldchamber.org',
              '(555) 234-5678',
              '200 Civic Plaza',
              'Springfield',
              'IL',
              '62701',
              'Chamber Member',
              'true',
              'true',
              'Quarterly Newsletter',
              'Chamber partner',
            ],
          ]
        );
      }

      const res = await api.saveCsvFile(filename, csv);
      if (!res.canceled && res.filePath) {
        onNotify('success', `Saved template to ${res.filePath}`);
      }
    };

    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Donors CSV */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                <Users className="w-4 h-4 text-emerald-600" />
                Import Donors (CSV)
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Import names, organizations, mailing addresses, emails, phones, and tiers from a spreadsheet.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onImportDonorsCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                <Upload className="w-3.5 h-3.5" />
                Select Donors CSV...
              </button>
              <button
                type="button"
                onClick={() => saveTemplate('donors')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-600 text-[11px] font-medium hover:bg-slate-50"
              >
                <FileSpreadsheet className="w-3 h-3" />
                Template
              </button>
            </div>
          </div>

          {/* Donations CSV */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                <HeartHandshake className="w-4 h-4 text-emerald-600" />
                Import Donations (CSV)
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Import historical or current gifts, funds, and thank-you statuses (auto-matches or creates donors).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onImportDonationsCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                <Upload className="w-3.5 h-3.5" />
                Select Donations CSV...
              </button>
              <button
                type="button"
                onClick={() => saveTemplate('donations')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-600 text-[11px] font-medium hover:bg-slate-50"
              >
                <FileSpreadsheet className="w-3 h-3" />
                Template
              </button>
            </div>
          </div>

          {/* Grants CSV */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                <Award className="w-4 h-4 text-indigo-600" />
                Import Grantors &amp; Grants (CSV)
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Import foundations, grant applications, awarded amounts, and received disbursements.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onImportGrantsCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
              >
                <Upload className="w-3.5 h-3.5" />
                Select Grants CSV...
              </button>
              <button
                type="button"
                onClick={() => saveTemplate('grants')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-600 text-[11px] font-medium hover:bg-slate-50"
              >
                <FileSpreadsheet className="w-3 h-3" />
                Template
              </button>
            </div>
          </div>

          {/* Community Directory CSV */}
          {onImportCommunityCsv && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                  <Building2 className="w-4 h-4 text-emerald-600" />
                  Import Community Directory (CSV)
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Import Chamber of Commerce lists, business/civic partners, and newsletter subscribers.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onImportCommunityCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Select Community CSV...
                </button>
                <button
                  type="button"
                  onClick={() => saveTemplate('community')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-600 text-[11px] font-medium hover:bg-slate-50"
                >
                  <FileSpreadsheet className="w-3 h-3" />
                  Template
                </button>
              </div>
            </div>
          )}

          {/* Full JSON or SQLite Backup */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                <FileJson className="w-4 h-4 text-slate-700" />
                Full Organization Archive / Backup
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Import a complete DonorBuilder `.json` archive{allowSqliteRestore ? ' or open an existing `.sqlite` database file' : ''}.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onImportJsonArchive}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                <Upload className="w-3.5 h-3.5" />
                Import JSON Archive...
              </button>
              {allowSqliteRestore && onRestoreSqlite && (
                <button
                  type="button"
                  onClick={onRestoreSqlite}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                >
                  <HardDriveUpload className="w-3.5 h-3.5" />
                  Open .sqlite File...
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

export const ImportCenterModal: React.FC<{
  open: boolean;
  allowSqliteRestore: boolean;
  onClose: () => void;
  onImportDonorsCsv: () => Promise<void>;
  onImportDonationsCsv: () => Promise<void>;
  onImportGrantsCsv: () => Promise<void>;
  onImportCommunityCsv?: () => Promise<void>;
  onImportJsonArchive: () => Promise<void>;
  onRestoreSqlite?: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}> = ({
  open,
  allowSqliteRestore,
  onClose,
  onImportDonorsCsv,
  onImportDonationsCsv,
  onImportGrantsCsv,
  onImportCommunityCsv,
  onImportJsonArchive,
  onRestoreSqlite,
  onNotify,
}) => (
    <Modal
      open={open}
      title="Import Organization Data"
      subtitle="Import existing donors, donations, grantors, grant applications, or full database archives"
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <ImportOptionsGrid
        allowSqliteRestore={allowSqliteRestore}
        onImportDonorsCsv={async () => {
          await onImportDonorsCsv();
        }}
        onImportDonationsCsv={async () => {
          await onImportDonationsCsv();
        }}
        onImportGrantsCsv={async () => {
          await onImportGrantsCsv();
        }}
        onImportCommunityCsv={
          onImportCommunityCsv
            ? async () => {
              await onImportCommunityCsv();
            }
            : undefined
        }
        onImportJsonArchive={async () => {
          await onImportJsonArchive();
          onClose();
        }}
        onRestoreSqlite={
          onRestoreSqlite
            ? async () => {
              await onRestoreSqlite();
              onClose();
            }
            : undefined
        }
        onNotify={onNotify}
      />
    </Modal>
  );
