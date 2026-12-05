import { app, BrowserWindow, Menu, MenuItemConstructorOptions, shell } from 'electron';
import type { MenuCommand } from '../shared/types';

export const ZOOM_PRESETS = [
  { label: '90%', factor: 0.9 },
  { label: '100% (Default)', factor: 1.0 },
  { label: '115%', factor: 1.15 },
  { label: '125%', factor: 1.25 },
  { label: '150%', factor: 1.5 },
  { label: '175%', factor: 1.75 },
  { label: '200%', factor: 2.0 },
] as const;

export interface MenuZoomControls {
  getZoomFactor: () => number;
  setZoomFactor: (factor: number) => void;
  stepZoom: (delta: number) => void;
}

export function buildApplicationMenu(
  getMainWindow: () => BrowserWindow | null,
  zoomControls?: MenuZoomControls
): Menu {
  const send = (cmd: MenuCommand) => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send('menu:command', cmd);
    }
  };

  const template: MenuItemConstructorOptions[] = [
    {
      label: '&File',
      submenu: [
        {
          label: 'New Donor...',
          accelerator: 'CmdOrCtrl+N',
          click: () => send({ type: 'modal', modal: 'new-donor' }),
        },
        {
          label: 'Record New Donation...',
          accelerator: 'CmdOrCtrl+D',
          click: () => send({ type: 'modal', modal: 'new-donation' }),
        },
        {
          label: 'New Grant Application...',
          accelerator: 'CmdOrCtrl+G',
          click: () => send({ type: 'modal', modal: 'new-grant' }),
        },
        {
          label: 'New Community Contact...',
          click: () => send({ type: 'modal', modal: 'new-community-contact' }),
        },
        { type: 'separator' },
        {
          label: 'Save Current View / Sheet as PDF...',
          accelerator: 'CmdOrCtrl+Shift+P',
          click: () => send({ type: 'action', action: 'export-pdf' }),
        },
        {
          label: 'Print...',
          accelerator: 'CmdOrCtrl+P',
          click: () => send({ type: 'action', action: 'print' }),
        },
        { type: 'separator' },
        {
          label: 'Organization & Receipt Settings',
          accelerator: 'CmdOrCtrl+,',
          click: () => send({ type: 'navigate', view: 'settings' }),
        },
        { type: 'separator' },
        { role: 'quit', label: 'Exit Habitat-Track' },
      ],
    },
    {
      label: '&Donors & Gifts',
      submenu: [
        {
          label: 'Executive Dashboard',
          accelerator: 'CmdOrCtrl+1',
          click: () => send({ type: 'navigate', view: 'dashboard' }),
        },
        {
          label: 'Donor Directory',
          accelerator: 'CmdOrCtrl+2',
          click: () => send({ type: 'navigate', view: 'donors' }),
        },
        {
          label: 'Donations Ledger',
          accelerator: 'CmdOrCtrl+3',
          click: () => send({ type: 'navigate', view: 'donations' }),
        },
        {
          label: 'Thank-You Letters & Receipts Queue',
          accelerator: 'CmdOrCtrl+4',
          click: () => send({ type: 'navigate', view: 'thank-yous' }),
        },
        {
          label: 'Funds & Campaigns',
          click: () => send({ type: 'navigate', view: 'funds' }),
        },
        { type: 'separator' },
        {
          label: 'Add Donor...',
          click: () => send({ type: 'modal', modal: 'new-donor' }),
        },
        {
          label: 'Record Donation...',
          click: () => send({ type: 'modal', modal: 'new-donation' }),
        },
        {
          label: 'Create Fund / Campaign...',
          click: () => send({ type: 'modal', modal: 'new-fund' }),
        },
      ],
    },
    {
      label: '&Grants',
      submenu: [
        {
          label: 'Grantors Directory',
          accelerator: 'CmdOrCtrl+5',
          click: () => send({ type: 'navigate', view: 'grantors' }),
        },
        {
          label: 'Grant Applications & Grants Received',
          accelerator: 'CmdOrCtrl+6',
          click: () => send({ type: 'navigate', view: 'grants' }),
        },
        { type: 'separator' },
        {
          label: 'Add Grantor Organization...',
          click: () => send({ type: 'modal', modal: 'new-grantor' }),
        },
        {
          label: 'Track New Grant Application...',
          click: () => send({ type: 'modal', modal: 'new-grant' }),
        },
      ],
    },
    {
      label: '&Reports & Mailings',
      submenu: [
        {
          label: 'Financial, Donor & Grant Reports',
          accelerator: 'CmdOrCtrl+7',
          click: () => send({ type: 'navigate', view: 'reports' }),
        },
        {
          label: 'Mailing Labels & Envelopes (Avery / #10)',
          accelerator: 'CmdOrCtrl+8',
          click: () => send({ type: 'navigate', view: 'labels' }),
        },
      ],
    },
    {
      label: '&View',
      submenu: [
        {
          label: 'Zoom In',
          accelerator: 'CmdOrCtrl+=',
          click: () => zoomControls?.stepZoom(0.1),
        },
        {
          label: 'Zoom Out',
          accelerator: 'CmdOrCtrl+-',
          click: () => zoomControls?.stepZoom(-0.1),
        },
        {
          label: 'Reset Zoom (100%)',
          accelerator: 'CmdOrCtrl+0',
          click: () => zoomControls?.setZoomFactor(1.0),
        },
        { type: 'separator' },
        ...ZOOM_PRESETS.map((preset): MenuItemConstructorOptions => {
          const current = zoomControls ? zoomControls.getZoomFactor() : 1.0;
          return {
            label: `Zoom ${preset.label}`,
            type: 'radio',
            checked: Math.abs(current - preset.factor) < 0.005,
            click: () => zoomControls?.setZoomFactor(preset.factor),
          };
        }),
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: '&Tools',
      submenu: [
        {
          label: 'Backup Database (.sqlite)...',
          accelerator: 'CmdOrCtrl+B',
          click: () => send({ type: 'action', action: 'backup-db' }),
        },
        {
          label: 'Import Data Wizard...',
          click: () => send({ type: 'modal', modal: 'import-center' }),
        },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'toggleDevTools' },
      ],
    },
    {
      label: '&Administration',
      submenu: [
        {
          label: 'Administrator Console (Protected)...',
          accelerator: 'CmdOrCtrl+Shift+A',
          click: () => send({ type: 'navigate', view: 'admin' }),
        },
        { type: 'separator' },
        {
          label: 'Import Data Wizard (CSV / JSON / SQLite)...',
          accelerator: 'CmdOrCtrl+I',
          click: () => send({ type: 'modal', modal: 'import-center' }),
        },
        {
          label: 'CSV Field Mapper & Import...',
          click: () => send({ type: 'navigate', view: 'csv-mapper' }),
        },
        {
          label: 'Direct CSV / JSON Imports',
          submenu: [
            {
              label: 'Import Donations CSV...',
              click: () => send({ type: 'action', action: 'import-donations-csv' }),
            },
            {
              label: 'Import Grantors & Grants CSV...',
              click: () => send({ type: 'action', action: 'import-grants-csv' }),
            },
            { type: 'separator' },
            {
              label: 'Import Organization JSON Archive...',
              click: () => send({ type: 'action', action: 'import-json-archive' }),
            },
          ],
        },
        {
          label: 'Export Data',
          submenu: [
            {
              label: 'Export Donations CSV...',
              click: () => send({ type: 'action', action: 'export-donations-csv' }),
            },
            {
              label: 'Export Grants & Applications CSV...',
              click: () => send({ type: 'action', action: 'export-grants-csv' }),
            },
            { type: 'separator' },
            {
              label: 'Export Full Organization JSON Archive...',
              click: () => send({ type: 'action', action: 'export-json-archive' }),
            },
          ],
        },
        { type: 'separator' },
        {
          label: 'Zero Out App for New Organization (Admin Only)...',
          click: () => send({ type: 'modal', modal: 'admin-zero-out' }),
        },
      ],
    },
    {
      label: '&Help',
      submenu: [
        {
          label: 'About Habitat-Track & User Guide',
          click: () => send({ type: 'modal', modal: 'about' }),
        },
        {
          label: 'Open Local Data Folder',
          click: () => {
            shell.openPath(app.getPath('userData'));
          },
        },
      ],
    },
  ];

  return Menu.buildFromTemplate(template);
}
