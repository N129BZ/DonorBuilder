import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  HeartHandshake,
  MailCheck,
  Landmark,
  Award,
  FolderKanban,
  FileBarChart2,
  Tag,
  Plus,
  ChevronDown,
  HelpCircle,
  ShieldAlert,
  ZoomIn,
  ZoomOut,
  Building2,
  LogOut,
} from 'lucide-react';
import type {
  AdminStatus,
  AppUser,
  AppView,
  CommunityContact,
  CommunityContactInput,
  CsvImportTarget,
  CsvPreviewResult,
  DashboardSummary,
  Donation,
  DonationInput,
  Donor,
  DonorInput,
  Fund,
  FundInput,
  GrantApplication,
  GrantApplicationInput,
  Grantor,
  GrantorInput,
  GrantPayment,
  GrantPaymentInput,
  ImportSummary,
  OrgSettings,
  ThankYouMethod,
} from '../shared/types';
import { toCsvString } from '../shared/formatters';
import { api, AppInfo } from './api';
import { Modal, ToastMessage, ToastStack } from './components/ui';
import { ImportCenterModal } from './components/ImportCenterModal';
import { WelcomeOnboardingView } from './views/WelcomeOnboardingView';
import { LoginView } from './views/LoginView';
import { AdminConsoleView } from './views/AdminConsoleView';
import { DashboardView } from './views/DashboardView';
import { DonorFormModal, DonorsView } from './views/DonorsView';
import { DonationFormModal, DonationsView } from './views/DonationsView';
import { ThankYouView } from './views/ThankYouView';
import { GrantorFormModal, GrantorsView } from './views/GrantorsView';
import { GrantFormModal, GrantsView } from './views/GrantsView';
import {
  CommunityContactFormModal,
  CommunityDirectoryView,
} from './views/CommunityDirectoryView';
import { FundsView } from './views/FundsView';
import { ReportsView } from './views/ReportsView';
import { MailingLabelsView } from './views/MailingLabelsView';
import { SettingsView } from './views/SettingsView';
import { CsvImportMapperView } from './views/CsvImportMapperView';

const fallbackOrg: OrgSettings = {
  org_name: '',
  tagline: '',
  ein: '',
  address_line1: '',
  address_line2: '',
  city: '',
  state: '',
  postal_code: '',
  country: 'USA',
  phone: '',
  email: '',
  website: '',
  signatory_name: '',
  signatory_title: '',
  thank_you_template: '',
  tax_statement_boilerplate: '',
  thank_you_logo_enabled: true,
  thank_you_logo_url: './images/donorbuilder-icon.svg',
  thank_you_logo_position: 'top-left',
  thank_you_logo_height: 56,
  thank_you_logo_offset_x: 0,
  thank_you_logo_offset_y: 0,
  thank_you_signature_enabled: false,
  thank_you_signature_font: 'Great Vibes',
  thank_you_signature_text: '',
  thank_you_signature_size: 32,
  thank_you_signature_color: '#1e3a8a',
  default_donation_fund_id: null,
  fiscal_year_start_month: 1,
  currency_symbol: '$',
  org_initialized: false,
};

export const App: React.FC = () => {
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [view, setView] = useState<AppView>('dashboard');
  const [org, setOrg] = useState<OrgSettings>(fallbackOrg);
  const [adminStatus, setAdminStatus] = useState<AdminStatus>({
    passphraseConfigured: false,
    isDatabaseEmpty: true,
    orgInitialized: false,
  });
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [zoomFactor, setZoomFactor] = useState<number>(1.0);
  const [donors, setDonors] = useState<Donor[]>([]);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [funds, setFunds] = useState<Fund[]>([]);
  const [grantors, setGrantors] = useState<Grantor[]>([]);
  const [grants, setGrants] = useState<GrantApplication[]>([]);
  const [grantPayments, setGrantPayments] = useState<GrantPayment[]>([]);
  const [communityContacts, setCommunityContacts] = useState<CommunityContact[]>([]);

  // Global Quick Modals
  const [quickDonorOpen, setQuickDonorOpen] = useState(false);
  const [quickDonationOpen, setQuickDonationOpen] = useState(false);
  const [preselectedDonorId, setPreselectedDonorId] = useState<number | null>(null);
  const [quickGrantorOpen, setQuickGrantorOpen] = useState(false);
  const [quickGrantOpen, setQuickGrantOpen] = useState(false);
  const [quickCommunityOpen, setQuickCommunityOpen] = useState(false);
  const [preselectedGrantorId, setPreselectedGrantorId] = useState<number | null>(null);
  const [triggerNewFundModal, setTriggerNewFundModal] = useState(false);
  const [importCenterOpen, setImportCenterOpen] = useState(false);
  const [highlightAdminZeroOut, setHighlightAdminZeroOut] = useState(false);
  const [adminSettingsAuthorized, setAdminSettingsAuthorized] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  useEffect(() => {
    if (view !== 'settings' && adminSettingsAuthorized) {
      setAdminSettingsAuthorized(false);
    }
  }, [view, adminSettingsAuthorized]);

  // Interactive CSV Field Mapper State
  const [csvMapperTarget, setCsvMapperTarget] = useState<CsvImportTarget>('donors');
  const [csvMapperPreview, setCsvMapperPreview] = useState<CsvPreviewResult | null>(null);
  const [csvMapperReturnView, setCsvMapperReturnView] = useState<AppView>('dashboard');

  // Top Header Dropdowns
  const [createMenuOpen, setCreateMenuOpen] = useState(false);

  // Toast Notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const notify = useCallback((type: ToastMessage['type'], text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [
        userData,
        orgData,
        adminData,
        infoData,
        sumData,
        donorsData,
        donationsData,
        fundsData,
        grantorsData,
        grantsData,
        grantPaymentsData,
        communityData,
      ] = await Promise.all([
        api.getCurrentUser(),
        api.getOrgSettings(),
        api.getAdminStatus(),
        api.getAppInfo(),
        api.getDashboardSummary(),
        api.listDonors(),
        api.listDonations(),
        api.listFunds(),
        api.listGrantors(),
        api.listGrantApplications(),
        api.listGrantPayments(),
        api.listCommunityContacts({ status: 'All' }),
      ]);
      setCurrentUser(userData);
      setOrg(orgData);
      setAdminStatus(adminData);
      setAppInfo(infoData);
      setSummary(sumData);
      setDonors(donorsData);
      setDonations(donationsData);
      setFunds(fundsData);
      setGrantors(grantorsData);
      setGrants(grantsData);
      setGrantPayments(grantPaymentsData);
      setCommunityContacts(communityData);
      setInitialLoaded(true);
    } catch (err) {
      console.error('DonorBuilder refreshAll error:', err);
      notify('error', `Failed to load data: ${(err as Error).message}`);
      setInitialLoaded(true);
    }
  }, [notify]);

  useEffect(() => {
    refreshAll();
    const unsubDb = api.onDatabaseChanged(() => {
      refreshAll();
    });
    return unsubDb;
  }, [refreshAll]);

  useEffect(() => {
    api.getZoomFactor().then(setZoomFactor).catch(() => { });
    return api.onZoomChanged(setZoomFactor);
  }, []);

  const handleSetZoom = useCallback(async (nextFactor: number) => {
    try {
      const applied = await api.setZoomFactor(nextFactor);
      setZoomFactor(applied);
    } catch {
      // Ignore if running outside Electron
    }
  }, []);

  // CSV & JSON Export / Import Handlers
  const handleExportDonorsCsv = useCallback(async () => {
    const csv = toCsvString(
      [
        'ID',
        'Donor Type',
        'Title',
        'First Name',
        'Last Name',
        'Organization Name',
        'Envelope Name',
        'Salutation',
        'Email',
        'Phone',
        'Address Line 1',
        'Address Line 2',
        'City',
        'State',
        'Postal Code',
        'Country',
        'Tier',
        'Opt In Mail',
        'Lifetime Donated',
        'Gifts Count',
        'Last Donation Date',
      ],
      donors.map((d) => [
        d.id,
        d.donor_type,
        d.title,
        d.first_name,
        d.last_name,
        d.organization_name,
        d.envelope_name,
        d.salutation,
        d.email,
        d.phone,
        d.address_line1,
        d.address_line2,
        d.city,
        d.state,
        d.postal_code,
        d.country,
        d.donor_tier,
        d.opt_in_mail,
        d.total_donated,
        d.donation_count,
        d.last_donation_date,
      ])
    );
    const res = await api.saveCsvFile('DonorBuilder-Donors.csv', csv);
    if (!res.canceled && res.filePath) {
      notify('success', `Exported ${donors.length} donors to ${res.filePath}`);
    }
  }, [donors, notify]);

  const handleExportDonationsCsv = useCallback(async () => {
    const csv = toCsvString(
      [
        'Receipt #',
        'Date',
        'Donor',
        'Fund',
        'Campaign',
        'Amount',
        'Tax Deductible',
        'Payment Method',
        'Reference #',
        'Type',
        'Thank-You Status',
        'Thank-You Sent Date',
        'Thank-You Method',
      ],
      donations.map((dn) => [
        dn.receipt_number,
        dn.donation_date,
        dn.donor_display_name,
        dn.fund_name,
        dn.campaign_name,
        dn.amount,
        dn.tax_deductible_amount,
        dn.payment_method,
        dn.reference_number,
        dn.donation_type,
        dn.thank_you_status,
        dn.thank_you_sent_date,
        dn.thank_you_method,
      ])
    );
    const res = await api.saveCsvFile('DonorBuilder-Donations.csv', csv);
    if (!res.canceled && res.filePath) {
      notify('success', `Exported ${donations.length} donations to ${res.filePath}`);
    }
  }, [donations, notify]);

  const handleExportGrantsCsv = useCallback(async () => {
    const csv = toCsvString(
      [
        'Grant Title',
        'Grantor',
        'Grantor Type',
        'Grant #',
        'Status',
        'Fund',
        'Deadline',
        'Amount Requested',
        'Amount Awarded',
        'Amount Received',
        'Balance Remaining',
        'Next Report Due',
      ],
      grants.map((g) => [
        g.grant_title,
        g.grantor_name,
        g.grantor_type,
        g.grant_number,
        g.status,
        g.fund_name,
        g.application_deadline,
        g.amount_requested,
        g.amount_awarded,
        g.amount_received,
        g.balance_remaining,
        g.next_report_due_date,
      ])
    );
    const res = await api.saveCsvFile('DonorBuilder-Grants.csv', csv);
    if (!res.canceled && res.filePath) {
      notify('success', `Exported ${grants.length} grant records to ${res.filePath}`);
    }
  }, [grants, notify]);

  const handleExportJsonArchive = useCallback(async () => {
    try {
      const res = await api.exportJsonArchiveDialog();
      if (!res.canceled && res.filePath) {
        notify('success', `Exported full JSON archive to ${res.filePath}`);
      }
    } catch (err) {
      notify('error', `Archive export failed: ${(err as Error).message}`);
    }
  }, [notify]);

  const openCsvMapperForTarget = useCallback(
    async (target: CsvImportTarget, sourcePath?: string) => {
      try {
        const preview = await api.previewCsvFile(sourcePath);
        if (!preview.canceled && preview.filePath) {
          setImportCenterOpen(false);
          setCsvMapperReturnView((curr) =>
            curr === 'csv-mapper' ? csvMapperReturnView : curr
          );
          setCsvMapperTarget(target);
          setCsvMapperPreview(preview);
          setView('csv-mapper');
        }
      } catch (err) {
        notify('error', `CSV preview failed: ${(err as Error).message}`);
      }
    },
    [csvMapperReturnView, notify]
  );

  const handleMappedCsvComplete = useCallback(
    async (target: CsvImportTarget, res: ImportSummary) => {
      await refreshAll();
      setCsvMapperPreview(null);
      if (target === 'donors') {
        if (res.donorsImported > 0) {
          setView('donors');
          notify(
            'success',
            `Imported ${res.donorsImported} donor(s)${res.skipped ? ` (${res.skipped} row(s) skipped)` : ''
            }`
          );
        } else {
          notify('error', 'No donor records could be imported with the selected field mapping.');
        }
      } else if (target === 'community') {
        const count = res.communityContactsImported || 0;
        if (count > 0) {
          setView('community');
          notify(
            'success',
            `Imported ${count} community contact(s)${res.skipped ? ` (${res.skipped} row(s) skipped)` : ''
            }`
          );
        } else {
          notify('error', 'No community contacts could be imported with the selected field mapping.');
        }
      } else if (target === 'donations') {
        setView('donations');
        notify(
          'success',
          `Imported ${res.donationsImported} donation(s) and ${res.donorsImported} new donor(s)`
        );
      } else {
        setView('grants');
        notify(
          'success',
          `Imported ${res.grantorsImported} grantor(s) and ${res.grantsImported} grant application(s)`
        );
      }
    },
    [refreshAll, notify]
  );

  const handleImportDonorsCsv = useCallback(async () => {
    await openCsvMapperForTarget('donors');
  }, [openCsvMapperForTarget]);

  const handleImportDonationsCsv = useCallback(async () => {
    await openCsvMapperForTarget('donations');
  }, [openCsvMapperForTarget]);

  const handleImportCommunityCsv = useCallback(async () => {
    await openCsvMapperForTarget('community');
  }, [openCsvMapperForTarget]);

  const handleExportCommunityCsv = useCallback(async () => {
    const csv = toCsvString(
      [
        'ID',
        'Organization',
        'First Name',
        'Last Name',
        'Title',
        'Email',
        'Phone',
        'Address Line 1',
        'Address Line 2',
        'City',
        'State',
        'Postal Code',
        'Country',
        'Category',
        'Opt-In Email',
        'Opt-In Mail',
        'Status',
        'Tags',
        'Notes',
      ],
      communityContacts.map((c) => [
        c.id,
        c.organization_name,
        c.first_name,
        c.last_name,
        c.title,
        c.email,
        c.phone,
        c.address_line1,
        c.address_line2,
        c.city,
        c.state,
        c.postal_code,
        c.country,
        c.category,
        c.opt_in_email ? 'Yes' : 'No',
        c.opt_in_mail ? 'Yes' : 'No',
        c.status,
        c.tags,
        c.notes,
      ])
    );
    const res = await api.saveCsvFile('DonorBuilder-Community-Directory.csv', csv);
    if (!res.canceled) {
      notify('success', `Exported ${communityContacts.length} community contact(s) to ${res.filePath}`);
    }
  }, [communityContacts, notify]);

  const handleImportGrantsCsv = useCallback(async () => {
    await openCsvMapperForTarget('grants');
  }, [openCsvMapperForTarget]);

  const handleImportJsonArchive = useCallback(async () => {
    try {
      const res = await api.importJsonArchiveDialog();
      if (!res.canceled) {
        await refreshAll();
        notify(
          'success',
          `Imported ${res.donorsImported} donors, ${res.donationsImported} donations, and ${res.grantsImported} grants`
        );
      }
    } catch (err) {
      notify('error', `JSON archive import failed: ${(err as Error).message}`);
    }
  }, [refreshAll, notify]);

  const handleEmptyDbRestoreSqlite = useCallback(async () => {
    try {
      const res = await api.restoreDatabase();
      if (!res.canceled) {
        await refreshAll();
        notify('success', `Opened SQLite database from ${res.filePath}`);
      }
    } catch (err) {
      notify('error', `Database open failed: ${(err as Error).message}`);
    }
  }, [refreshAll, notify]);

  const handleBackupDb = useCallback(async () => {
    try {
      const res = await api.backupDatabase();
      if (!res.canceled && res.filePath) {
        notify('success', `Database backup saved to ${res.filePath}`);
      }
    } catch (err) {
      notify('error', `Backup failed: ${(err as Error).message}`);
    }
  }, [notify]);

  const handleExportPdf = useCallback(
    async (
      filename = `DonorBuilder-${view}.pdf`,
      options?: { landscape?: boolean; noMargins?: boolean }
    ) => {
      try {
        const mergedOptions = {
          ...options,
          noMargins: options?.noMargins ?? view === 'labels',
        };
        const res = await api.exportCurrentViewPdf(filename, mergedOptions);
        if (!res.canceled && res.filePath) {
          notify('success', `Saved PDF to ${res.filePath}`);
        }
      } catch (err) {
        notify('error', `PDF export failed: ${(err as Error).message}`);
      }
    },
    [view, notify]
  );

  const handlePrint = useCallback(
    async (options?: { noMargins?: boolean; landscape?: boolean }) => {
      await api.printCurrentView({
        ...options,
        noMargins: options?.noMargins ?? view === 'labels',
      });
    },
    [view]
  );

  // Wire Native Electron Menu Commands
  useEffect(() => {
    const unsubscribe = api.onMenuCommand((cmd) => {
      if (cmd.type === 'navigate') {
        setHighlightAdminZeroOut(false);
        if ((cmd.view === 'admin' || cmd.view === 'settings') && currentUser?.role !== 'admin') {
          notify('error', 'Administrator privileges are required to access Admin Console.');
          return;
        }
        if (cmd.view === 'csv-mapper') {
          setCsvMapperReturnView((curr) =>
            curr === 'csv-mapper' ? 'dashboard' : curr
          );
          setCsvMapperPreview(null);
        }
        setView(cmd.view);
      } else if (cmd.type === 'modal') {
        if (cmd.modal === 'new-donor') setQuickDonorOpen(true);
        else if (cmd.modal === 'new-donation') {
          setPreselectedDonorId(null);
          setQuickDonationOpen(true);
        } else if (cmd.modal === 'new-grantor') setQuickGrantorOpen(true);
        else if (cmd.modal === 'new-grant') {
          setPreselectedGrantorId(null);
          setQuickGrantOpen(true);
        } else if (cmd.modal === 'new-fund') {
          setView('funds');
          setTriggerNewFundModal(true);
        } else if (cmd.modal === 'new-community-contact') {
          setQuickCommunityOpen(true);
        } else if (cmd.modal === 'import-center') {
          setImportCenterOpen(true);
        } else if (cmd.modal === 'admin-zero-out') {
          if (currentUser?.role !== 'admin') {
            notify('error', 'Administrator privileges are required to access Admin Console.');
            return;
          }
          setHighlightAdminZeroOut(true);
          setView('admin');
        } else if (cmd.modal === 'about') setAboutOpen(true);
      } else if (cmd.type === 'action') {
        if (cmd.action === 'backup-db') handleBackupDb();
        else if (cmd.action === 'import-donations-csv') handleImportDonationsCsv();
        else if (cmd.action === 'import-grants-csv') handleImportGrantsCsv();
        else if (cmd.action === 'import-json-archive') handleImportJsonArchive();
        else if (cmd.action === 'export-json-archive') handleExportJsonArchive();
        else if (cmd.action === 'export-donations-csv') handleExportDonationsCsv();
        else if (cmd.action === 'export-grants-csv') handleExportGrantsCsv();
        else if (cmd.action === 'export-pdf') handleExportPdf();
        else if (cmd.action === 'print') handlePrint();
      }
    });
    return unsubscribe;
  }, [
    handleBackupDb,
    handleImportDonationsCsv,
    handleImportGrantsCsv,
    handleImportJsonArchive,
    handleExportJsonArchive,
    handleExportDonationsCsv,
    handleExportGrantsCsv,
    handleExportPdf,
    handlePrint,
  ]);

  // CRUD Mutations
  const busyCountRef = useRef(0);
  const withWaitCursor = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    busyCountRef.current += 1;
    document.body.classList.add('app-busy');
    try {
      return await fn();
    } finally {
      busyCountRef.current = Math.max(0, busyCountRef.current - 1);
      if (busyCountRef.current === 0) {
        document.body.classList.remove('app-busy');
      }
    }
  }, []);

  const handleSaveDonor = async (input: DonorInput, id?: number) => {
    await withWaitCursor(async () => {
      if (id) {
        await api.updateDonor(id, input);
        notify('success', 'Donor profile updated');
      } else {
        await api.createDonor(input);
        notify('success', 'New donor created');
      }
      await refreshAll();
    });
  };

  const handleDeleteDonor = async (id: number) => {
    await withWaitCursor(async () => {
      await api.deleteDonor(id);
      notify('info', 'Donor deleted');
      await refreshAll();
    });
  };

  const handleSaveDonation = async (input: DonationInput, id?: number) => {
    await withWaitCursor(async () => {
      if (id) {
        await api.updateDonation(id, input);
        notify('success', 'Donation updated');
      } else {
        await api.createDonation(input);
        notify('success', 'Donation recorded');
      }
      await refreshAll();
    });
  };

  const handleDeleteDonation = async (id: number) => {
    await withWaitCursor(async () => {
      await api.deleteDonation(id);
      notify('info', 'Donation removed');
      await refreshAll();
    });
  };

  const handleMarkThankYouSent = async (
    ids: number[],
    sentDate: string,
    method: ThankYouMethod,
    sentBy: string
  ) => {
    await withWaitCursor(async () => {
      const count = await api.markThankYouSent(ids, sentDate, method, sentBy);
      notify('success', `Marked ${count} thank-you letter${count === 1 ? '' : 's'} as sent`);
      await refreshAll();
    });
  };

  const handleSaveGrantor = async (input: GrantorInput, id?: number) => {
    await withWaitCursor(async () => {
      if (id) {
        await api.updateGrantor(id, input);
        notify('success', 'Grantor organization updated');
      } else {
        await api.createGrantor(input);
        notify('success', 'Grantor organization added');
      }
      await refreshAll();
    });
  };

  const handleDeleteGrantor = async (id: number) => {
    await withWaitCursor(async () => {
      await api.deleteGrantor(id);
      notify('info', 'Grantor organization deleted');
      await refreshAll();
    });
  };

  const handleSaveGrant = async (input: GrantApplicationInput, id?: number) => {
    await withWaitCursor(async () => {
      if (id) {
        await api.updateGrantApplication(id, input);
        notify('success', 'Grant record updated');
      } else {
        await api.createGrantApplication(input);
        notify('success', 'Grant application created');
      }
      await refreshAll();
    });
  };

  const handleDeleteGrant = async (id: number) => {
    await withWaitCursor(async () => {
      await api.deleteGrantApplication(id);
      notify('info', 'Grant application deleted');
      await refreshAll();
    });
  };

  const handleCreateGrantPayment = async (input: GrantPaymentInput) => {
    await withWaitCursor(async () => {
      await api.createGrantPayment(input);
      notify('success', 'Grant payment disbursement recorded');
      await refreshAll();
    });
  };

  const handleDeleteGrantPayment = async (id: number) => {
    await withWaitCursor(async () => {
      await api.deleteGrantPayment(id);
      notify('info', 'Grant disbursement removed');
      await refreshAll();
    });
  };

  const handleSaveFund = async (input: FundInput, id?: number) => {
    await withWaitCursor(async () => {
      if (id) {
        await api.updateFund(id, input);
        notify('success', 'Fund updated');
      } else {
        await api.createFund(input);
        notify('success', 'Fund created');
      }
      await refreshAll();
    });
  };

  const handleDeleteFund = async (id: number) => {
    await withWaitCursor(async () => {
      await api.deleteFund(id);
      notify('info', 'Fund removed');
      await refreshAll();
    });
  };

  const handleSaveCommunityContact = async (
    input: CommunityContactInput,
    id?: number
  ) => {
    await withWaitCursor(async () => {
      if (id) {
        await api.updateCommunityContact(id, input);
        notify('success', 'Community contact updated');
      } else {
        await api.createCommunityContact(input);
        notify('success', 'Community contact added');
      }
      await refreshAll();
    });
  };

  const handleDeleteCommunityContact = async (id: number) => {
    await withWaitCursor(async () => {
      await api.deleteCommunityContact(id);
      notify('info', 'Community contact deleted');
      await refreshAll();
    });
  };

  const handlePromoteCommunityContact = async (id: number) => {
    await withWaitCursor(async () => {
      const donor = await api.promoteCommunityContactToDonor(id);
      notify('success', `Created donor profile for "${donor.display_name}"`);
      await refreshAll();
    });
  };

  if (!initialLoaded) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
        Opening DonorBuilder database...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginView
          adminStatus={adminStatus}
          onLoginSuccess={(user) => {
            setCurrentUser(user);
            refreshAll();
          }}
        />
        <ToastStack
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </>
    );
  }

  // WHEN DATABASE IS COMPLETELY EMPTY & UNINITIALIZED:
  // Automatically present the Empty-Database Welcome & Import Screen!
  const showEmptyWelcomeScreen =
    adminStatus.isDatabaseEmpty && !adminStatus.orgInitialized;

  if (showEmptyWelcomeScreen) {
    if (view === 'csv-mapper') {
      return (
        <>
          <div className="min-h-screen w-full bg-slate-100 p-6 overflow-y-auto">
            <CsvImportMapperView
              initialTarget={csvMapperTarget}
              initialPreview={csvMapperPreview}
              onCancel={() => {
                setCsvMapperPreview(null);
                setView('dashboard');
              }}
              onImportComplete={handleMappedCsvComplete}
              onNotify={notify}
            />
          </div>
          <ToastStack
            toasts={toasts}
            onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
          />
        </>
      );
    }

    return (
      <>
        <WelcomeOnboardingView
          adminStatus={adminStatus}
          onInitializeOrg={async (settings, options) => {
            await api.initializeNewOrganization(settings, options);
            setView('dashboard');
            await refreshAll();
            notify('success', `Initialized empty workspace for ${settings.org_name}`);
          }}
          onImportDonorsCsv={handleImportDonorsCsv}
          onImportDonationsCsv={handleImportDonationsCsv}
          onImportGrantsCsv={handleImportGrantsCsv}
          onImportCommunityCsv={handleImportCommunityCsv}
          onImportJsonArchive={handleImportJsonArchive}
          onRestoreSqlite={handleEmptyDbRestoreSqlite}
          onLoadSampleOrg={async () => {
            await api.seedDemoData();
            setView('dashboard');
            await refreshAll();
            notify('info', 'Sample evaluation organization loaded');
          }}
          onNotify={notify}
        />
        <ToastStack
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </>
    );
  }

  const pendingThankYous = summary?.pendingThankYouCount || 0;

  const navGroups: Array<{
    label: string;
    items: Array<{
      id: AppView;
      title: string;
      icon: React.ReactNode;
      badge?: number;
    }>;
  }> = [
      {
        label: 'Overview',
        items: [
          {
            id: 'dashboard',
            title: 'Dashboard',
            icon: <LayoutDashboard className="w-4 h-4" />,
          },
        ],
      },
      {
        label: 'Donors & Stewardship',
        items: [
          {
            id: 'donors',
            title: 'Donors Directory',
            icon: <Users className="w-4 h-4" />,
            badge: donors.length,
          },
          {
            id: 'donations',
            title: 'Donations Ledger',
            icon: <HeartHandshake className="w-4 h-4" />,
          },
          {
            id: 'thank-yous',
            title: 'Thank-You Letters',
            icon: <MailCheck className="w-4 h-4" />,
            badge: pendingThankYous > 0 ? pendingThankYous : undefined,
          },
          {
            id: 'funds',
            title: 'Funds & Campaigns',
            icon: <FolderKanban className="w-4 h-4" />,
          },
        ],
      },
      {
        label: 'Grants Management',
        items: [
          {
            id: 'grantors',
            title: 'Grantors',
            icon: <Landmark className="w-4 h-4" />,
            badge: grantors.length,
          },
          {
            id: 'grants',
            title: 'Grants & Proposals',
            icon: <Award className="w-4 h-4" />,
            badge: grants.length,
          },
        ],
      },
      {
        label: 'Community & Outreach',
        items: [
          {
            id: 'community',
            title: 'Community Directory',
            icon: <Building2 className="w-4 h-4" />,
            badge: communityContacts.length,
          },
        ],
      },
      {
        label: 'Output & Reports',
        items: [
          {
            id: 'reports',
            title: 'Reports & Tax Statements',
            icon: <FileBarChart2 className="w-4 h-4" />,
          },
          {
            id: 'labels',
            title: 'Mailing Labels & Env.',
            icon: <Tag className="w-4 h-4" />,
          },
        ],
      },
      ...(currentUser.role === 'admin'
        ? [
            {
              label: 'Administration (Restricted)',
              items: [
                {
                  id: 'admin' as AppView,
                  title: 'Admin Console',
                  icon: <ShieldAlert className="w-4 h-4" />,
                },
              ],
            },
          ]
        : []),
    ];

  return (
    <div
      className="h-screen w-screen flex overflow-hidden bg-slate-50"
      onClick={() => {
        if (createMenuOpen) setCreateMenuOpen(false);
      }}
    >
      {/* Left Navigation Sidebar */}
      <aside className="no-print w-64 bg-slate-900 text-slate-200 flex flex-col shrink-0 select-none border-r border-slate-800">
        <div className="px-5 py-4 flex items-center gap-3 border-b border-slate-800">
          <img
            src="./images/donorbuilder-icon.svg"
            alt="DonorBuilder"
            className="w-9 h-9 rounded-xl shadow-sm shrink-0"
          />
          <div className="min-w-0">
            <div className="font-bold text-white text-sm tracking-tight truncate">
              DonorBuilder
            </div>
            <div className="text-[11px] text-emerald-400 font-medium truncate">
              Donor CRM &amp; Grant Management
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {navGroups.map((group) => (
            <div key={group.label}>
              <div className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = view === item.id;
                  const isAmberBadge = item.id === 'thank-yous' && pendingThankYous > 0;
                  const isAdminItem = item.id === 'admin';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setHighlightAdminZeroOut(false);
                        setView(item.id);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${active
                          ? isAdminItem
                            ? 'bg-rose-600 text-white shadow-xs'
                            : 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                        }`}
                    >
                      <span className="flex items-center gap-2.5">
                        {item.icon}
                        {item.title}
                      </span>
                      {item.badge !== undefined && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${isAmberBadge
                              ? 'bg-amber-400 text-amber-950'
                              : active
                                ? 'bg-emerald-700 text-emerald-100'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
            <div className="min-w-0">
              <div className="font-semibold text-white truncate">{currentUser.display_name}</div>
              <div className="text-[10px] text-slate-400 truncate">
                @{currentUser.username} •{' '}
                <span className={currentUser.role === 'admin' ? 'text-rose-400 font-semibold' : 'text-emerald-400'}>
                  {currentUser.role === 'admin' ? 'Admin' : 'User'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                await api.logout();
                setCurrentUser(null);
                setAdminSettingsAuthorized(false);
                setView('dashboard');
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-medium shrink-0"
              title="Sign Out"
            >
              <LogOut className="w-3 h-3" />
              Sign Out
            </button>
          </div>
          <div className="text-[11px] text-slate-400 flex items-center justify-between">
            <span className="truncate">{org.org_name || 'Unconfigured Org'}</span>
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="p-1 text-slate-400 hover:text-white rounded"
              title="About & Keyboard Shortcuts"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top In-Window Menu & Quick Actions Bar */}
        <header className="no-print h-13 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0 z-20">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-700">
              {org.org_name || 'New Non-Profit Organization'}
            </span>
            <span>•</span>
            <span>EIN: {org.ein || 'Unconfigured'}</span>
          </div>

          <div className="flex items-center gap-2">
            {/* Accessibility Zoom Controls */}
            <div
              className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 text-xs"
              role="group"
              aria-label="Interface Zoom"
            >
              <button
                type="button"
                onClick={() => handleSetZoom(zoomFactor - 0.1)}
                disabled={zoomFactor <= 0.75}
                title="Zoom Out (Ctrl+-)"
                aria-label="Zoom Out"
                className="px-2 py-1.5 hover:bg-slate-200/70 disabled:opacity-40 rounded-l-lg transition"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleSetZoom(1.0)}
                title="Reset Zoom to 100% (Ctrl+0)"
                aria-label={`Current zoom ${Math.round(zoomFactor * 100)}%, click to reset to 100%`}
                className="px-2 py-1.5 font-semibold tabular-nums hover:bg-slate-200/70 border-x border-slate-200 min-w-[3.25rem] text-center transition"
              >
                {Math.round(zoomFactor * 100)}%
              </button>
              <button
                type="button"
                onClick={() => handleSetZoom(zoomFactor + 0.1)}
                disabled={zoomFactor >= 2.5}
                title="Zoom In (Ctrl+=)"
                aria-label="Zoom In"
                className="px-2 py-1.5 hover:bg-slate-200/70 disabled:opacity-40 rounded-r-lg transition"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Quick Create Menu */}
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => {
                  setCreateMenuOpen(!createMenuOpen);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Quick Create
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              {createMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-52 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 text-xs z-40">
                  <button
                    type="button"
                    onClick={() => {
                      setCreateMenuOpen(false);
                      setQuickDonorOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center justify-between text-slate-700 font-medium"
                  >
                    <span>New Donor...</span>
                    <span className="text-[10px] text-slate-400">Ctrl+N</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateMenuOpen(false);
                      setPreselectedDonorId(null);
                      setQuickDonationOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center justify-between text-slate-700 font-medium"
                  >
                    <span>Record Donation...</span>
                    <span className="text-[10px] text-slate-400">Ctrl+D</span>
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setCreateMenuOpen(false);
                      setQuickGrantorOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 text-slate-700 font-medium"
                  >
                    New Grantor Organization...
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateMenuOpen(false);
                      setPreselectedGrantorId(null);
                      setQuickGrantOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center justify-between text-slate-700 font-medium"
                  >
                    <span>New Grant Application...</span>
                    <span className="text-[10px] text-slate-400">Ctrl+G</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateMenuOpen(false);
                      setView('funds');
                      setTriggerNewFundModal(true);
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 text-slate-700 font-medium"
                  >
                    New Fund / Campaign...
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateMenuOpen(false);
                      setQuickCommunityOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 text-slate-700 font-medium"
                  >
                    New Community Contact...
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="app-shell-main flex-1 overflow-y-auto p-6">
          {view === 'dashboard' && (
            <DashboardView
              summary={summary}
              org={org}
              onNavigate={setView}
              onQuickModal={(m) => {
                if (m === 'new-donor') setQuickDonorOpen(true);
                else if (m === 'new-donation') {
                  setPreselectedDonorId(null);
                  setQuickDonationOpen(true);
                } else if (m === 'new-grantor') setQuickGrantorOpen(true);
                else if (m === 'new-grant') {
                  setPreselectedGrantorId(null);
                  setQuickGrantOpen(true);
                } else if (m === 'import-center') {
                  setImportCenterOpen(true);
                }
              }}
            />
          )}

          {view === 'donors' && (
            <DonorsView
              donors={donors}
              donations={donations}
              org={org}
              onSaveDonor={handleSaveDonor}
              onDeleteDonor={handleDeleteDonor}
              onOpenNewDonationForDonor={(donorId) => {
                setPreselectedDonorId(donorId);
                setQuickDonationOpen(true);
              }}
            />
          )}

          {view === 'donations' && (
            <DonationsView
              donations={donations}
              donors={donors}
              funds={funds}
              org={org}
              onSaveDonation={handleSaveDonation}
              onDeleteDonation={handleDeleteDonation}
              onMarkThankYouSent={handleMarkThankYouSent}
              onExportCsv={handleExportDonationsCsv}
              onExportPdf={handleExportPdf}
              onPrint={handlePrint}
            />
          )}

          {view === 'thank-yous' && (
            <ThankYouView
              donations={donations}
              org={org}
              onUpdateOrg={async (updated) => {
                await withWaitCursor(async () => {
                  const next = await api.updateOrgSettings(updated);
                  setOrg(next);
                  notify('success', 'Thank-you letter logo settings saved');
                });
              }}
              onMarkSent={handleMarkThankYouSent}
              onExportPdf={handleExportPdf}
              onPrint={handlePrint}
            />
          )}

          {view === 'grantors' && (
            <GrantorsView
              grantors={grantors}
              grants={grants}
              org={org}
              onSaveGrantor={handleSaveGrantor}
              onDeleteGrantor={handleDeleteGrantor}
              onOpenNewGrantForGrantor={(grantorId) => {
                setPreselectedGrantorId(grantorId);
                setQuickGrantOpen(true);
              }}
            />
          )}

          {view === 'grants' && (
            <GrantsView
              grants={grants}
              grantPayments={grantPayments}
              grantors={grantors}
              funds={funds}
              org={org}
              onSaveGrant={handleSaveGrant}
              onDeleteGrant={handleDeleteGrant}
              onCreateGrantPayment={handleCreateGrantPayment}
              onDeleteGrantPayment={handleDeleteGrantPayment}
              onExportCsv={handleExportGrantsCsv}
            />
          )}

          {view === 'community' && (
            <CommunityDirectoryView
              contacts={communityContacts}
              onSaveContact={handleSaveCommunityContact}
              onDeleteContact={handleDeleteCommunityContact}
              onPromoteToDonor={handlePromoteCommunityContact}
              onNotify={notify}
            />
          )}

          {view === 'funds' && (
            <FundsView
              funds={funds}
              org={org}
              openCreateModalExternal={triggerNewFundModal}
              onConsumeExternalModal={() => setTriggerNewFundModal(false)}
              onSaveFund={handleSaveFund}
              onDeleteFund={handleDeleteFund}
              onSetDefaultFund={async (fundId) => {
                const next = await api.updateOrgSettings({
                  default_donation_fund_id: fundId,
                });
                setOrg(next);
                notify(
                  'success',
                  fundId ? 'Default donation fund updated' : 'Default donation fund cleared'
                );
              }}
            />
          )}

          {view === 'reports' && (
            <ReportsView
              donors={donors}
              org={org}
              onExportPdf={handleExportPdf}
              onPrint={handlePrint}
              onNotify={notify}
            />
          )}

          {view === 'labels' && (
            <MailingLabelsView
              funds={funds}
              org={org}
              onExportPdf={handleExportPdf}
              onPrint={handlePrint}
              onNotify={notify}
            />
          )}

          {currentUser.role === 'admin' && view === 'settings' && adminSettingsAuthorized && (
            <SettingsView
              org={org}
              appInfo={appInfo}
              onSaveOrg={async (updated) => {
                await withWaitCursor(async () => {
                  const next = await api.updateOrgSettings(updated);
                  setOrg(next);
                  notify('success', 'Organization settings saved');
                });
              }}
              onBackupDb={handleBackupDb}
              onExportJsonArchive={handleExportJsonArchive}
              onNavigate={setView}
              onBackToAdmin={() => {
                setAdminSettingsAuthorized(false);
                setView('admin');
              }}
            />
          )}

          {currentUser.role === 'admin' &&
            (view === 'admin' || (view === 'settings' && !adminSettingsAuthorized)) && (
            <AdminConsoleView
              currentUser={currentUser}
              adminStatus={adminStatus}
              appInfo={appInfo}
              highlightZeroOut={highlightAdminZeroOut}
              onBackupDb={handleBackupDb}
              onExportJsonArchive={handleExportJsonArchive}
              onImportDonorsCsv={handleImportDonorsCsv}
              onExportDonorsCsv={handleExportDonorsCsv}
              onImportCommunityCsv={handleImportCommunityCsv}
              onExportCommunityCsv={handleExportCommunityCsv}
              onOpenCsvMapper={() => {
                setCsvMapperReturnView('admin');
                setCsvMapperTarget('donors');
                setCsvMapperPreview(null);
                setView('csv-mapper');
              }}
              onOpenOrganizationSettings={() => {
                setAdminSettingsAuthorized(true);
                setView('settings');
              }}
              onAfterZeroOut={async () => {
                setView('dashboard');
                await refreshAll();
              }}
              onAfterRestoreOrSeed={async () => {
                await refreshAll();
              }}
              onRefreshAdminStatus={async () => {
                const st = await api.getAdminStatus();
                setAdminStatus(st);
              }}
              onNotify={notify}
            />
          )}

          {view === 'csv-mapper' && (
            <CsvImportMapperView
              initialTarget={csvMapperTarget}
              initialPreview={csvMapperPreview}
              onCancel={() => {
                setCsvMapperPreview(null);
                setView(
                  csvMapperReturnView === 'csv-mapper'
                    ? 'dashboard'
                    : csvMapperReturnView
                );
              }}
              onImportComplete={handleMappedCsvComplete}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Global Modals */}
      <ImportCenterModal
        open={importCenterOpen}
        allowSqliteRestore={adminStatus.isDatabaseEmpty}
        onClose={() => setImportCenterOpen(false)}
        onImportDonorsCsv={handleImportDonorsCsv}
        onImportDonationsCsv={handleImportDonationsCsv}
        onImportGrantsCsv={handleImportGrantsCsv}
        onImportCommunityCsv={handleImportCommunityCsv}
        onImportJsonArchive={handleImportJsonArchive}
        onRestoreSqlite={
          adminStatus.isDatabaseEmpty ? handleEmptyDbRestoreSqlite : undefined
        }
        onNotify={notify}
      />

      <DonorFormModal
        open={quickDonorOpen}
        editingDonor={null}
        onClose={() => setQuickDonorOpen(false)}
        onSave={handleSaveDonor}
      />

      <CommunityContactFormModal
        open={quickCommunityOpen}
        editingContact={null}
        onClose={() => setQuickCommunityOpen(false)}
        onSave={handleSaveCommunityContact}
      />

      <DonationFormModal
        open={quickDonationOpen}
        editingDonation={null}
        preselectedDonorId={preselectedDonorId}
        donors={donors}
        funds={funds}
        org={org}
        onClose={() => setQuickDonationOpen(false)}
        onSave={handleSaveDonation}
      />

      <GrantorFormModal
        open={quickGrantorOpen}
        editingGrantor={null}
        onClose={() => setQuickGrantorOpen(false)}
        onSave={handleSaveGrantor}
      />

      <GrantFormModal
        open={quickGrantOpen}
        editingGrant={null}
        preselectedGrantorId={preselectedGrantorId}
        grantors={grantors}
        funds={funds}
        org={org}
        onClose={() => setQuickGrantOpen(false)}
        onSave={handleSaveGrant}
      />

      {/* About & Shortcuts Modal */}
      <Modal
        open={aboutOpen}
        title="About DonorBuilder — Donation & Grant Management"
        subtitle="Desktop software for Linux and Windows"
        maxWidthClass="max-w-lg"
        onClose={() => setAboutOpen(false)}
      >
        <div className="space-y-4 text-xs text-slate-600 leading-relaxed">
          <div className="flex items-start gap-3">
            <img
              src="./images/donorbuilder-icon.svg"
              alt="DonorBuilder"
              className="w-10 h-10 rounded-xl shadow-xs shrink-0"
            />
            <p>
              <strong>DonorBuilder</strong> provides 100% offline, self-contained stewardship tracking
              for non-profit organizations — powered by an embedded Chromium GUI and built-in SQLite
              database with zero reliance on external web browsers or cloud servers.
            </p>
          </div>
          <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-1.5">
            <div className="font-bold text-slate-800 uppercase">Keyboard Shortcuts</div>
            <div className="grid grid-cols-2 gap-1">
              <span>Import Wizard: <kbd className="font-mono bg-white px-1 border rounded">Ctrl+I</kbd></span>
              <span>Admin Console: <kbd className="font-mono bg-white px-1 border rounded">Ctrl+Shift+A</kbd></span>
              <span>New Donor: <kbd className="font-mono bg-white px-1 border rounded">Ctrl+N</kbd></span>
              <span>Record Donation: <kbd className="font-mono bg-white px-1 border rounded">Ctrl+D</kbd></span>
              <span>New Grant App: <kbd className="font-mono bg-white px-1 border rounded">Ctrl+G</kbd></span>
              <span>Backup SQLite DB: <kbd className="font-mono bg-white px-1 border rounded">Ctrl+B</kbd></span>
            </div>
          </div>
          {appInfo && (
            <div className="text-[11px] text-slate-400">
              Version {appInfo.version} • Electron {appInfo.electronVersion} • Database:{' '}
              {appInfo.dbPath}
            </div>
          )}
        </div>
      </Modal>

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
};
