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
    expect(menuLabels.some((l) => l.includes('Administration'))).toBe(true);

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

    await page.getByRole('button', { name: /Mailing Labels & Env\./i }).click();
    await expect(
      page.getByRole('heading', { name: /Mailing Labels & Envelopes Studio/i })
    ).toBeVisible();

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
