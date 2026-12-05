import { test, expect, _electron as electron } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ARTIFACT_SHOTS_DIR =
  process.env.HABITATTRACK_SCREENSHOT_DIR ||
  process.env.DONORTRACK_SCREENSHOT_DIR ||
  path.join(os.tmpdir(), 'habitat-track-e2e-screenshots');

test('Empty-database import onboarding, Admin-protected zero-out, and full GUI workflow', async () => {
  fs.mkdirSync(ARTIFACT_SHOTS_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'habitat-track-e2e-'));
  const dbPath = path.join(tmpDir, 'e2e-habitat-track.sqlite');

  const cleanEnv = { ...process.env };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;

  const app = await electron.launch({
    args: ['--no-sandbox', `--user-data-dir=${path.join(tmpDir, 'userdata')}`, '.'],
    cwd: path.resolve(__dirname, '../..'),
    env: {
      ...cleanEnv,
      HABITATTRACK_DB_PATH: dbPath,
      HABITATTRACK_NO_SANDBOX: '1',
    },
  });

  try {
    const page = await app.firstWindow();
    await page.setViewportSize({ width: 1380, height: 880 });

    // 1. Verify native Electron Application Menu includes Administration & File menus
    const menuLabels = await app.evaluate(({ Menu }) => {
      const m = Menu.getApplicationMenu();
      return m ? m.items.map((i) => i.label) : [];
    });
    expect(menuLabels.some((l) => l.includes('File'))).toBe(true);
    expect(menuLabels.some((l) => l.includes('View'))).toBe(true);
    expect(menuLabels.some((l) => l.includes('Administration'))).toBe(true);

    // Verify Donor CSV import/export items were removed from File menu
    const fileSubmenuLabels = await app.evaluate(({ Menu }) => {
      const m = Menu.getApplicationMenu();
      const fileItem = m?.items.find((i) => i.label.includes('File'));
      const collect = (items: Electron.MenuItem[] = []): string[] =>
        items.flatMap((it) => [it.label, ...(it.submenu ? collect(it.submenu.items) : [])]);
      return collect(fileItem?.submenu?.items);
    });
    expect(fileSubmenuLabels).not.toContain('Import Donors CSV...');
    expect(fileSubmenuLabels).not.toContain('Export Donors CSV...');
    expect(fileSubmenuLabels).not.toContain('Import Data Wizard (CSV / JSON / SQLite)...');
    expect(fileSubmenuLabels).not.toContain('Direct CSV / JSON Imports');
    expect(fileSubmenuLabels).not.toContain('Export Data');

    const adminSubmenuLabels = await app.evaluate(({ Menu }) => {
      const m = Menu.getApplicationMenu();
      const adminItem = m?.items.find((i) => i.label.includes('Administration'));
      return adminItem?.submenu?.items.map((it) => it.label) ?? [];
    });
    expect(adminSubmenuLabels).toContain('Import Data Wizard (CSV / JSON / SQLite)...');
    expect(adminSubmenuLabels).toContain('Direct CSV / JSON Imports');
    expect(adminSubmenuLabels).toContain('Export Data');

    // 2. Brand-new database opens 100% EMPTY at Welcome & Import Screen!
    await expect(
      page.getByRole('heading', { name: 'Welcome to Habitat-Track' })
    ).toBeVisible();
    await expect(
      page.getByText(/Empty Database Ready • 0 Donors • 0 Donations • 0 Grants/i)
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Import Data into Empty Database' })
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Select Donors CSV...' })
    ).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_SHOTS_DIR, '07-empty-db-welcome-import.png'),
    });

    // 3. Initialize a new empty organization (default Admin password is 'admin')
    await page
      .getByPlaceholder('e.g., River Valley Community Pantry')
      .fill('River Valley Community Pantry');
    await page.getByRole('button', { name: 'Open Empty Workspace' }).click();

    // Workspace opens completely empty ($0.00, 0 donors) with prominent Import Data banner
    await expect(
      page.getByRole('heading', { name: 'River Valley Community Pantry' })
    ).toBeVisible();
    await expect(
      page.getByText(/Empty Database Ready — Import Your Existing Records/i)
    ).toBeVisible();

    // Import MasterDonorList.csv (or fallback test CSV) into the empty organization
    const masterCsv = path.resolve(__dirname, '../../MasterDonorList.csv');
    const sampleCsvPath = fs.existsSync(masterCsv)
      ? masterCsv
      : path.join(tmpDir, 'import-donors.csv');
    if (!fs.existsSync(masterCsv)) {
      fs.writeFileSync(
        sampleCsvPath,
        'COMPANY NAME,CONTACT,ADDRESS,CITY,STATE,ZIP\nThe Church at Horseshoe Bay,Bill Carrothers,PO Box 8295,Horseshoe Bay,TX,78657\n',
        'utf8'
      );
    }

    const importRes = await page.evaluate(async (src) => {
      return await window.donorApi.importDonorsCsvDialog(src);
    }, sampleCsvPath);
    expect(importRes.donorsImported).toBeGreaterThan(0);

    // Navigate to Donors Directory and verify imported MasterDonorList records
    await page.getByRole('button', { name: /Donors Directory/i }).click();
    await expect(
      page.getByText(/The Church at Horseshoe Bay \(Bill Carrothers\)/i)
    ).toBeVisible();
    await page.screenshot({
      path: path.join(ARTIFACT_SHOTS_DIR, '09-master-donor-list-imported.png'),
    });

    // Open Edit Donor on first row and test horizontal donor paging scrollbar (- / scroll area / +)
    await page.getByTitle('Edit Donor').first().click();
    const pager = page.getByTestId('donor-edit-pager');
    await expect(pager).toBeVisible();
    await expect(pager).toContainText(/Donor 1 of \d+/i);
    await expect(page.getByRole('button', { name: 'Previous donor' })).toBeDisabled();

    // Page forward with (+) button
    await page.getByRole('button', { name: 'Next donor' }).click();
    await expect(pager).toContainText(/Donor 2 of \d+/i);
    await expect(page.getByRole('button', { name: 'Previous donor' })).toBeEnabled();

    // Page via scroll area range input
    await page.getByRole('slider', { name: 'Scroll through donors' }).fill('4');
    await expect(pager).toContainText(/Donor 5 of \d+/i);

    // Page backward with (-) button
    await page.getByRole('button', { name: 'Previous donor' }).click();
    await expect(pager).toContainText(/Donor 4 of \d+/i);

    await page.screenshot({
      path: path.join(ARTIFACT_SHOTS_DIR, '10-donor-edit-pager.png'),
    });
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(pager).toBeHidden();

    // 4. Open strictly protected Admin Console -> verify locked gate & wrong password rejection
    await page.getByRole('button', { name: 'Admin Console' }).click();
    await expect(
      page.getByRole('heading', { name: 'Administrator Console Locked' })
    ).toBeVisible();

    await page.getByPlaceholder('Enter Admin Password...').fill('wrong-pin');
    await page.getByRole('button', { name: 'Unlock Administrator Console' }).click();
    await expect(page.getByText(/Invalid Administrator password/i)).toBeVisible();

    // Unlock with initial default Admin password ('admin')
    await page.getByPlaceholder('Enter Admin Password...').fill('admin');
    await page.getByRole('button', { name: 'Unlock Administrator Console' }).click();
    await expect(
      page.getByRole('heading', { name: 'Zero Out Application for a New Organization' })
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Import Donors CSV...' })
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Export Donors CSV...' })
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Import Community CSV...' })
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Export Community CSV...' })
    ).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_SHOTS_DIR, '08-admin-console-zero-out.png'),
    });

    // 5. Execute Zero-Out for New Organization -> verifies immediate return to Empty DB Welcome & Import Screen!
    await page.getByPlaceholder('ZERO OUT').fill('ZERO OUT');
    await page.getByPlaceholder('Confirm Admin Password').fill('admin');
    await page
      .getByRole('button', { name: 'Zero Out App for New Organization' })
      .click();

    await expect(
      page.getByRole('heading', { name: 'Welcome to Habitat-Track' })
    ).toBeVisible();
    await expect(
      page.getByText(/Empty Database Ready • 0 Donors • 0 Donations • 0 Grants/i)
    ).toBeVisible();

    // 6. Explicitly load Sample Organization from footer to verify full reporting & mailing labels
    await page.getByRole('button', { name: 'Load Sample Demo Organization' }).click();
    await expect(
      page.getByRole('heading', { name: 'Hope Harbor Community Foundation' })
    ).toBeVisible();

    await page.getByRole('button', { name: /Donors Directory/i }).click();
    await expect(
      page.getByRole('heading', { name: 'Donor Directory' })
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /File & Tools/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Import CSV' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Export CSV' })).toHaveCount(0);

    // Verify Community Directory view, adding a Chamber Member, and newsletter email count
    await page.getByRole('button', { name: /Community Directory/i }).click();
    await expect(
      page.getByRole('heading', { name: 'Community Directory' })
    ).toBeVisible();
    await page.getByRole('button', { name: 'Add Contact' }).click();
    await page.getByPlaceholder(/Springfield Chamber of Commerce/i).fill('Metro Chamber of Commerce');
    await page.getByPlaceholder('contact@organization.org').fill('info@metrochamber.org');
    await page.locator('form').getByRole('button', { name: 'Add Contact' }).click();
    await expect(page.getByText('Metro Chamber of Commerce')).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Copy Newsletter Emails \(1\)/i })
    ).toBeVisible();

    // Add a second contact and verify record paging scrollbar in Edit modal
    await page.getByRole('button', { name: 'Add Contact' }).click();
    await page.getByPlaceholder(/Springfield Chamber of Commerce/i).fill('Westside Civic Club');
    await page.getByPlaceholder('contact@organization.org').fill('civic@westside.org');
    await page.locator('form').getByRole('button', { name: 'Add Contact' }).click();
    await expect(page.getByText('Westside Civic Club')).toBeVisible();

    await page.getByRole('button', { name: 'Edit Metro Chamber of Commerce' }).click();
    const communityPager = page.getByTestId('community-edit-pager');
    await expect(communityPager).toBeVisible();
    await expect(communityPager).toContainText('Contact 1 of 2: Metro Chamber of Commerce');
    await communityPager.getByRole('button', { name: 'Next contact' }).click();
    await expect(communityPager).toContainText('Contact 2 of 2: Westside Civic Club');
    await page.getByRole('button', { name: 'Close', exact: true }).click();

    await page.getByRole('button', { name: /Mailing Labels & Env\./i }).click();
    await expect(
      page.getByRole('heading', { name: /Mailing Labels & Envelopes Studio/i })
    ).toBeVisible();

    // Verify Select All / De-select All buttons in Selected Recipients
    await expect(page.getByText(/Selected Recipients \(\d+ of \d+\)/i)).toBeVisible();
    await page.getByRole('button', { name: 'De-select All' }).click();
    await expect(page.getByText(/Selected Recipients \(0 of \d+\)/i)).toBeVisible();
    await page.getByRole('button', { name: 'Select All', exact: true }).click();
    await expect(page.getByText(/Selected Recipients \([1-9]\d* of \d+\)/i)).toBeVisible();

    // Verify dynamic Label Font Size (pt) control adjusts rendered Avery label font-size
    const firstLabelText = page.getByTestId('avery-label-text').first();
    await expect(firstLabelText).toHaveAttribute('style', /font-size:\s*9\.5pt/i);
    await page.getByRole('button', { name: 'Increase label font size' }).click();
    await page.getByRole('button', { name: 'Increase label font size' }).click();
    await expect(firstLabelText).toHaveAttribute('style', /font-size:\s*10\.5pt/i);
    await page.getByLabel('Label Font Size (pt)').fill('11');
    await expect(firstLabelText).toHaveAttribute('style', /font-size:\s*11pt/i);

    // Verify Bold First Line toggle switches line 1 between bold (700) and normal (400)
    const firstLabelLine1 = page.getByTestId('avery-label-line1').first();
    await expect(firstLabelLine1).toHaveAttribute('style', /font-weight:\s*700/i);
    await page.getByLabel('Bold First Line').uncheck();
    await expect(firstLabelLine1).toHaveAttribute('style', /font-weight:\s*400/i);
    await page.getByLabel('Bold First Line').check();
    await expect(firstLabelLine1).toHaveAttribute('style', /font-weight:\s*700/i);

    // Switch to Avery 5162 / 8162 and verify Vertical Positioning / Up-Down Offset controls
    await page.locator('select').first().selectOption('avery-5162');
    await page.getByRole('button', { name: 'Move labels up' }).click();
    await page.getByRole('button', { name: 'Move labels up' }).click();
    const posWrapper = page.getByTestId('avery-label-pos-wrapper').first();
    await expect(posWrapper).toHaveAttribute(
      'style',
      /translate\(0in,\s*-0\.04in\)/i
    );
    await page.getByLabel('Vertical Alignment in Label').selectOption('top');

    await page.screenshot({
      path: path.join(ARTIFACT_SHOTS_DIR, '06-mailing-labels.png'),
    });

    const pdfPath = path.join(tmpDir, 'labels-output.pdf');
    const pdfRes = await page.evaluate(async (dest) => {
      return await window.donorApi.exportCurrentViewPdf(
        'Mailing-Labels.pdf',
        { landscape: false, pageSize: 'Letter' },
        dest
      );
    }, pdfPath);
    expect(pdfRes.canceled).toBe(false);
    expect(fs.existsSync(pdfPath)).toBe(true);
  } finally {
    await app.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('View menu zoom controls adjust zoomFactor, sync menu checkmarks, and persist across restarts', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'habitat-track-zoom-'));
  const userDataDir = path.join(tmpDir, 'userdata');
  const dbPath = path.join(tmpDir, 'e2e-zoom.sqlite');

  const cleanEnv = { ...process.env };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;

  const launchOpts = {
    args: ['--no-sandbox', `--user-data-dir=${userDataDir}`, '.'],
    cwd: path.resolve(__dirname, '../..'),
    env: {
      ...cleanEnv,
      HABITATTRACK_DB_PATH: dbPath,
      HABITATTRACK_AUTO_SEED: '1',
      HABITATTRACK_NO_SANDBOX: '1',
    },
  };

  const app1 = await electron.launch(launchOpts);
  try {
    const page1 = await app1.firstWindow();
    await expect(page1.getByRole('button', { name: /Current zoom 100%/i })).toBeVisible();

    // Verify View menu has Zoom 150% preset and click it via Electron Menu API
    const zoomAfterMenu = await app1.evaluate(({ Menu, BrowserWindow }) => {
      const menu = Menu.getApplicationMenu();
      const viewItem = menu?.items.find((i) => i.label.includes('View'));
      const preset150 = viewItem?.submenu?.items.find((i) => i.label === 'Zoom 150%');
      if (!preset150) throw new Error('Zoom 150% menu item not found');
      preset150.click(undefined as never, BrowserWindow.getAllWindows()[0], undefined as never);
      return BrowserWindow.getAllWindows()[0].webContents.getZoomFactor();
    });
    expect(zoomAfterMenu).toBeCloseTo(1.5, 2);
    await expect(page1.getByRole('button', { name: /Current zoom 150%/i })).toBeVisible();

    // Verify radio checkmark updated on rebuilt menu
    const is150Checked = await app1.evaluate(({ Menu }) => {
      const menu = Menu.getApplicationMenu();
      const viewItem = menu?.items.find((i) => i.label.includes('View'));
      const preset150 = viewItem?.submenu?.items.find((i) => i.label === 'Zoom 150%');
      return Boolean(preset150?.checked);
    });
    expect(is150Checked).toBe(true);
  } finally {
    await app1.close();
  }

  // Relaunch with the same userDataDir and verify 150% zoom persisted
  const app2 = await electron.launch(launchOpts);
  try {
    const page2 = await app2.firstWindow();
    await expect(page2.getByRole('button', { name: /Current zoom 150%/i })).toBeVisible();
    const persistedZoom = await app2.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].webContents.getZoomFactor()
    );
    expect(persistedZoom).toBeCloseTo(1.5, 2);
  } finally {
    await app2.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
