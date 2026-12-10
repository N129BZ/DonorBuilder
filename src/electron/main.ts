import { app, BrowserWindow, dialog, ipcMain, Menu } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { DonorDatabase } from './database';
import { seedDemoData } from './seed';
import { buildApplicationMenu, type MenuZoomControls } from './menu';
import { parseCsvWithHeaders } from '../shared/formatters';
import type { AppUser, CreateUserInput, CsvImportTarget, UserRole } from '../shared/types';

let mainWindow: BrowserWindow | null = null;
let database: DonorDatabase | null = null;
let currentUser: AppUser | null = null;
let currentZoomFactor = 1.0;

function requireAuth(): AppUser {
  if (!currentUser) {
    throw new Error('Authentication required. Please sign in.');
  }
  return currentUser;
}

function requireAdmin(): AppUser {
  const user = requireAuth();
  if (user.role !== 'admin') {
    throw new Error('Administrator privileges required.');
  }
  return user;
}

const MIN_ZOOM_FACTOR = 0.75;
const MAX_ZOOM_FACTOR = 2.5;

function clampZoomFactor(factor: number): number {
  if (!Number.isFinite(factor)) return 1.0;
  return Math.round(Math.min(MAX_ZOOM_FACTOR, Math.max(MIN_ZOOM_FACTOR, factor)) * 100) / 100;
}

function getUiPreferencesPath(): string {
  return path.join(app.getPath('userData'), 'ui-preferences.json');
}

function loadZoomPreference(): number {
  try {
    const raw = fs.readFileSync(getUiPreferencesPath(), 'utf-8');
    const parsed = JSON.parse(raw) as { zoomFactor?: unknown };
    if (typeof parsed.zoomFactor === 'number') {
      return clampZoomFactor(parsed.zoomFactor);
    }
  } catch {
    // Missing or unreadable preferences file defaults to 100%
  }
  return 1.0;
}

function saveZoomPreference(factor: number): void {
  try {
    const prefsPath = getUiPreferencesPath();
    fs.mkdirSync(path.dirname(prefsPath), { recursive: true });
    fs.writeFileSync(prefsPath, JSON.stringify({ zoomFactor: factor }, null, 2), 'utf-8');
  } catch {
    // Ignore persistence errors if userData is read-only
  }
}

const zoomControls: MenuZoomControls = {
  getZoomFactor: () => currentZoomFactor,
  setZoomFactor: (factor: number) => {
    applyZoomFactor(factor);
  },
  stepZoom: (delta: number) => {
    applyZoomFactor(currentZoomFactor + delta);
  },
};

function rebuildMenu(): void {
  const menu = buildApplicationMenu(() => mainWindow, zoomControls);
  Menu.setApplicationMenu(menu);
}

function applyZoomFactor(factor: number): number {
  const clamped = clampZoomFactor(factor);
  currentZoomFactor = clamped;
  saveZoomPreference(clamped);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.setZoomFactor(clamped);
    mainWindow.webContents.send('view:zoom-changed', clamped);
  }
  rebuildMenu();
  return clamped;
}

function resolveDatabasePath(): string {
  if (process.env.HABITATTRACK_DB_PATH) {
    return process.env.HABITATTRACK_DB_PATH;
  }
  if (process.env.DONORTRACK_DB_PATH) {
    return process.env.DONORTRACK_DB_PATH;
  }
  const userDataDir = app.getPath('userData');
  const targetDbPath = path.join(userDataDir, 'donorbuilder.sqlite');
  if (!fs.existsSync(targetDbPath)) {
    const parentConfigDir = path.dirname(userDataDir);
    for (const legacyDir of ['DonorTrack', 'donortrack']) {
      const legacyDb = path.join(parentConfigDir, legacyDir, 'donortrack.sqlite');
      if (fs.existsSync(legacyDb)) {
        fs.mkdirSync(userDataDir, { recursive: true });
        fs.copyFileSync(legacyDb, targetDbPath);
        break;
      }
    }
  }
  return targetDbPath;
}

function initDatabase(): DonorDatabase {
  const dbPath = resolveDatabasePath();
  const db = new DonorDatabase(dbPath);

  // Fresh databases open 100% empty so the user is presented with the
  // Onboarding & Import experience. Demo seeding only runs if explicitly requested.
  if (
    (process.env.HABITATTRACK_AUTO_SEED === '1' ||
      process.env.DONORTRACK_AUTO_SEED === '1') &&
    db.isDatabaseEmpty()
  ) {
    seedDemoData(db);
  }
  return db;
}

function registerIpcHandlers(): void {
  const getDb = (): DonorDatabase => {
    if (!database) {
      database = initDatabase();
    }
    return database;
  };

  ipcMain.handle('app:info', () => {
    const db = getDb();
    return {
      name: 'DonorBuilder',
      version: app.getVersion(),
      platform: process.platform,
      arch: process.arch,
      electronVersion: process.versions.electron,
      chromeVersion: process.versions.chrome,
      nodeVersion: process.versions.node,
      dbPath: db.dbPath,
      counts: db.getRecordCounts(),
    };
  });

  // App Authentication & User Management
  ipcMain.handle('auth:current-user', () => currentUser);
  ipcMain.handle('auth:login', (_e, username: string, password: string) => {
    const db = getDb();
    const user = db.authenticateUser(username, password);
    currentUser = user;
    return user;
  });
  ipcMain.handle('auth:logout', () => {
    currentUser = null;
    return { ok: true };
  });
  ipcMain.handle(
    'auth:change-own-password',
    (_e, currentPassword: string, newPassword: string) => {
      const user = requireAuth();
      getDb().changeOwnPassword(user.username, currentPassword, newPassword);
      return { ok: true };
    }
  );
  ipcMain.handle('users:list', () => {
    requireAdmin();
    return getDb().listUsers();
  });
  ipcMain.handle('users:create', (_e, input: CreateUserInput) => {
    requireAdmin();
    return getDb().createUser(input);
  });
  ipcMain.handle(
    'users:update',
    (
      _e,
      username: string,
      updates: { display_name?: string; role?: UserRole; active?: boolean; password?: string }
    ) => {
      const actor = requireAdmin();
      if (username.trim().toLowerCase() === 'admin' && actor.username !== 'admin') {
        throw new Error('Only the master admin account (@admin) can modify the Administrator account.');
      }
      const updated = getDb().updateUser(username, updates);
      if (updated.username === actor.username) {
        currentUser = updated;
      }
      return updated;
    }
  );
  ipcMain.handle('users:delete', (_e, username: string) => {
    const actor = requireAdmin();
    const target = username.trim().toLowerCase();
    if (target === actor.username) {
      throw new Error('You cannot delete your own active account.');
    }
    if (target === 'admin') {
      throw new Error('The master admin account (@admin) cannot be deleted.');
    }
    getDb().deleteUser(username);
    return { ok: true };
  });

  // Administrator Security & Strictly Admin-Only Zero-Out
  ipcMain.handle('admin:status', () => getDb().getAdminStatus());
  ipcMain.handle('admin:setup-passphrase', (_e, passphrase: string) => {
    requireAdmin();
    getDb().setupAdminPassphrase(passphrase);
    return getDb().getAdminStatus();
  });
  ipcMain.handle('admin:verify-passphrase', (_e, passphrase: string) => {
    const actor = requireAdmin();
    return getDb().verifyAdminPassphrase(passphrase, actor.username);
  });
  ipcMain.handle(
    'admin:change-passphrase',
    (_e, currentPassphrase: string, newPassphrase: string) => {
      requireAdmin();
      getDb().changeAdminPassphrase(currentPassphrase, newPassphrase);
      return { ok: true };
    }
  );
  ipcMain.handle(
    'admin:zero-out',
    (_e, adminPassphrase: string, resetAdminPassphrase?: boolean) => {
      const actor = requireAdmin();
      if (actor.username !== 'admin') {
        throw new Error('Only the master admin account (@admin) can zero out the application.');
      }
      const status = getDb().zeroOutForNewOrganization(
        adminPassphrase,
        Boolean(resetAdminPassphrase)
      );
      return { ok: true, status, counts: getDb().getRecordCounts() };
    }
  );
  ipcMain.handle('admin:zero-out-donors', (_e, adminPassphrase?: string) => {
    const actor = requireAdmin();
    const res = getDb().zeroOutDonorData(
      adminPassphrase || '',
      actor.username,
      !adminPassphrase
    );
    return { ok: true, ...res };
  });
  ipcMain.handle('admin:zero-out-community', (_e, adminPassphrase?: string) => {
    const actor = requireAdmin();
    const res = getDb().zeroOutCommunityData(
      adminPassphrase || '',
      actor.username,
      !adminPassphrase
    );
    return { ok: true, ...res };
  });

  // Backup & Restore (overwriting a non-empty database requires Admin privileges)
  ipcMain.handle('db:backup', async (_evt, targetPath?: string) => {
    const db = getDb();
    let dest = targetPath;
    if (!dest) {
      const today = new Date().toISOString().slice(0, 10);
      const res = await dialog.showSaveDialog(mainWindow!, {
        title: 'Backup DonorBuilder Database',
        defaultPath: `donorbuilder-backup-${today}.sqlite`,
        filters: [{ name: 'SQLite Database', extensions: ['sqlite', 'db'] }],
      });
      if (res.canceled || !res.filePath) {
        return { canceled: true };
      }
      dest = res.filePath;
    }
    db.backupTo(dest);
    return { canceled: false, filePath: dest };
  });

  ipcMain.handle(
    'db:restore',
    async (_evt, adminPassphrase?: string, sourcePath?: string) => {
      const actor = requireAdmin();
      const db = getDb();
      if (adminPassphrase && !db.verifyAdminPassphrase(adminPassphrase, actor.username)) {
        throw new Error(
          'Administrator passphrase is required to overwrite an existing database.'
        );
      }

      let src = sourcePath;
      if (!src) {
        const res = await dialog.showOpenDialog(mainWindow!, {
          title: 'Import / Restore DonorBuilder SQLite Database (.sqlite, .db)',
          properties: ['openFile'],
          filters: [{ name: 'SQLite Database', extensions: ['sqlite', 'db'] }],
        });
        if (res.canceled || !res.filePaths[0]) {
          return { canceled: true };
        }
        src = res.filePaths[0];
      }
      db.restoreFrom(src);
      return { canceled: false, filePath: src, counts: db.getRecordCounts() };
    }
  );

  ipcMain.handle('db:seed-demo', (_evt, adminPassphrase?: string) => {
    const actor = requireAdmin();
    const db = getDb();
    if (adminPassphrase && !db.verifyAdminPassphrase(adminPassphrase, actor.username)) {
      throw new Error('Administrator passphrase required to inject demo records.');
    }
    seedDemoData(db);
    return { ok: true, counts: db.getRecordCounts() };
  });

  ipcMain.handle(
    'file:save-csv',
    async (_evt, defaultFilename: string, csvContent: string, targetPath?: string) => {
      let dest = targetPath;
      if (!dest) {
        const res = await dialog.showSaveDialog(mainWindow!, {
          title: 'Save CSV File',
          defaultPath: defaultFilename,
          filters: [{ name: 'CSV Spreadsheet', extensions: ['csv'] }],
        });
        if (res.canceled || !res.filePath) {
          return { canceled: true };
        }
        dest = res.filePath;
      }
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, '\uFEFF' + csvContent, 'utf8');
      return { canceled: false, filePath: dest };
    }
  );

  const notifyDbChanged = () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('db:changed');
    }
  };

  ipcMain.handle('file:import-donors-csv', async (_evt, sourcePath?: string) => {
    const db = getDb();
    let src = sourcePath;
    if (!src) {
      const res = await dialog.showOpenDialog(mainWindow!, {
        title: 'Import Donors from CSV',
        properties: ['openFile'],
        filters: [{ name: 'CSV Files', extensions: ['csv', 'txt'] }],
      });
      if (res.canceled || !res.filePaths[0]) {
        return { canceled: true };
      }
      src = res.filePaths[0];
    }
    const content = fs.readFileSync(src, 'utf8');
    const summary = db.importDonorsCsv(content);
    notifyDbChanged();
    return {
      canceled: false,
      filePath: src,
      donorsImported: summary.imported,
      donationsImported: 0,
      grantorsImported: 0,
      grantsImported: 0,
      fundsImported: 0,
      skipped: summary.skipped,
      detectedHeaders: summary.detectedHeaders,
    };
  });

  ipcMain.handle('file:import-donations-csv', async (_evt, sourcePath?: string) => {
    const db = getDb();
    let src = sourcePath;
    if (!src) {
      const res = await dialog.showOpenDialog(mainWindow!, {
        title: 'Import Donations from CSV',
        properties: ['openFile'],
        filters: [{ name: 'CSV Files', extensions: ['csv', 'txt'] }],
      });
      if (res.canceled || !res.filePaths[0]) {
        return { canceled: true };
      }
      src = res.filePaths[0];
    }
    const content = fs.readFileSync(src, 'utf8');
    const summary = db.importDonationsCsv(content);
    return { canceled: false, filePath: src, ...summary };
  });

  ipcMain.handle('file:import-grants-csv', async (_evt, sourcePath?: string) => {
    const db = getDb();
    let src = sourcePath;
    if (!src) {
      const res = await dialog.showOpenDialog(mainWindow!, {
        title: 'Import Grantors & Grants from CSV',
        properties: ['openFile'],
        filters: [{ name: 'CSV Files', extensions: ['csv', 'txt'] }],
      });
      if (res.canceled || !res.filePaths[0]) {
        return { canceled: true };
      }
      src = res.filePaths[0];
    }
    const content = fs.readFileSync(src, 'utf8');
    const summary = db.importGrantsCsv(content);
    return { canceled: false, filePath: src, ...summary };
  });

  ipcMain.handle('file:import-community-csv', async (_evt, sourcePath?: string) => {
    const db = getDb();
    let src = sourcePath;
    if (!src) {
      const res = await dialog.showOpenDialog(mainWindow!, {
        title: 'Import Community Directory Contacts from CSV',
        properties: ['openFile'],
        filters: [{ name: 'CSV Files', extensions: ['csv', 'txt'] }],
      });
      if (res.canceled || !res.filePaths[0]) {
        return { canceled: true };
      }
      src = res.filePaths[0];
    }
    const content = fs.readFileSync(src, 'utf8');
    const summary = db.importCommunityContactsCsv(content);
    notifyDbChanged();
    return { canceled: false, filePath: src, ...summary };
  });

  ipcMain.handle('file:preview-csv', async (_evt, sourcePath?: string) => {
    let src = sourcePath;
    if (!src) {
      const res = await dialog.showOpenDialog(mainWindow!, {
        title: 'Select CSV File to Map & Import',
        properties: ['openFile'],
        filters: [{ name: 'CSV & Delimited Files', extensions: ['csv', 'txt', 'tsv'] }],
      });
      if (res.canceled || !res.filePaths[0]) {
        return {
          canceled: true,
          rawHeaders: [],
          normalizedHeaders: [],
          sampleRows: [],
          totalRows: 0,
        };
      }
      src = res.filePaths[0];
    }
    const content = fs.readFileSync(src, 'utf8');
    const parsed = parseCsvWithHeaders(content);
    return {
      canceled: false,
      filePath: src,
      fileName: path.basename(src),
      rawHeaders: parsed.rawHeaders,
      normalizedHeaders: parsed.normalizedHeaders,
      sampleRows: parsed.rows.slice(0, 15),
      totalRows: parsed.rows.length,
    };
  });

  ipcMain.handle(
    'file:import-mapped-csv',
    async (
      _evt,
      target: CsvImportTarget,
      sourcePath: string,
      columnMapping: Record<string, string>
    ) => {
      const db = getDb();
      const content = fs.readFileSync(sourcePath, 'utf8');
      const summary = db.importMappedCsv(target, content, columnMapping);
      notifyDbChanged();
      return { canceled: false, filePath: sourcePath, ...summary };
    }
  );

  ipcMain.handle('file:export-json-archive', async (_evt, targetPath?: string) => {
    const db = getDb();
    let dest = targetPath;
    if (!dest) {
      const today = new Date().toISOString().slice(0, 10);
      const res = await dialog.showSaveDialog(mainWindow!, {
        title: 'Export Full Organization JSON Archive',
        defaultPath: `donorbuilder-archive-${today}.json`,
        filters: [{ name: 'DonorBuilder JSON Archive', extensions: ['json'] }],
      });
      if (res.canceled || !res.filePath) {
        return { canceled: true };
      }
      dest = res.filePath;
    }
    const json = db.exportJsonArchive();
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, json, 'utf8');
    return { canceled: false, filePath: dest };
  });

  ipcMain.handle('file:import-json-archive', async (_evt, sourcePath?: string) => {
    const db = getDb();
    let src = sourcePath;
    if (!src) {
      const res = await dialog.showOpenDialog(mainWindow!, {
        title: 'Import Organization JSON Archive',
        properties: ['openFile'],
        filters: [{ name: 'DonorBuilder JSON Archive', extensions: ['json'] }],
      });
      if (res.canceled || !res.filePaths[0]) {
        return { canceled: true };
      }
      src = res.filePaths[0];
    }
    const content = fs.readFileSync(src, 'utf8');
    const summary = db.importJsonArchive(content);
    return { canceled: false, filePath: src, ...summary };
  });

  ipcMain.handle(
    'file:overwrite-json-archive',
    async (_evt, adminPassphrase?: string, sourcePath?: string) => {
      const actor = requireAdmin();
      const db = getDb();
      if (adminPassphrase && !db.verifyAdminPassphrase(adminPassphrase, actor.username)) {
        throw new Error('Administrator password verification failed.');
      }
      let src = sourcePath;
      if (!src) {
        const res = await dialog.showOpenDialog(mainWindow!, {
          title: 'Import & Overwrite Organization JSON Archive',
          properties: ['openFile'],
          filters: [{ name: 'DonorBuilder JSON Archive', extensions: ['json'] }],
        });
        if (res.canceled || !res.filePaths[0]) {
          return {
            canceled: true,
            donorsImported: 0,
            donationsImported: 0,
            grantorsImported: 0,
            grantsImported: 0,
            fundsImported: 0,
            skipped: 0,
          };
        }
        src = res.filePaths[0];
      }
      const content = fs.readFileSync(src, 'utf8');
      const summary = db.overwriteFromJsonArchive(
        content,
        adminPassphrase || '',
        actor.username,
        !adminPassphrase
      );
      mainWindow?.webContents.send('db:changed');
      return { canceled: false, filePath: src, ...summary };
    }
  );

  ipcMain.handle('file:import-logo-image', async () => {
    requireAdmin();
    const res = await dialog.showOpenDialog(mainWindow!, {
      title: 'Import Letterhead Logo Image',
      properties: ['openFile'],
      filters: [
        { name: 'Image Files', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'] },
      ],
    });
    if (res.canceled || !res.filePaths[0]) {
      return { canceled: true };
    }
    const src = res.filePaths[0];
    const ext = path.extname(src);
    const base =
      path
        .basename(src, ext)
        .replace(/[^a-zA-Z0-9._-]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'logo';
    const fileName = `${base}${ext}`;

    let copiedToAppImages = false;
    const appRoot = app.getAppPath();
    const publicDir = path.join(appRoot, 'public');
    if (fs.existsSync(publicDir)) {
      try {
        const publicImagesDir = path.join(publicDir, 'images');
        fs.mkdirSync(publicImagesDir, { recursive: true });
        fs.copyFileSync(src, path.join(publicImagesDir, fileName));
        copiedToAppImages = true;
      } catch {
        // Ignore if app path is read-only
      }
    }
    try {
      const distImagesDir = path.join(appRoot, 'dist', 'images');
      fs.mkdirSync(distImagesDir, { recursive: true });
      fs.copyFileSync(src, path.join(distImagesDir, fileName));
      copiedToAppImages = true;
    } catch {
      // Ignore if app path is read-only (e.g. packaged asar)
    }

    if (copiedToAppImages) {
      return { canceled: false, logoUrl: `./images/${fileName}` };
    }

    const userImagesDir = path.join(app.getPath('userData'), 'images');
    fs.mkdirSync(userImagesDir, { recursive: true });
    const fallbackDest = path.join(userImagesDir, fileName);
    fs.copyFileSync(src, fallbackDest);
    return { canceled: false, logoUrl: `file://${fallbackDest.replace(/\\/g, '/')}` };
  });

  ipcMain.handle(
    'file:export-pdf',
    async (
      _evt,
      defaultFilename: string,
      options?: { landscape?: boolean; pageSize?: 'Letter' | 'A4'; noMargins?: boolean },
      targetPath?: string
    ) => {
      if (!mainWindow || mainWindow.isDestroyed()) {
        throw new Error('Main window unavailable');
      }
      let dest = targetPath;
      if (!dest) {
        const res = await dialog.showSaveDialog(mainWindow, {
          title: 'Save Document / Report as PDF',
          defaultPath: defaultFilename,
          filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
        });
        if (res.canceled || !res.filePath) {
          return { canceled: true };
        }
        dest = res.filePath;
      }
      const wasZoomed = Math.abs(currentZoomFactor - 1.0) >= 0.005;
      if (wasZoomed) {
        mainWindow.webContents.setZoomFactor(1.0);
      }
      try {
        const pdfBuffer = await mainWindow.webContents.printToPDF({
          printBackground: true,
          landscape: Boolean(options?.landscape),
          pageSize: options?.pageSize || 'Letter',
          preferCSSPageSize: true,
          margins: options?.noMargins
            ? { top: 0, bottom: 0, left: 0, right: 0 }
            : undefined,
        });
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, pdfBuffer);
        return { canceled: false, filePath: dest, byteLength: pdfBuffer.byteLength };
      } finally {
        if (wasZoomed && mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.setZoomFactor(currentZoomFactor);
        }
      }
    }
  );

  ipcMain.handle('file:print', async (_evt, options?: { noMargins?: boolean; landscape?: boolean }) => {
    if (!mainWindow || mainWindow.isDestroyed()) return { ok: false };
    const wasZoomed = Math.abs(currentZoomFactor - 1.0) >= 0.005;
    if (wasZoomed) {
      mainWindow.webContents.setZoomFactor(1.0);
    }
    mainWindow.webContents.print(
      {
        printBackground: true,
        landscape: Boolean(options?.landscape),
        margins: options?.noMargins
          ? { marginType: 'none' }
          : { marginType: 'default' },
      },
      () => {
        if (wasZoomed && mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.setZoomFactor(currentZoomFactor);
        }
      }
    );
    return { ok: true };
  });

  // View / Accessibility Zoom
  ipcMain.handle('view:get-zoom', () => currentZoomFactor);
  ipcMain.handle('view:set-zoom', (_e, factor: number) => applyZoomFactor(Number(factor)));

  // Organization Settings & Initial Onboarding
  ipcMain.handle('org:get', () => getDb().getOrgSettings());
  ipcMain.handle('org:update', (_e, s) => getDb().updateOrgSettings(s));
  ipcMain.handle('org:init-new', (_e, settings, options) =>
    getDb().initializeNewOrganization(settings, options)
  );

  // Funds
  ipcMain.handle('funds:list', () => getDb().listFunds());
  ipcMain.handle('funds:create', (_e, input) => getDb().createFund(input));
  ipcMain.handle('funds:update', (_e, id, input) => getDb().updateFund(id, input));
  ipcMain.handle('funds:delete', (_e, id) => getDb().deleteFund(id));

  // Donors
  ipcMain.handle('donors:list', (_e, filters) => getDb().listDonors(filters));
  ipcMain.handle('donors:get', (_e, id) => getDb().getDonor(id));
  ipcMain.handle('donors:create', (_e, input) => getDb().createDonor(input));
  ipcMain.handle('donors:update', (_e, id, input) => getDb().updateDonor(id, input));
  ipcMain.handle('donors:delete', (_e, id) => getDb().deleteDonor(id));

  // Donations & Thank-You Tracking
  ipcMain.handle('donations:list', (_e, filters) => getDb().listDonations(filters));
  ipcMain.handle('donations:get', (_e, id) => getDb().getDonation(id));
  ipcMain.handle('donations:create', (_e, input) => getDb().createDonation(input));
  ipcMain.handle('donations:update', (_e, id, input) => getDb().updateDonation(id, input));
  ipcMain.handle('donations:delete', (_e, id) => getDb().deleteDonation(id));
  ipcMain.handle(
    'donations:mark-thank-you',
    (_e, donationIds, sentDate, method, sentBy) =>
      getDb().markThankYouSent(donationIds, sentDate, method, sentBy)
  );

  // Grantors
  ipcMain.handle('grantors:list', (_e, filters) => getDb().listGrantors(filters));
  ipcMain.handle('grantors:get', (_e, id) => getDb().getGrantor(id));
  ipcMain.handle('grantors:create', (_e, input) => getDb().createGrantor(input));
  ipcMain.handle('grantors:update', (_e, id, input) => getDb().updateGrantor(id, input));
  ipcMain.handle('grantors:delete', (_e, id) => getDb().deleteGrantor(id));

  // Grants & Grant Applications
  ipcMain.handle('grants:list', (_e, filters) => getDb().listGrantApplications(filters));
  ipcMain.handle('grants:get', (_e, id) => getDb().getGrantApplication(id));
  ipcMain.handle('grants:create', (_e, input) => getDb().createGrantApplication(input));
  ipcMain.handle('grants:update', (_e, id, input) =>
    getDb().updateGrantApplication(id, input)
  );
  ipcMain.handle('grants:delete', (_e, id) => getDb().deleteGrantApplication(id));

  // Grant Payments / Disbursements
  ipcMain.handle('grant-payments:list', (_e, grantId) =>
    getDb().listGrantPayments(grantId)
  );
  ipcMain.handle('grant-payments:create', (_e, input) =>
    getDb().createGrantPayment(input)
  );
  ipcMain.handle('grant-payments:delete', (_e, id) =>
    getDb().deleteGrantPayment(id)
  );

  // Community Directory
  ipcMain.handle('community:list', (_e, filters) =>
    getDb().listCommunityContacts(filters)
  );
  ipcMain.handle('community:get', (_e, id) => getDb().getCommunityContact(id));
  ipcMain.handle('community:create', (_e, input) =>
    getDb().createCommunityContact(input)
  );
  ipcMain.handle('community:update', (_e, id, input) =>
    getDb().updateCommunityContact(id, input)
  );
  ipcMain.handle('community:delete', (_e, id) =>
    getDb().deleteCommunityContact(id)
  );
  ipcMain.handle('community:promote-to-donor', (_e, id) =>
    getDb().promoteCommunityContactToDonor(id)
  );

  // Dashboard, Reports & Mailings
  ipcMain.handle('analytics:dashboard', () => getDb().getDashboardSummary());
  ipcMain.handle('reports:bundle', (_e, startDate, endDate, referenceYear) =>
    getDb().getReportsBundle(startDate, endDate, referenceYear)
  );
  ipcMain.handle('reports:tax-statements', (_e, year, donorId) =>
    getDb().getAnnualTaxStatements(year, donorId)
  );
  ipcMain.handle('mailings:recipients', (_e, options) =>
    getDb().getMailingRecipients(options)
  );
}

function createWindow(): void {
  const iconFile = process.platform === 'win32' ? '../../build/icon.ico' : '../../build/icon.png';
  const iconCandidate = path.join(__dirname, iconFile);
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 1024,
    minHeight: 680,
    title: 'DonorBuilder — Non-Profit Donor & Grant Management',
    icon: fs.existsSync(iconCandidate) ? iconCandidate : undefined,
    backgroundColor: '#f8fafc',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  rebuildMenu();

  mainWindow.webContents.on('did-finish-load', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.setZoomFactor(currentZoomFactor);
    }
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl);
  } else {
    const indexHtml = path.join(__dirname, '../../dist/index.html');
    mainWindow.loadFile(indexHtml);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

if (
  process.platform === 'linux' &&
  (process.env.HABITATTRACK_NO_SANDBOX === '1' ||
    process.env.DONORTRACK_NO_SANDBOX === '1')
) {
  app.commandLine.appendSwitch('no-sandbox');
}

if (process.platform === 'win32') {
  app.setAppUserModelId('org.donorbuilder.desktop');
}

app.whenReady().then(() => {
  currentZoomFactor = loadZoomPreference();
  database = initDatabase();
  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  if (database) {
    database.close();
    database = null;
  }
});
