import { test, expect, _electron as electron } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ARTIFACT_SHOTS_DIR =
  process.env.HABITATTRACK_SCREENSHOT_DIR ||
  process.env.DONORTRACK_SCREENSHOT_DIR ||
  path.join(os.tmpdir(), 'donorbuilder-e2e-screenshots');

test('Empty-database import onboarding, Admin-protected zero-out, and full GUI workflow', async () => {
  fs.mkdirSync(ARTIFACT_SHOTS_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'donorbuilder-e2e-'));
  const dbPath = path.join(tmpDir, 'e2e-donorbuilder.sqlite');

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
    expect(adminSubmenuLabels).toEqual(['Administrator Console']);

    // 1b. Sign in at the app Login Screen using default admin credentials
    await page.getByPlaceholder('Enter username...').fill('admin');
    await page.getByPlaceholder('Enter password...').fill('admin');
    await page.getByRole('button', { name: 'Sign In' }).click();

    // 2. Brand-new database opens 100% EMPTY at Welcome & Import Screen!
    await expect(
      page.getByRole('heading', { name: 'Welcome to DonorBuilder' })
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
    const welcomeIcon = page.locator('img[src="./images/donorbuilder-icon.svg"]');
    await expect(welcomeIcon).toBeVisible();
    expect(await welcomeIcon.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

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
    const sidebarIcon = page.locator('aside img[src="./images/donorbuilder-icon.svg"]');
    await expect(sidebarIcon).toBeVisible();
    expect(await sidebarIcon.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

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

    // 4. Open Admin Console (directly accessible when signed in with admin rights)
    await page.getByRole('button', { name: 'Admin Console' }).click();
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
    const csvSection = page.getByTestId('admin-section-csv-import-export');
    const zeroOutAppSection = page.getByTestId('admin-section-zero-out-app');
    await expect(
      csvSection.getByRole('button', { name: 'Zero Out Donor Data...' })
    ).toBeVisible();
    await expect(
      csvSection.getByRole('button', { name: 'Zero Out Community Data...' })
    ).toBeVisible();

    // Verify "Zero Out Application for a New Organization" is placed at the bottom of the Admin Console page
    const isZeroOutAtBottom = await page.evaluate(() => {
      const csvEl = document.querySelector('[data-testid="admin-section-csv-import-export"]');
      const zeroEl = document.querySelector('[data-testid="admin-section-zero-out-app"]');
      if (!csvEl || !zeroEl || !zeroEl.parentElement) return false;
      const csvRect = csvEl.getBoundingClientRect();
      const zeroRect = zeroEl.getBoundingClientRect();
      const siblings = Array.from(zeroEl.parentElement.children).filter(
        (el) => el.getAttribute('role') !== 'dialog'
      );
      return zeroRect.top > csvRect.top && siblings[siblings.length - 1] === zeroEl;
    });
    expect(isZeroOutAtBottom).toBe(true);
    await zeroOutAppSection.scrollIntoViewIfNeeded();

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
      page.getByRole('heading', { name: 'Welcome to DonorBuilder' })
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

    // 7. Verify independent Zero Out Community Data vs. Zero Out Donor Data in Admin Console
    await page.getByRole('button', { name: /Admin Console/i }).click();

    const adminCsvCard = page.getByTestId('admin-section-csv-import-export');
    await expect(adminCsvCard).toContainText('7 donor(s)');
    await expect(adminCsvCard).toContainText('2 community contact(s)');

    // Zero out ONLY Community Data -> Donors remain 7
    await adminCsvCard.getByRole('button', { name: 'Zero Out Community Data...' }).click();
    await page.getByRole('button', { name: 'Zero Out Community Data', exact: true }).click();
    await expect(adminCsvCard).toContainText('0 community contact(s)');
    await expect(adminCsvCard).toContainText('7 donor(s)');

    // Zero out ONLY Donor Data -> Donors & Donations become 0 while app stays in Admin Console
    await adminCsvCard.getByRole('button', { name: 'Zero Out Donor Data...' }).click();
    await page.getByRole('button', { name: 'Zero Out Donor Data', exact: true }).click();
    await expect(adminCsvCard).toContainText('0 donor(s), 0 donation(s)');
    await expect(page.getByRole('heading', { name: 'Administrator Console' })).toBeVisible();

    // 8. Test Interactive CSV Field Mapping View with custom column headers
    const customDonorCsvPath = path.join(tmpDir, 'custom-headers-donors.csv');
    fs.writeFileSync(
      customDonorCsvPath,
      [
        'SUPPORTER_ENTITY,REP_FULLNAME,STREET_LOC,TOWN_NAME,ST_ABBR,POST_ZIP,INTERNAL_UNMAPPED',
        'Lakeside Builders LLC,Dana Sterling,88 Harbor Way,Austin,TX,78701,DO_NOT_IMPORT_ME',
      ].join('\n'),
      'utf8'
    );

    await app.evaluate(({ dialog }, csvFilePath) => {
      dialog.showOpenDialog = (async () => ({
        canceled: false,
        filePaths: [csvFilePath],
      })) as typeof dialog.showOpenDialog;
    }, customDonorCsvPath);

    await adminCsvCard.getByRole('button', { name: 'Import Donors CSV...' }).click();

    // Verify CSV Field Mapping & Import View opened
    const mapperView = page.getByTestId('csv-import-mapper-view');
    await expect(mapperView).toBeVisible();
    await expect(
      page.getByRole('heading', { name: /CSV Field Mapping & Import/i })
    ).toBeVisible();
    await expect(mapperView).toContainText('custom-headers-donors.csv');

    // Map each custom column to the target Donors database field (leave INTERNAL_UNMAPPED skipped)
    await mapperView
      .getByLabel('Map CSV column SUPPORTER_ENTITY')
      .selectOption('organization_name');
    await mapperView
      .getByLabel('Map CSV column REP_FULLNAME')
      .selectOption('contact');
    await mapperView
      .getByLabel('Map CSV column STREET_LOC')
      .selectOption('address_line1');
    await mapperView
      .getByLabel('Map CSV column TOWN_NAME')
      .selectOption('city');
    await mapperView
      .getByLabel('Map CSV column ST_ABBR')
      .selectOption('state');
    await mapperView
      .getByLabel('Map CSV column POST_ZIP')
      .selectOption('postal_code');
    await mapperView
      .getByLabel('Map CSV column INTERNAL_UNMAPPED')
      .selectOption('');

    // Verify live mapped preview shows mapped database values
    const previewTable = mapperView.getByTestId('csv-mapped-preview-table');
    await expect(previewTable).toContainText('Lakeside Builders LLC');
    await expect(previewTable).toContainText('Dana Sterling');
    await expect(previewTable).not.toContainText('DO_NOT_IMPORT_ME');

    // Execute import and verify navigation to Donors Directory with mapped donor record
    await mapperView.getByTestId('confirm-mapped-csv-import').click();
    await expect(
      page.getByRole('heading', { name: 'Donor Directory' })
    ).toBeVisible();
    await expect(
      page.getByText('Lakeside Builders LLC (Dana Sterling)')
    ).toBeVisible();
    await expect(page.getByText('Austin, TX')).toBeVisible();
  } finally {
    await app.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('View menu zoom controls adjust zoomFactor, sync menu checkmarks, and persist across restarts', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'donorbuilder-zoom-'));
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
    await page1.getByPlaceholder('Enter username...').fill('admin');
    await page1.getByPlaceholder('Enter password...').fill('admin');
    await page1.getByRole('button', { name: 'Sign In' }).click();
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
    await page2.getByPlaceholder('Enter username...').fill('admin');
    await page2.getByPlaceholder('Enter password...').fill('admin');
    await page2.getByRole('button', { name: 'Sign In' }).click();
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

test('Thank-you letter logo placeholder renders donorbuilder-icon.svg and saves adjustable position', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'donorbuilder-e2e-logo-'));
  const dbPath = path.join(tmpDir, 'e2e-logo.sqlite');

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

    await page.getByPlaceholder('Enter username...').fill('admin');
    await page.getByPlaceholder('Enter password...').fill('admin');
    await page.getByRole('button', { name: 'Sign In' }).click();

    // Load sample organization from Welcome screen so pending thank-you letters exist
    await page.getByRole('button', { name: /Load Sample Demo Organization/i }).click();
    await page.getByRole('button', { name: /Thank-You Letters/i }).click();

    const logoImg = page.locator('img[src="./images/donorbuilder-icon.svg"]').first();
    await expect(logoImg).toBeVisible();
    expect(await logoImg.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

    const logoContainer = page.getByTestId('thank-you-logo-container').first();
    await expect(logoContainer).toHaveClass(/justify-start/);

    await page.getByRole('button', { name: 'Center', exact: true }).click();
    await expect(logoContainer).toHaveClass(/justify-center/);

    await page.getByRole('button', { name: 'Right', exact: true }).click();
    await expect(logoContainer).toHaveClass(/justify-end/);

    await page.getByLabel(/Insert Script Signature Line Above Signer Line/i).check();
    const sigEl = page.getByTestId('thank-you-script-signature').first();
    await expect(sigEl).toBeVisible();
    await page.getByRole('combobox').nth(1).selectOption('Dancing Script');
    await expect(sigEl).toHaveCSS('font-family', /Dancing Script/);
    await page.getByRole('button', { name: 'Dark Blue' }).click();
    await expect(sigEl).toHaveCSS('color', 'rgb(30, 58, 138)');

    await page.getByRole('button', { name: /Save Logo Layout/i }).click();
    await expect(page.getByText(/Thank-you letter logo settings saved/i)).toBeVisible();

    const savedOrg = await page.evaluate(() => window.donorApi.getOrgSettings());
    expect(savedOrg.thank_you_logo_position).toBe('top-right');
    expect(savedOrg.thank_you_logo_url).toBe('./images/donorbuilder-icon.svg');
    expect(savedOrg.thank_you_signature_enabled).toBe(true);
    expect(savedOrg.thank_you_signature_font).toBe('Dancing Script');
    expect(savedOrg.thank_you_signature_color).toBe('#1e3a8a');
  } finally {
    await app.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Records In-Kind donation without dollar value and renders item description on receipt', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'donorbuilder-e2e-inkind-'));
  const dbPath = path.join(tmpDir, 'e2e-inkind.sqlite');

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

    await page.getByPlaceholder('Enter username...').fill('admin');
    await page.getByPlaceholder('Enter password...').fill('admin');
    await page.getByRole('button', { name: 'Sign In' }).click();

    await page.getByRole('button', { name: /Load Sample Demo Organization/i }).click();
    await page.getByRole('button', { name: /Donations Ledger/i }).click();
    await page.getByRole('button', { name: /Record Donation/i }).click();

    await page.locator('form select').nth(2).selectOption('In-Kind');
    await expect(page.getByPlaceholder(/12 boxes of framing lumber/i)).toBeVisible();
    await page.getByPlaceholder(/12 boxes of framing lumber/i).fill('24 boxes of ceramic tile');
    await page.getByRole('button', { name: /Save Donation/i }).click();

    await expect(page.getByText('24 boxes of ceramic tile')).toBeVisible();
    await expect(page.getByText('In-Kind (Non-Cash)').first()).toBeVisible();

    await page.getByTitle('Generate / Print Thank-You Letter & Tax Receipt').first().click();
    await expect(page.getByText(/does not assign a dollar value to in-kind donations/i)).toBeVisible();
    await expect(page.getByText('Donor Valued (Non-Cash)')).toBeVisible();
  } finally {
    await app.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Assigns a specific Fund as default for entering donations', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'donorbuilder-e2e-fund-'));
  const dbPath = path.join(tmpDir, 'e2e-fund.sqlite');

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

    await page.getByPlaceholder('Enter username...').fill('admin');
    await page.getByPlaceholder('Enter password...').fill('admin');
    await page.getByRole('button', { name: 'Sign In' }).click();

    await page.getByRole('button', { name: /Load Sample Demo Organization/i }).click();
    await page.getByRole('button', { name: /Funds & Campaigns/i }).click();

    await page.getByRole('button', { name: /Set Default/i }).nth(1).click();
    await expect(page.getByText(/Default donation fund updated/i)).toBeVisible();

    const savedOrg = await page.evaluate(() => window.donorApi.getOrgSettings());
    expect(savedOrg.default_donation_fund_id).toBeTruthy();

    await page.getByRole('button', { name: /Donations Ledger/i }).click();
    await page.getByRole('button', { name: /Record Donation/i }).click();
    const fundSelect = page.locator('form select').nth(1);
    await expect(fundSelect).toHaveValue(String(savedOrg.default_donation_fund_id));
  } finally {
    await app.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
