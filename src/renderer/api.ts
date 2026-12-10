import type {
  AdminStatus,
  AnnualTaxStatement,
  AppUser,
  CommunityContact,
  CommunityContactInput,
  CreateUserInput,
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
  MailingRecipient,
  MenuCommand,
  OrgSettings,
  ReportsBundle,
  ThankYouMethod,
  UserRole,
} from '../shared/types';

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
  arch: string;
  electronVersion: string;
  chromeVersion: string;
  nodeVersion: string;
  dbPath: string;
  counts: {
    donors: number;
    donations: number;
    grantors: number;
    grants: number;
    funds: number;
    communityContacts: number;
  };
}

export interface DonorApi {
  getAppInfo(): Promise<AppInfo>;
  backupDatabase(targetPath?: string): Promise<{ canceled: boolean; filePath?: string }>;
  restoreDatabase(
    adminPassphrase?: string,
    sourcePath?: string
  ): Promise<{
    canceled: boolean;
    filePath?: string;
    counts?: AppInfo['counts'];
  }>;
  seedDemoData(adminPassphrase?: string): Promise<{ ok: boolean; counts: AppInfo['counts'] }>;
  saveCsvFile(
    defaultFilename: string,
    csvContent: string,
    targetPath?: string
  ): Promise<{ canceled: boolean; filePath?: string }>;
  importDonorsCsvDialog(sourcePath?: string): Promise<ImportSummary>;
  importDonationsCsvDialog(sourcePath?: string): Promise<ImportSummary>;
  importGrantsCsvDialog(sourcePath?: string): Promise<ImportSummary>;
  importCommunityCsvDialog(sourcePath?: string): Promise<ImportSummary>;
  previewCsvFile(sourcePath?: string): Promise<CsvPreviewResult>;
  importMappedCsv(
    target: CsvImportTarget,
    sourcePath: string,
    columnMapping: Record<string, string>
  ): Promise<ImportSummary>;
  exportJsonArchiveDialog(
    targetPath?: string
  ): Promise<{ canceled: boolean; filePath?: string }>;
  importJsonArchiveDialog(sourcePath?: string): Promise<ImportSummary>;
  overwriteJsonArchiveDialog(
    adminPassphrase: string,
    sourcePath?: string
  ): Promise<ImportSummary>;
  exportCurrentViewPdf(
    defaultFilename: string,
    options?: { landscape?: boolean; pageSize?: 'Letter' | 'A4'; noMargins?: boolean },
    targetPath?: string
  ): Promise<{ canceled: boolean; filePath?: string; byteLength?: number }>;
  printCurrentView(options?: {
    noMargins?: boolean;
    landscape?: boolean;
  }): Promise<{ ok: boolean }>;
  importLogoImage(): Promise<{ canceled: boolean; logoUrl?: string }>;

  // App Authentication & User Management
  getCurrentUser(): Promise<AppUser | null>;
  login(username: string, password: string): Promise<AppUser | null>;
  logout(): Promise<{ ok: boolean }>;
  changeOwnPassword(currentPassword: string, newPassword: string): Promise<{ ok: boolean }>;
  listUsers(): Promise<AppUser[]>;
  createUser(input: CreateUserInput): Promise<AppUser>;
  updateUser(
    username: string,
    updates: { display_name?: string; role?: UserRole; active?: boolean; password?: string }
  ): Promise<AppUser>;
  deleteUser(username: string): Promise<{ ok: boolean }>;

  // Administrator Security & Strictly Admin-Only Zero-Out
  getAdminStatus(): Promise<AdminStatus>;
  setupAdminPassphrase(passphrase: string): Promise<AdminStatus>;
  verifyAdminPassphrase(passphrase: string): Promise<boolean>;
  changeAdminPassphrase(
    currentPassphrase: string,
    newPassphrase: string
  ): Promise<{ ok: boolean }>;
  zeroOutForNewOrganization(
    adminPassphrase: string,
    resetAdminPassphrase?: boolean
  ): Promise<{ ok: boolean; status: AdminStatus; counts: AppInfo['counts'] }>;
  zeroOutDonorData(adminPassphrase: string): Promise<{
    ok: boolean;
    deletedDonors: number;
    deletedDonations: number;
    counts: AppInfo['counts'];
  }>;
  zeroOutCommunityData(adminPassphrase: string): Promise<{
    ok: boolean;
    deletedCommunityContacts: number;
    counts: AppInfo['counts'];
  }>;

  // Organization Settings & Onboarding
  getOrgSettings(): Promise<OrgSettings>;
  updateOrgSettings(settings: Partial<OrgSettings>): Promise<OrgSettings>;
  initializeNewOrganization(
    settings: Partial<OrgSettings>,
    options?: { adminPassphrase?: string; createDefaultFund?: boolean }
  ): Promise<OrgSettings>;

  listFunds(): Promise<Fund[]>;
  createFund(input: FundInput): Promise<Fund>;
  updateFund(id: number, input: Partial<FundInput>): Promise<Fund>;
  deleteFund(id: number): Promise<void>;

  listDonors(filters?: {
    search?: string;
    donorType?: string;
    donorTier?: string;
    status?: string;
    year?: number;
  }): Promise<Donor[]>;
  getDonor(id: number): Promise<Donor | null>;
  createDonor(input: DonorInput): Promise<Donor>;
  updateDonor(id: number, input: Partial<DonorInput>): Promise<Donor>;
  deleteDonor(id: number): Promise<void>;

  listDonations(filters?: {
    donorId?: number;
    fundId?: number;
    thankYouStatus?: string;
    paymentMethod?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
  }): Promise<Donation[]>;
  getDonation(id: number): Promise<Donation | null>;
  createDonation(input: DonationInput): Promise<Donation>;
  updateDonation(id: number, input: Partial<DonationInput>): Promise<Donation>;
  deleteDonation(id: number): Promise<void>;
  markThankYouSent(
    donationIds: number[],
    sentDate: string,
    method: ThankYouMethod,
    sentBy: string
  ): Promise<number>;

  listGrantors(filters?: {
    search?: string;
    grantorType?: string;
    relationshipStatus?: string;
  }): Promise<Grantor[]>;
  getGrantor(id: number): Promise<Grantor | null>;
  createGrantor(input: GrantorInput): Promise<Grantor>;
  updateGrantor(id: number, input: Partial<GrantorInput>): Promise<Grantor>;
  deleteGrantor(id: number): Promise<void>;

  listGrantApplications(filters?: {
    grantorId?: number;
    status?: string;
    search?: string;
  }): Promise<GrantApplication[]>;
  getGrantApplication(id: number): Promise<GrantApplication | null>;
  createGrantApplication(input: GrantApplicationInput): Promise<GrantApplication>;
  updateGrantApplication(
    id: number,
    input: Partial<GrantApplicationInput>
  ): Promise<GrantApplication>;
  deleteGrantApplication(id: number): Promise<void>;

  listGrantPayments(grantId?: number): Promise<GrantPayment[]>;
  createGrantPayment(input: GrantPaymentInput): Promise<GrantPayment>;
  deleteGrantPayment(id: number): Promise<void>;

  listCommunityContacts(filters?: {
    search?: string;
    category?: string;
    status?: string;
  }): Promise<CommunityContact[]>;
  getCommunityContact(id: number): Promise<CommunityContact>;
  createCommunityContact(input: CommunityContactInput): Promise<CommunityContact>;
  updateCommunityContact(
    id: number,
    input: Partial<CommunityContactInput>
  ): Promise<CommunityContact>;
  deleteCommunityContact(id: number): Promise<void>;
  promoteCommunityContactToDonor(id: number): Promise<Donor>;

  getDashboardSummary(): Promise<DashboardSummary>;
  getReportsBundle(
    startDate: string,
    endDate: string,
    referenceYear?: number
  ): Promise<ReportsBundle>;
  getAnnualTaxStatements(year: number, donorId?: number): Promise<AnnualTaxStatement[]>;
  getMailingRecipients(options: {
    audience: 'donors' | 'grantors' | 'both' | 'community' | 'all';
    respectMailOptIn?: boolean;
    onlyCompleteAddresses?: boolean;
    donorTier?: string;
    communityCategory?: string;
    fundId?: number | null;
    donatedStartDate?: string;
    donatedEndDate?: string;
    minLifetimeDonated?: number;
    onlyPendingThankYou?: boolean;
    nameFormat?: 'envelope' | 'full_name' | 'organization_first';
  }): Promise<MailingRecipient[]>;

  getZoomFactor(): Promise<number>;
  setZoomFactor(factor: number): Promise<number>;
  onZoomChanged(callback: (factor: number) => void): () => void;

  onMenuCommand(callback: (cmd: MenuCommand) => void): () => void;
  onDatabaseChanged(callback: () => void): () => void;
}

declare global {
  interface Window {
    donorApi: DonorApi;
  }
}

export const api: DonorApi = window.donorApi;
