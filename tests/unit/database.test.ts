import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DonorDatabase } from '../../src/electron/database';
import { seedDemoData } from '../../src/electron/seed';
import {
  renderThankYouLetterBody,
  toCsvString,
  parseCsvString,
  parseCsvWithHeaders,
} from '../../src/shared/formatters';
import { buildAutoColumnMapping } from '../../src/shared/csvMapping';

describe('DonorDatabase & Non-Profit Stewardship Logic', () => {
  let tmpDir: string;
  let dbPath: string;
  let db: DonorDatabase;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'donorbuilder-unit-'));
    dbPath = path.join(tmpDir, 'test.sqlite');
    db = new DonorDatabase(dbPath);
  });

  afterEach(() => {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('starts 100% empty on fresh creation and enforces Admin passphrase for zero-out reset', () => {
    // Brand new DB is completely empty & uninitialized
    expect(db.isDatabaseEmpty()).toBe(true);
    expect(db.getRecordCounts()).toEqual({
      donors: 0,
      donations: 0,
      grantors: 0,
      grants: 0,
      funds: 0,
      communityContacts: 0,
    });
    const initialOrg = db.getOrgSettings();
    expect(initialOrg.org_name).toBe('');
    expect(initialOrg.org_initialized).toBe(false);
    expect(db.getAdminStatus().usingDefaultPassphrase).toBe(true);
    expect(db.verifyAdminPassphrase('admin')).toBe(true);

    // Initialize new organization + custom admin password
    db.initializeNewOrganization(
      { org_name: 'Lakeside Community Pantry', ein: '12-3456789' },
      { adminPassphrase: 'correct-admin-pass', createDefaultFund: true }
    );
    expect(db.getAdminStatus().usingDefaultPassphrase).toBe(false);
    expect(db.verifyAdminPassphrase('admin')).toBe(false);
    expect(db.getOrgSettings().org_name).toBe('Lakeside Community Pantry');
    expect(db.getOrgSettings().org_initialized).toBe(true);
    expect(db.isAdminPassphraseSet()).toBe(true);

    const donor = db.createDonor({
      donor_type: 'Individual',
      title: 'Ms.',
      first_name: 'Nora',
      last_name: 'Bell',
      organization_name: '',
      envelope_name: '',
      salutation: '',
      email: 'nora@example.org',
      phone: '',
      alt_phone: '',
      preferred_contact: 'Email',
      address_line1: '10 River St',
      address_line2: '',
      city: 'Madison',
      state: 'WI',
      postal_code: '53703',
      country: 'USA',
      opt_in_mail: true,
      opt_in_email: true,
      is_anonymous_default: false,
      employer: '',
      matching_gift_eligible: false,
      donor_tier: 'Standard',
      tags: '',
      status: 'Active',
      notes: '',
    });
    expect(donor.id).toBe(1);

    // Wrong admin passphrase MUST be rejected!
    expect(db.verifyAdminPassphrase('wrong-pass')).toBe(false);
    expect(() => db.zeroOutForNewOrganization('wrong-pass')).toThrow(
      /Invalid Administrator passphrase/i
    );
    expect(db.listDonors().length).toBe(1);

    // Valid admin passphrase completely zeros out records, funds, org identity & ID sequences!
    const statusAfterReset = db.zeroOutForNewOrganization('correct-admin-pass', false);
    expect(statusAfterReset.isDatabaseEmpty).toBe(true);
    expect(statusAfterReset.orgInitialized).toBe(false);
    expect(statusAfterReset.passphraseConfigured).toBe(true);
    expect(db.getOrgSettings().org_name).toBe('');
    expect(db.getRecordCounts()).toEqual({
      donors: 0,
      donations: 0,
      grantors: 0,
      grants: 0,
      funds: 0,
      communityContacts: 0,
    });

    // Verify sqlite_sequence was reset so new org starts at ID #1
    const firstDonorForNewOrg = db.createDonor({
      donor_type: 'Individual',
      title: '',
      first_name: 'First',
      last_name: 'Supporter',
      organization_name: '',
      envelope_name: '',
      salutation: '',
      email: '',
      phone: '',
      alt_phone: '',
      preferred_contact: 'Email',
      address_line1: '',
      address_line2: '',
      city: '',
      state: '',
      postal_code: '',
      country: 'USA',
      opt_in_mail: true,
      opt_in_email: true,
      is_anonymous_default: false,
      employer: '',
      matching_gift_eligible: false,
      donor_tier: 'Standard',
      tags: '',
      status: 'Active',
      notes: '',
    });
    expect(firstDonorForNewOrg.id).toBe(1);
  });

  it('creates donors, tracks donations, computes tax deductibility, and updates thank-you status', () => {
    db.initializeNewOrganization(
      { org_name: 'Hope Harbor Community Foundation', ein: '47-8291045' },
      { createDefaultFund: true }
    );

    const donor = db.createDonor({
      donor_type: 'Individual',
      title: 'Dr.',
      first_name: 'Alice',
      last_name: 'Nguyen',
      organization_name: '',
      envelope_name: '',
      salutation: 'Alice',
      email: 'alice@example.org',
      phone: '555-0101',
      alt_phone: '',
      preferred_contact: 'Email',
      address_line1: '100 Main St',
      address_line2: '',
      city: 'Madison',
      state: 'WI',
      postal_code: '53703',
      country: 'USA',
      opt_in_mail: true,
      opt_in_email: true,
      is_anonymous_default: false,
      employer: 'BioLabs',
      matching_gift_eligible: true,
      donor_tier: 'Major Donor',
      tags: 'STEM',
      status: 'Active',
      notes: 'Longtime supporter',
    });

    expect(donor.display_name).toBe('Alice Nguyen');
    expect(donor.envelope_name).toBe('Dr. Alice Nguyen');

    const funds = db.listFunds();
    const donation = db.createDonation({
      donor_id: donor.id,
      fund_id: funds[0].id,
      donation_date: '2026-11-15',
      amount: 1000,
      tax_deductible_amount: 880,
      payment_method: 'Check',
      reference_number: 'CHK-501',
      donation_type: 'Event / Sponsorship',
      campaign_name: 'Fall Dinner',
      is_anonymous: false,
      goods_services_provided: true,
      goods_services_description: '2 Dinner Tickets',
      goods_services_value: 120,
      in_kind_description: '',
      tribute_type: 'In Honor Of',
      tribute_name: 'Local Educators',
      thank_you_status: 'Pending',
      thank_you_sent_date: '',
      thank_you_method: '',
      thank_you_sent_by: '',
      receipt_number: '',
      notes: '',
    });

    expect(donation.receipt_number).toBe('RCP-2026-0001');
    expect(donation.thank_you_status).toBe('Pending');

    const org = db.getOrgSettings();
    const letter = renderThankYouLetterBody(donation, org);
    expect(letter).toContain('Dear Alice');
    expect(letter).toContain('$1,000.00');
    expect(letter).toContain('$880.00');
    expect(letter).toContain('in honor of Local Educators');

    const marked = db.markThankYouSent(
      [donation.id],
      '2026-11-18',
      'Mail / Printed Letter',
      'Margaret Vance'
    );
    expect(marked).toBe(1);

    const updatedDonation = db.getDonation(donation.id)!;
    expect(updatedDonation.thank_you_status).toBe('Sent');
    expect(updatedDonation.thank_you_sent_date).toBe('2026-11-18');
  });

  it('tracks grantors, grant applications, disbursements received, and remaining balances', () => {
    const grantor = db.createGrantor({
      organization_name: 'Horizon Charitable Trust',
      grantor_type: 'Charitable Trust',
      contact_name: 'Thomas Reed',
      contact_title: 'Trustee',
      email: 'treed@horizon.example.org',
      phone: '555-0200',
      website: 'https://horizon.example.org',
      portal_url: '',
      ein: '39-1234567',
      address_line1: '500 Oak Ave',
      address_line2: '',
      city: 'Chicago',
      state: 'IL',
      postal_code: '60602',
      country: 'USA',
      typical_grant_min: 10000,
      typical_grant_max: 50000,
      focus_areas: 'Youth & Education',
      application_guidelines: 'Annual October deadline',
      relationship_status: 'Active Partner',
      notes: '',
    });

    const grant = db.createGrantApplication({
      grantor_id: grantor.id,
      fund_id: null,
      grant_title: 'After-School Coding Lab',
      grant_number: 'HCT-2026-99',
      program_area: 'STEM',
      status: 'Awarded',
      loi_due_date: '2026-08-01',
      application_deadline: '2026-10-01',
      submitted_date: '2026-09-28',
      decision_date: '2026-11-01',
      project_start_date: '2026-12-01',
      project_end_date: '2027-11-30',
      next_report_due_date: '2027-06-01',
      amount_requested: 40000,
      amount_awarded: 35000,
      match_required: 0,
      lead_writer: 'Margaret Vance',
      restrictions: 'Equipment and curriculum only',
      reporting_requirements: 'Mid-year & final report',
      acknowledgment_sent: true,
      acknowledgment_date: '2026-11-05',
      notes: '',
    });

    db.createGrantPayment({
      grant_id: grant.id,
      payment_date: '2026-11-12',
      amount: 20000,
      payment_method: 'Wire',
      reference_number: 'WIRE-20K',
      thank_you_sent: true,
      thank_you_date: '2026-11-13',
      notes: 'First tranche',
    });

    const refreshedGrant = db.getGrantApplication(grant.id)!;
    expect(refreshedGrant.amount_awarded).toBe(35000);
    expect(refreshedGrant.amount_received).toBe(20000);
    expect(refreshedGrant.balance_remaining).toBe(15000);
  });

  it('imports Donors CSV, Donations CSV, Grants CSV, and JSON Archives into an empty database', () => {
    const donationsCsv = toCsvString(
      ['first_name', 'last_name', 'email', 'donation_date', 'amount', 'fund_name', 'thank_you_status'],
      [
        ['Jordan', 'Miles', 'jmiles@example.org', '2026-10-12', '500', 'Youth Program', 'Sent'],
        ['Taylor', 'Brooks', 'tbrooks@example.org', '2026-11-01', '250', 'Youth Program', 'Pending'],
      ]
    );
    expect(parseCsvString(donationsCsv).length).toBe(2);

    const dnRes = db.importDonationsCsv(donationsCsv);
    expect(dnRes.donorsImported).toBe(2);
    expect(dnRes.donationsImported).toBe(2);
    expect(dnRes.fundsImported).toBe(1);

    const grantsCsv = toCsvString(
      ['grantor_name', 'grant_title', 'status', 'amount_requested', 'amount_awarded', 'amount_received'],
      [['Beacon Foundation', 'STEM Mentors 2026', 'Awarded', '20000', '20000', '10000']]
    );
    const grRes = db.importGrantsCsv(grantsCsv);
    expect(grRes.grantorsImported).toBe(1);
    expect(grRes.grantsImported).toBe(1);
    expect(db.listGrantPayments().length).toBe(1);

    // Export full JSON archive, wipe DB, and re-import JSON archive into empty DB
    const jsonArchive = db.exportJsonArchive();
    db.setupAdminPassphrase('admin1234');
    db.zeroOutForNewOrganization('admin1234');
    expect(db.isDatabaseEmpty()).toBe(true);

    const jsonRes = db.importJsonArchive(jsonArchive);
    expect(jsonRes.donorsImported).toBe(2);
    expect(jsonRes.donationsImported).toBe(2);
    expect(jsonRes.grantsImported).toBe(1);
  });

  it('imports all 106 real records from MasterDonorList.csv accurately', () => {
    const masterCsvPath = path.resolve(__dirname, '../../MasterDonorList.csv');
    if (!fs.existsSync(masterCsvPath)) return;

    const csvContent = fs.readFileSync(masterCsvPath, 'utf8');
    const result = db.importDonorsCsv(csvContent);
    expect(result.imported).toBe(106);
    expect(result.skipped).toBe(0);

    const all = db.listDonors({ status: 'All' });
    expect(all.length).toBe(106);

    // Company + Contact with Civic/Religious classification
    const church = all.find((d) => d.organization_name === 'The Church at Horseshoe Bay')!;
    expect(church).toBeDefined();
    expect(church.donor_type).toBe('Civic/Religious');
    expect(church.first_name).toBe('Bill');
    expect(church.last_name).toBe('Carrothers');

    // Generational suffix preserved with last name ("Robert Erbbrick Jr.")
    const erbrick = all.find((d) => d.organization_name === 'Erbrick Charities Inc.')!;
    expect(erbrick).toBeDefined();
    expect(erbrick.donor_type).toBe('Foundation');
    expect(erbrick.first_name).toBe('Robert');
    expect(erbrick.last_name).toBe('Erbbrick Jr.');

    // Blank COMPANY NAME where CONTACT holds a firm ("Harrison and Duncan PLLC")
    const pllc = all.find((d) => d.organization_name === 'Harrison and Duncan PLLC')!;
    expect(pllc).toBeDefined();
    expect(pllc.donor_type).toBe('Business');
    expect(pllc.address_line1).toBe('8700 Crownhill, Suite 505');

    // Couple household ("Ken and Kathy Walker")
    const walker = all.find((d) => d.last_name === 'Walker' && d.first_name === 'Ken and Kathy')!;
    expect(walker).toBeDefined();
    expect(walker.donor_type).toBe('Household');

    // Formal prefix couple ("Mr. and Mrs. Robert Watkins")
    const watkins = all.find((d) => d.last_name === 'Watkins')!;
    expect(watkins).toBeDefined();
    expect(watkins.title).toBe('Mr. and Mrs.');
    expect(watkins.first_name).toBe('Robert');
    expect(watkins.donor_type).toBe('Household');

    // All 106 rows have complete mailing addresses for Avery labels
    const labels = db.getMailingRecipients({ audience: 'donors', respectMailOptIn: true });
    expect(labels.length).toBe(106);
  });

  it('generates LYBUNT/SYBUNT retention reports, annual tax statements, mailing labels, and SQLite backup/restore', () => {
    seedDemoData(db);

    const summary = db.getDashboardSummary('2026-12-01');
    expect(summary.activeDonorsCount).toBeGreaterThanOrEqual(7);
    expect(summary.pendingThankYouCount).toBe(3);

    const bundle = db.getReportsBundle('2026-01-01', '2026-12-31', 2026);
    expect(bundle.lybuntDonors.some((d) => d.display_name.includes('Patel'))).toBe(true);
    expect(bundle.sybuntDonors.some((d) => d.display_name.includes('Sorensen'))).toBe(true);

    const statements = db.getAnnualTaxStatements(2026);
    expect(statements.length).toBeGreaterThanOrEqual(4);

    const backupFile = path.join(tmpDir, 'backup.sqlite');
    db.backupTo(backupFile);
    expect(fs.existsSync(backupFile)).toBe(true);

    db.clearAllRecords();
    expect(db.listDonors().length).toBe(0);

    db.restoreFrom(backupFile);
    expect(db.listDonors().length).toBe(7);
  });

  it('manages Community Directory contacts, CSV import, mailing recipients, and promotion to Donor', () => {
    const contact = db.createCommunityContact({
      organization_name: 'Springfield Chamber of Commerce',
      first_name: 'Alex',
      last_name: 'Morgan',
      title: 'Director',
      email: 'alex@springfieldchamber.org',
      phone: '555-0100',
      address_line1: '200 Civic Plaza',
      address_line2: '',
      city: 'Springfield',
      state: 'IL',
      postal_code: '62701',
      country: 'USA',
      category: 'Chamber Member',
      opt_in_email: true,
      opt_in_mail: true,
      status: 'Active',
      tags: 'Quarterly Newsletter',
      notes: 'Chamber contact',
    });
    expect(contact.id).toBeGreaterThan(0);
    expect(db.getRecordCounts().communityContacts).toBe(1);
    expect(db.getRecordCounts().donors).toBe(0);

    const communityLabels = db.getMailingRecipients({ audience: 'community' });
    expect(communityLabels.length).toBe(1);
    expect(communityLabels[0].source).toBe('community');
    expect(communityLabels[0].recipientLine1).toBe('Springfield Chamber of Commerce');

    const promoted = db.promoteCommunityContactToDonor(contact.id);
    expect(promoted.donor_type).toBe('Business');
    expect(promoted.organization_name).toBe('Springfield Chamber of Commerce');
    expect(db.getRecordCounts().donors).toBe(1);

    const csv = toCsvString(
      ['company', 'first_name', 'last_name', 'email', 'category', 'city', 'state', 'zip'],
      [['Downtown Bakery', 'Sam', 'Lee', 'sam@bakery.org', 'Business Partner', 'Springfield', 'IL', '62701']]
    );
    const imp = db.importCommunityContactsCsv(csv);
    expect(imp.communityContactsImported).toBe(1);
    expect(db.listCommunityContacts().length).toBe(2);
  });

  it('zeros out Donor data and Community data independently with Admin passphrase enforcement', () => {
    seedDemoData(db);
    db.createCommunityContact({
      organization_name: 'Chamber Partner One',
      first_name: 'Casey',
      last_name: 'Jordan',
      title: 'President',
      email: 'casey@chamber.org',
      phone: '555-0199',
      address_line1: '100 Commerce Way',
      address_line2: '',
      city: 'Springfield',
      state: 'IL',
      postal_code: '62701',
      country: 'USA',
      category: 'Chamber Member',
      opt_in_email: true,
      opt_in_mail: true,
      status: 'Active',
      tags: '',
      notes: '',
    });

    const initialCounts = db.getRecordCounts();
    expect(initialCounts.donors).toBeGreaterThan(0);
    expect(initialCounts.donations).toBeGreaterThan(0);
    expect(initialCounts.communityContacts).toBe(1);
    expect(initialCounts.grantors).toBeGreaterThan(0);

    // Reject invalid admin passphrase on both partial zero-outs
    expect(() => db.zeroOutDonorData('wrong-pass')).toThrow(/Invalid Administrator passphrase/);
    expect(() => db.zeroOutCommunityData('wrong-pass')).toThrow(/Invalid Administrator passphrase/);

    // 1. Zero out ONLY donor data -> community contacts, grantors, grants, and funds remain untouched
    const donorZeroRes = db.zeroOutDonorData('admin');
    expect(donorZeroRes.deletedDonors).toBe(initialCounts.donors);
    expect(donorZeroRes.deletedDonations).toBe(initialCounts.donations);
    expect(donorZeroRes.counts.donors).toBe(0);
    expect(donorZeroRes.counts.donations).toBe(0);
    expect(donorZeroRes.counts.communityContacts).toBe(1);
    expect(donorZeroRes.counts.grantors).toBe(initialCounts.grantors);
    expect(donorZeroRes.counts.grants).toBe(initialCounts.grants);
    expect(db.getAdminStatus().orgInitialized).toBe(true);

    // Add a donor back and then zero out ONLY community data -> donor & donation remain untouched
    const newDonor = db.createDonor({
      donor_type: 'Individual',
      title: '',
      first_name: 'Robin',
      last_name: 'chen',
      organization_name: '',
      envelope_name: '',
      salutation: '',
      email: 'robin@example.org',
      phone: '',
      alt_phone: '',
      preferred_contact: 'Email',
      address_line1: '12 Oak St',
      address_line2: '',
      city: 'Springfield',
      state: 'IL',
      postal_code: '62701',
      country: 'USA',
      opt_in_mail: true,
      opt_in_email: true,
      is_anonymous_default: false,
      employer: '',
      matching_gift_eligible: false,
      donor_tier: 'Standard',
      tags: '',
      status: 'Active',
      notes: '',
    });
    expect(newDonor.id).toBe(1); // auto-increment sequence was reset

    const commZeroRes = db.zeroOutCommunityData('admin');
    expect(commZeroRes.deletedCommunityContacts).toBe(1);
    expect(commZeroRes.counts.communityContacts).toBe(0);
    expect(commZeroRes.counts.donors).toBe(1);
    expect(commZeroRes.counts.grantors).toBe(initialCounts.grantors);
    expect(db.getAdminStatus().orgInitialized).toBe(true);
  });

  it('auto-matches CSV headers and imports custom-mapped CSV columns into Donors, Community, Donations, and Grants', () => {
    const stdCsv = toCsvString(
      ['COMPANY NAME', 'CONTACT', 'ADDRESS', 'CITY', 'STATE', 'ZIP'],
      [['Cedar Creek Hardware', 'Pat Riley', '400 Pine Rd', 'Cedar', 'TX', '78600']]
    );
    const parsedStd = parseCsvWithHeaders(stdCsv);
    const autoMap = buildAutoColumnMapping(parsedStd.normalizedHeaders, 'donors');
    expect(autoMap).toEqual({
      company_name: 'organization_name',
      contact: 'contact',
      address: 'address_line1',
      city: 'city',
      state: 'state',
      zip: 'postal_code',
    });

    // Custom non-standard headers mapped explicitly by user, skipping ignored column
    const customDonorCsv = toCsvString(
      ['COL_A', 'COL_B', 'COL_C', 'COL_IGNORE'],
      [['Hilltop Bakery', 'morgan@hilltop.org', 'Inactive', 'SHOULD_NOT_IMPORT']]
    );
    const donorMappedRes = db.importMappedCsv('donors', customDonorCsv, {
      col_a: 'organization_name',
      col_b: 'email',
      col_c: 'status',
      col_ignore: '',
    });
    expect(donorMappedRes.donorsImported).toBe(1);
    const importedDonor = db.listDonors({ status: 'All' })[0];
    expect(importedDonor.organization_name).toBe('Hilltop Bakery');
    expect(importedDonor.email).toBe('morgan@hilltop.org');
    expect(importedDonor.status).toBe('Inactive');
    expect(importedDonor.notes).toBe('');

    // Custom Community CSV mapping
    const customCommCsv = toCsvString(
      ['BIZ_LABEL', 'REP_EMAIL', 'GROUP_KIND'],
      [['Valley Rotary', 'hello@valleyrotary.org', 'Civic / Government']]
    );
    const commMappedRes = db.importMappedCsv('community', customCommCsv, {
      biz_label: 'organization_name',
      rep_email: 'email',
      group_kind: 'category',
    });
    expect(commMappedRes.communityContactsImported).toBe(1);
    expect(db.listCommunityContacts()[0].category).toBe('Civic / Government');

    // Custom Donations CSV mapping
    const customDonCsv = toCsvString(
      ['GIVER_ORG', 'USD_VAL', 'BUCKET'],
      [['Hilltop Bakery', '750.00', 'Building Fund']]
    );
    const donMappedRes = db.importMappedCsv('donations', customDonCsv, {
      giver_org: 'organization_name',
      usd_val: 'amount',
      bucket: 'fund_name',
    });
    expect(donMappedRes.donationsImported).toBe(1);
    expect(db.listDonations()[0].amount).toBe(750);
    expect(db.listDonations()[0].fund_name).toBe('Building Fund');
  });

  it('persists thank-you letter logo image and adjustable position settings', () => {
    const initial = db.getOrgSettings();
    expect(initial.thank_you_logo_enabled).toBe(true);
    expect(initial.thank_you_logo_url).toBe('./images/donorbuilder-icon.svg');
    expect(initial.thank_you_logo_position).toBe('top-left');
    expect(initial.thank_you_logo_height).toBe(56);
    expect(initial.thank_you_logo_offset_x).toBe(0);
    expect(initial.thank_you_logo_offset_y).toBe(0);
    expect(initial.thank_you_signature_enabled).toBe(false);
    expect(initial.thank_you_signature_font).toBe('Great Vibes');
    expect(initial.thank_you_signature_size).toBe(32);
    expect(initial.thank_you_signature_color).toBe('#1e3a8a');

    const updated = db.updateOrgSettings({
      thank_you_logo_enabled: false,
      thank_you_logo_position: 'top-right',
      thank_you_logo_height: 84,
      thank_you_logo_offset_x: -24,
      thank_you_logo_offset_y: 12,
      thank_you_signature_enabled: true,
      thank_you_signature_font: 'Alex Brush',
      thank_you_signature_text: 'Jane Doe',
      thank_you_signature_size: 40,
      thank_you_signature_color: '#14532d',
    });
    expect(updated.thank_you_logo_enabled).toBe(false);
    expect(updated.thank_you_logo_position).toBe('top-right');
    expect(updated.thank_you_logo_height).toBe(84);
    expect(updated.thank_you_logo_offset_x).toBe(-24);
    expect(updated.thank_you_logo_offset_y).toBe(12);
    expect(updated.thank_you_signature_enabled).toBe(true);
    expect(updated.thank_you_signature_font).toBe('Alex Brush');
    expect(updated.thank_you_signature_text).toBe('Jane Doe');
    expect(updated.thank_you_signature_size).toBe(40);
    expect(updated.thank_you_signature_color).toBe('#14532d');

    const reloaded = db.getOrgSettings();
    expect(reloaded.thank_you_logo_enabled).toBe(false);
    expect(reloaded.thank_you_logo_position).toBe('top-right');
    expect(reloaded.thank_you_logo_height).toBe(84);
    expect(reloaded.thank_you_logo_offset_x).toBe(-24);
    expect(reloaded.thank_you_logo_offset_y).toBe(12);
    expect(reloaded.thank_you_signature_enabled).toBe(true);
    expect(reloaded.thank_you_signature_font).toBe('Alex Brush');
    expect(reloaded.thank_you_signature_text).toBe('Jane Doe');
    expect(reloaded.thank_you_signature_size).toBe(40);
    expect(reloaded.thank_you_signature_color).toBe('#14532d');
  });

  it('records unvalued In-Kind donations without a dollar amount and preserves in_kind_description', () => {
    const donor = db.createDonor({
      donor_type: 'Business',
      organization_name: 'Oakridge Lumber Supply',
      first_name: '',
      last_name: '',
      title: '',
      salutation: '',
      envelope_name: '',
      email: '',
      phone: '',
      address_line1: '100 Mill Rd',
      address_line2: '',
      city: 'Marble Falls',
      state: 'TX',
      postal_code: '78654',
      country: 'USA',
      stewardship_tier: 'Standard',
      status: 'Active',
      do_not_mail: false,
      do_not_email: false,
      tags: '',
      notes: '',
    });

    const inKind = db.createDonation({
      donor_id: donor.id,
      fund_id: null,
      donation_date: '2026-12-06',
      amount: 0,
      payment_method: 'In-Kind',
      reference_number: 'IK-001',
      donation_type: 'In-Kind',
      campaign_name: 'Build Day',
      is_anonymous: false,
      goods_services_provided: false,
      goods_services_description: '',
      goods_services_value: 0,
      in_kind_description: '12 pallets of roofing shingles',
      tribute_type: '',
      tribute_name: '',
      thank_you_status: 'Pending',
      thank_you_sent_date: '',
      thank_you_method: '',
      thank_you_sent_by: '',
      receipt_number: '',
      notes: 'Delivered to job site',
    });

    expect(inKind.amount).toBe(0);
    expect(inKind.tax_deductible_amount).toBe(0);
    expect(inKind.payment_method).toBe('In-Kind');
    expect(inKind.donation_type).toBe('In-Kind');
    expect(inKind.in_kind_description).toBe('12 pallets of roofing shingles');
  });

  it('persists default_donation_fund_id and clears it when that fund is deleted', () => {
    const f1 = db.createFund({
      name: 'General Fund',
      code: 'GEN',
      description: '',
      goal_amount: 0,
      is_restricted: false,
      is_active: true,
    });
    const f2 = db.createFund({
      name: 'Building Fund',
      code: 'BLD',
      description: '',
      goal_amount: 50000,
      is_restricted: true,
      is_active: true,
    });

    expect(db.getOrgSettings().default_donation_fund_id).toBeNull();

    const updated = db.updateOrgSettings({ default_donation_fund_id: f2.id });
    expect(updated.default_donation_fund_id).toBe(f2.id);
    expect(db.getOrgSettings().default_donation_fund_id).toBe(f2.id);

    db.deleteFund(f2.id);
    expect(db.getOrgSettings().default_donation_fund_id).toBeNull();
    expect(db.listFunds().map((f) => f.id)).toEqual([f1.id]);
  });

  it('overwrites existing data from a JSON archive when admin passphrase is verified', () => {
    seedDemoData(db);
    expect(db.listDonors().length).toBe(7);

    const replacementArchive = JSON.stringify({
      orgSettings: { org_name: 'Replaced Org' },
      funds: [{ id: 1, name: 'New General Fund', code: 'NGF', description: '', goal_amount: 0, is_restricted: false, is_active: true }],
      donors: [
        { id: 1, donor_type: 'Individual', first_name: 'Alice', last_name: 'Replaced', status: 'Active' },
      ],
      donations: [],
      grantors: [],
      grants: [],
      grantPayments: [],
      communityContacts: [],
    });

    expect(() => db.overwriteFromJsonArchive(replacementArchive, 'wrong-pass')).toThrow();
    expect(db.listDonors().length).toBe(7);

    const summary = db.overwriteFromJsonArchive(replacementArchive, 'admin');
    expect(summary.donorsImported).toBe(1);
    expect(db.listDonors().map((d) => d.last_name)).toEqual(['Replaced']);
    expect(db.getOrgSettings().org_name).toBe('Replaced Org');
  });

  it('supports app user accounts, role-based admin rights, password changes, and last-admin protection in SQLite', () => {
    const initialUsers = db.listUsers();
    expect(initialUsers.map((u) => u.username)).toEqual(['admin']);
    expect(initialUsers[0].role).toBe('admin');

    const adminAuth = db.authenticateUser('admin', 'admin');
    expect(adminAuth?.username).toBe('admin');
    expect(db.authenticateUser('admin', 'wrong')).toBeNull();
    expect(db.getAdminStatus().usingDefaultPassphrase).toBe(true);

    // Create a standard user
    const jane = db.createUser({
      username: 'Jane.Doe',
      display_name: 'Jane Doe',
      password: 'jane-password',
      role: 'user',
    });
    expect(jane.username).toBe('jane.doe');
    expect(jane.role).toBe('user');
    expect(db.authenticateUser('jane.doe', 'jane-password')?.role).toBe('user');
    expect(db.verifyAdminPassphrase('jane-password', 'jane.doe')).toBe(false);

    // Grant admin rights to Jane
    const promoted = db.updateUser('jane.doe', { role: 'admin' });
    expect(promoted.role).toBe('admin');
    expect(db.verifyAdminPassphrase('jane-password', 'jane.doe')).toBe(true);

    // Change Jane's own password
    expect(() => db.changeOwnPassword('jane.doe', 'wrong-pw', 'new-jane-pw')).toThrow(
      /Current password is incorrect/i
    );
    db.changeOwnPassword('jane.doe', 'jane-password', 'new-jane-pw');
    expect(db.authenticateUser('jane.doe', 'new-jane-pw')?.username).toBe('jane.doe');

    // Disable and re-enable Jane
    db.updateUser('jane.doe', { active: false });
    expect(db.authenticateUser('jane.doe', 'new-jane-pw')).toBeNull();
    db.updateUser('jane.doe', { active: true });
    expect(db.authenticateUser('jane.doe', 'new-jane-pw')?.username).toBe('jane.doe');

    // Change master admin password and verify admin status updates
    db.changeOwnPassword('admin', 'admin', 'master-secret');
    expect(db.getAdminStatus().usingDefaultPassphrase).toBe(false);
    expect(db.authenticateUser('admin', 'master-secret')?.username).toBe('admin');
    expect(db.verifyAdminPassphrase('master-secret')).toBe(true);

    // Delete Jane, then verify last-admin protection on 'admin'
    db.deleteUser('jane.doe');
    expect(() => db.updateUser('admin', { role: 'user' })).toThrow(/last active administrator/i);
    expect(() => db.updateUser('admin', { active: false })).toThrow(/last active administrator/i);
    expect(() => db.deleteUser('admin')).toThrow(/last active administrator/i);
  });
});
