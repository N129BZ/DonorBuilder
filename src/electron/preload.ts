import { contextBridge, ipcRenderer } from 'electron';
import type { MenuCommand } from '../shared/types';

const donorApi = {
  // System, Backup & File Operations
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  backupDatabase: (targetPath?: string) => ipcRenderer.invoke('db:backup', targetPath),
  restoreDatabase: (adminPassphrase?: string, sourcePath?: string) =>
    ipcRenderer.invoke('db:restore', adminPassphrase, sourcePath),
  seedDemoData: (adminPassphrase?: string) =>
    ipcRenderer.invoke('db:seed-demo', adminPassphrase),
  saveCsvFile: (defaultFilename: string, csvContent: string, targetPath?: string) =>
    ipcRenderer.invoke('file:save-csv', defaultFilename, csvContent, targetPath),
  importDonorsCsvDialog: (sourcePath?: string) =>
    ipcRenderer.invoke('file:import-donors-csv', sourcePath),
  importDonationsCsvDialog: (sourcePath?: string) =>
    ipcRenderer.invoke('file:import-donations-csv', sourcePath),
  importGrantsCsvDialog: (sourcePath?: string) =>
    ipcRenderer.invoke('file:import-grants-csv', sourcePath),
  importCommunityCsvDialog: (sourcePath?: string) =>
    ipcRenderer.invoke('file:import-community-csv', sourcePath),
  previewCsvFile: (sourcePath?: string) =>
    ipcRenderer.invoke('file:preview-csv', sourcePath),
  importMappedCsv: (
    target: string,
    sourcePath: string,
    columnMapping: Record<string, string>
  ) => ipcRenderer.invoke('file:import-mapped-csv', target, sourcePath, columnMapping),
  exportJsonArchiveDialog: (targetPath?: string) =>
    ipcRenderer.invoke('file:export-json-archive', targetPath),
  importJsonArchiveDialog: (sourcePath?: string) =>
    ipcRenderer.invoke('file:import-json-archive', sourcePath),
  overwriteJsonArchiveDialog: (adminPassphrase: string, sourcePath?: string) =>
    ipcRenderer.invoke('file:overwrite-json-archive', adminPassphrase, sourcePath),
  exportCurrentViewPdf: (
    defaultFilename: string,
    options?: { landscape?: boolean; pageSize?: 'Letter' | 'A4'; noMargins?: boolean },
    targetPath?: string
  ) => ipcRenderer.invoke('file:export-pdf', defaultFilename, options, targetPath),
  printCurrentView: (options?: { noMargins?: boolean; landscape?: boolean }) =>
    ipcRenderer.invoke('file:print', options),
  importLogoImage: () => ipcRenderer.invoke('file:import-logo-image'),

  // App Authentication & User Management
  getCurrentUser: () => ipcRenderer.invoke('auth:current-user'),
  login: (username: string, password: string) =>
    ipcRenderer.invoke('auth:login', username, password),
  logout: () => ipcRenderer.invoke('auth:logout'),
  changeOwnPassword: (currentPassword: string, newPassword: string) =>
    ipcRenderer.invoke('auth:change-own-password', currentPassword, newPassword),
  listUsers: () => ipcRenderer.invoke('users:list'),
  createUser: (input: Record<string, unknown>) => ipcRenderer.invoke('users:create', input),
  updateUser: (username: string, updates: Record<string, unknown>) =>
    ipcRenderer.invoke('users:update', username, updates),
  deleteUser: (username: string) => ipcRenderer.invoke('users:delete', username),

  // Administrator Security & Strictly Admin-Only Zero-Out
  getAdminStatus: () => ipcRenderer.invoke('admin:status'),
  setupAdminPassphrase: (passphrase: string) =>
    ipcRenderer.invoke('admin:setup-passphrase', passphrase),
  verifyAdminPassphrase: (passphrase: string) =>
    ipcRenderer.invoke('admin:verify-passphrase', passphrase),
  changeAdminPassphrase: (currentPassphrase: string, newPassphrase: string) =>
    ipcRenderer.invoke('admin:change-passphrase', currentPassphrase, newPassphrase),
  zeroOutForNewOrganization: (adminPassphrase: string, resetAdminPassphrase?: boolean) =>
    ipcRenderer.invoke('admin:zero-out', adminPassphrase, resetAdminPassphrase),
  zeroOutDonorData: (adminPassphrase: string) =>
    ipcRenderer.invoke('admin:zero-out-donors', adminPassphrase),
  zeroOutCommunityData: (adminPassphrase: string) =>
    ipcRenderer.invoke('admin:zero-out-community', adminPassphrase),

  // Organization Settings & Initial Onboarding
  getOrgSettings: () => ipcRenderer.invoke('org:get'),
  updateOrgSettings: (settings: Record<string, unknown>) =>
    ipcRenderer.invoke('org:update', settings),
  initializeNewOrganization: (
    settings: Record<string, unknown>,
    options?: { adminPassphrase?: string; createDefaultFund?: boolean }
  ) => ipcRenderer.invoke('org:init-new', settings, options),

  // Funds
  listFunds: () => ipcRenderer.invoke('funds:list'),
  createFund: (input: Record<string, unknown>) => ipcRenderer.invoke('funds:create', input),
  updateFund: (id: number, input: Record<string, unknown>) =>
    ipcRenderer.invoke('funds:update', id, input),
  deleteFund: (id: number) => ipcRenderer.invoke('funds:delete', id),

  // Donors
  listDonors: (filters?: Record<string, unknown>) => ipcRenderer.invoke('donors:list', filters),
  getDonor: (id: number) => ipcRenderer.invoke('donors:get', id),
  createDonor: (input: Record<string, unknown>) => ipcRenderer.invoke('donors:create', input),
  updateDonor: (id: number, input: Record<string, unknown>) =>
    ipcRenderer.invoke('donors:update', id, input),
  deleteDonor: (id: number) => ipcRenderer.invoke('donors:delete', id),

  // Donations & Thank-You Tracking
  listDonations: (filters?: Record<string, unknown>) =>
    ipcRenderer.invoke('donations:list', filters),
  getDonation: (id: number) => ipcRenderer.invoke('donations:get', id),
  createDonation: (input: Record<string, unknown>) =>
    ipcRenderer.invoke('donations:create', input),
  updateDonation: (id: number, input: Record<string, unknown>) =>
    ipcRenderer.invoke('donations:update', id, input),
  deleteDonation: (id: number) => ipcRenderer.invoke('donations:delete', id),
  markThankYouSent: (
    donationIds: number[],
    sentDate: string,
    method: string,
    sentBy: string
  ) => ipcRenderer.invoke('donations:mark-thank-you', donationIds, sentDate, method, sentBy),

  // Grantors
  listGrantors: (filters?: Record<string, unknown>) =>
    ipcRenderer.invoke('grantors:list', filters),
  getGrantor: (id: number) => ipcRenderer.invoke('grantors:get', id),
  createGrantor: (input: Record<string, unknown>) =>
    ipcRenderer.invoke('grantors:create', input),
  updateGrantor: (id: number, input: Record<string, unknown>) =>
    ipcRenderer.invoke('grantors:update', id, input),
  deleteGrantor: (id: number) => ipcRenderer.invoke('grantors:delete', id),

  // Grant Applications & Grants Received
  listGrantApplications: (filters?: Record<string, unknown>) =>
    ipcRenderer.invoke('grants:list', filters),
  getGrantApplication: (id: number) => ipcRenderer.invoke('grants:get', id),
  createGrantApplication: (input: Record<string, unknown>) =>
    ipcRenderer.invoke('grants:create', input),
  updateGrantApplication: (id: number, input: Record<string, unknown>) =>
    ipcRenderer.invoke('grants:update', id, input),
  deleteGrantApplication: (id: number) => ipcRenderer.invoke('grants:delete', id),

  // Grant Payments / Disbursements
  listGrantPayments: (grantId?: number) => ipcRenderer.invoke('grant-payments:list', grantId),
  createGrantPayment: (input: Record<string, unknown>) =>
    ipcRenderer.invoke('grant-payments:create', input),
  deleteGrantPayment: (id: number) => ipcRenderer.invoke('grant-payments:delete', id),

  // Community Directory
  listCommunityContacts: (filters?: Record<string, unknown>) =>
    ipcRenderer.invoke('community:list', filters),
  getCommunityContact: (id: number) => ipcRenderer.invoke('community:get', id),
  createCommunityContact: (input: Record<string, unknown>) =>
    ipcRenderer.invoke('community:create', input),
  updateCommunityContact: (id: number, input: Record<string, unknown>) =>
    ipcRenderer.invoke('community:update', id, input),
  deleteCommunityContact: (id: number) => ipcRenderer.invoke('community:delete', id),
  promoteCommunityContactToDonor: (id: number) =>
    ipcRenderer.invoke('community:promote-to-donor', id),

  // Analytics, Reports & Mailings
  getDashboardSummary: () => ipcRenderer.invoke('analytics:dashboard'),
  getReportsBundle: (startDate: string, endDate: string, referenceYear?: number) =>
    ipcRenderer.invoke('reports:bundle', startDate, endDate, referenceYear),
  getAnnualTaxStatements: (year: number, donorId?: number) =>
    ipcRenderer.invoke('reports:tax-statements', year, donorId),
  getMailingRecipients: (options: Record<string, unknown>) =>
    ipcRenderer.invoke('mailings:recipients', options),

  // View / Accessibility Zoom
  getZoomFactor: () => ipcRenderer.invoke('view:get-zoom'),
  setZoomFactor: (factor: number) => ipcRenderer.invoke('view:set-zoom', factor),
  onZoomChanged: (callback: (factor: number) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, factor: number) => callback(factor);
    ipcRenderer.on('view:zoom-changed', listener);
    return () => {
      ipcRenderer.removeListener('view:zoom-changed', listener);
    };
  },

  // Menu Command Listener
  onMenuCommand: (callback: (cmd: MenuCommand) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, cmd: MenuCommand) => callback(cmd);
    ipcRenderer.on('menu:command', listener);
    return () => {
      ipcRenderer.removeListener('menu:command', listener);
    };
  },
  onDatabaseChanged: (callback: () => void) => {
    const listener = () => callback();
    ipcRenderer.on('db:changed', listener);
    return () => {
      ipcRenderer.removeListener('db:changed', listener);
    };
  },
};

contextBridge.exposeInMainWorld('donorApi', donorApi);
