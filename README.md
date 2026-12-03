# Habitat-Track — Non-Profit Donor, Donation & Grant Management System

**Habitat-Track** is a self-contained, cross-platform desktop application for non-profit organizations to manage **donors**, **donations**, **thank-you letters & IRS 501(c)(3) tax receipts**, **grantors**, **grant applications & grants received**, **financial/retention reports**, and **Avery mailing labels & #10 envelopes**.

Built on **Electron + React + TypeScript + Node built-in SQLite (`node:sqlite`)**, Habitat-Track bundles its own embedded Chromium GUI and database engine — zero dependency on the user's default web browser, external database servers, or internet connectivity, and installable natively on both **Linux** and **Windows**.

---

## Key Capabilities

1. **Donor Personal & Stewardship Profiles**
   - Track Individual, Household/Couple, Corporate/Business, Foundation, Organization, and Civic/Religious supporters.
   - Store formal envelope names, informal letter salutations, street addresses, email/phone numbers, postal/email opt-in flags, employer matching gift eligibility, donor tiers, tags, and relationship notes.
   - View complete chronological donation & thank-you history per donor, plus **CSV Import & Export**.

2. **Donations & Thank-You Letter / Tax Receipt Tracking**
   - Log gifts by payment method (Check, Card, ACH, Cash, Online, Donor-Advised Fund, Stock/Securities, In-Kind), campaign, tribute/memorial honoree, and designated fund.
   - Automatic receipt numbering (`RCP-YYYY-NNNN`) and IRS *quid pro quo* fair-market-value benefit calculation (`tax_deductible_amount`).
   - Dedicated **Thank-You Letters & Receipts Queue** tracking `Pending`, `Sent`, and `Not Required` statuses, sent date, delivery method, and signer — with one-click single or batch printable personalized letters and PDF export.

3. **Grantors, Grant Applications & Grants Received**
   - Maintain a directory of Foundations, Community Trusts, Corporate Giving programs, and Government Agencies with officer contacts, grant ranges, focus areas, and guidelines.
   - Manage proposals across the full grant lifecycle (`Researching`, `LOI Submitted`, `Drafting`, `Submitted`, `Under Review`, `Awarded`, `Active`, `Reporting Due`, `Completed`, `Declined`, `Withdrawn`).
   - Track **Grant Payments / Disbursements Received** (`grant_payments`) against awarded grants with automatic calculation of received funds vs. remaining receivable balances and upcoming compliance report due dates.

4. **Reports, Retention Analytics & Mailing Labels**
   - **Financial & Fund Summary Report**: Inflow breakdown by Restricted/Unrestricted Fund, Payment Method, and itemized period ledger.
   - **Top Donors Report** & **LYBUNT / SYBUNT Donor Retention Reports** (*Last Year / Some Year But Unfortunately Not This Year*).
   - **Annual Year-End Donor Tax Statements**: Itemized per-donor calendar-year tax receipts with organization EIN and 501(c)(3) compliance statement.
   - **Mailing Labels & Envelopes Studio**: Inch-accurate zero-margin templates for **Avery 5160 / 8160** (30/sheet), **Avery 5161** (20/sheet), **Avery 5162** (14/sheet), **Avery 5163** (10/sheet with optional return address), and **#10 Business Envelopes**, featuring adjustable **Label Font Size (`6 pt – 18 pt`)**, **Vertical Alignment (`Top / Middle / Bottom`)**, fine **Up/Down & Left/Right Offset Calibration** (saved per label template), selectable **Bold First Line** toggle, optional line wrapping, partial-sheet label skipping, Print, PDF export, and CSV mailing list export.

5. **Empty-Database Import Onboarding & Strictly Admin-Protected Zero-Out**
   - Opening Habitat-Track on a fresh database (or after an Admin reset) launches directly into the **Empty-Database Welcome & Import Screen** — allowing immediate import of **Donors CSV** (supports flexible headers including `COMPANY NAME, CONTACT, ADDRESS, CITY, STATE, ZIP`, `first_name, last_name`, couples/households, trusts, and businesses), **Donations CSV**, **Grantors & Grants CSV**, **Full JSON Archives (`.json`)**, or **SQLite Backups (`.sqlite`)**, or initializing a clean empty workspace.
   - Destructive database actions — including **Zero Out Application for a New Organization** and overwriting an active database — are isolated inside **Administration → Admin Console (`Ctrl+Shift+A`)** and protected by an **Administrator Password** (initial default: `admin`, changeable anytime inside Admin Console) plus typed `ZERO OUT` confirmation.

---

## Running in Development / From Source

```bash
# Install dependencies (automatically downloads the self-contained Electron runtime)
npm install

# Build and launch the desktop GUI application
npm start

# Or launch with Vite hot-reload during development
npm run dev
```

## Running Automated Tests

```bash
# Run Vitest SQLite database, reporting, retention, CSV & backup unit tests
npm test

# Run Playwright end-to-end Electron GUI test
npm run test:e2e
```

---

## Installing & Building Packages (Linux & Windows)

Pre-built installers are output to the `release/` folder:

```bash
# Build both Linux (.deb, .AppImage) and Windows (NSIS Setup .exe, Portable .exe, .zip) packages
npm run dist:all

# Or build platform-specific installers individually:
npm run dist:linux
npm run dist:win
```

### Installing on Linux
- **Debian / Ubuntu / Mint (`.deb`)**:
  ```bash
  sudo apt install ./release/habitat-track_1.0.0_amd64.deb
  ```
- **Universal Linux (`.AppImage`)**:
  ```bash
  chmod +x ./release/Habitat-Track-1.0.0.AppImage
  ./release/Habitat-Track-1.0.0.AppImage
  ```

### Installing on Windows
- **Setup Wizard (`Habitat-Track Setup 1.0.0.exe`)**: Double-click to run the Windows NSIS installer (creates Desktop & Start Menu shortcuts and uninstaller).
- **Single-File Portable (`Habitat-Track 1.0.0.exe`)**: Run directly on Windows 10/11 without administrator installation.
- **Portable Archive (`Habitat-Track-1.0.0-win.zip`)**: Extract anywhere and launch `Habitat-Track.exe`.

---

## Local Data Location

Habitat-Track stores its SQLite database locally in your OS user profile:
- **Linux**: `~/.config/Habitat-Track/habitat-track.sqlite`
- **Windows**: `%APPDATA%\Habitat-Track\habitat-track.sqlite`
