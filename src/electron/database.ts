import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AdminStatus,
  AnnualTaxStatement,
  AppUser,
  CommunityCategory,
  CommunityContact,
  CommunityContactInput,
  CommunityStatus,
  CreateUserInput,
  CsvImportTarget,
  DashboardSummary,
  Donation,
  DonationInput,
  Donor,
  DonorInput,
  DonorRetentionRecord,
  Fund,
  FundInput,
  GrantApplication,
  GrantApplicationInput,
  Grantor,
  GrantorInput,
  GrantPayment,
  GrantPaymentInput,
  GrantStatus,
  ImportSummary,
  MailingRecipient,
  OrgSettings,
  ReportsBundle,
  ThankYouMethod,
  UserRole,
} from '../shared/types';
import {
  computeDonorDisplayName,
  computeEnvelopeName,
  computeSalutation,
  parseCsvString,
  parseCsvWithHeaders,
  parseSmartDonorCsvRow,
} from '../shared/formatters';
import { applyColumnMappingToRow } from '../shared/csvMapping';

const BLANK_ORG_SETTINGS: OrgSettings = {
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
  thank_you_template: `Dear {{salutation}},

On behalf of {{org_name}}, thank you sincerely for your generous gift of {{amount}} received on {{donation_date}} in support of our {{fund_name}}.{{tribute_note}}

Your partnership directly sustains our mission and makes a lasting impact in our community.

{{tax_statement}}

With warm appreciation,

{{signatory_name}}
{{signatory_title}}
{{org_name}}`,
  tax_statement_boilerplate:
    'No goods or services were provided in exchange for this contribution. {{org_name}} is a registered 501(c)(3) tax-exempt non-profit organization (EIN: {{ein}}). Please retain this letter for your tax records.',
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

function hashPassphrase(passphrase: string, saltHex?: string): string {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passphrase, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassphraseHash(passphrase: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const candidateHex = crypto.scryptSync(passphrase, salt, 64).toString('hex');
  const a = Buffer.from(expectedHex, 'hex');
  const b = Buffer.from(candidateHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export interface MailingFilterOptions {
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
}

export class DonorDatabase {
  private db!: DatabaseSync;
  public readonly dbPath: string;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
    this.openConnection();
  }

  private openConnection(): void {
    if (this.dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec('PRAGMA foreign_keys = ON;');
    if (this.dbPath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;');
    }
    this.initializeSchema();
  }

  public close(): void {
    if (this.db) {
      this.db.close();
    }
  }

  private initializeSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS org_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS admin_security (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS funds (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        code TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL DEFAULT '',
        goal_amount REAL NOT NULL DEFAULT 0,
        is_restricted INTEGER NOT NULL DEFAULT 0,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS donors (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        donor_type TEXT NOT NULL DEFAULT 'Individual',
        title TEXT NOT NULL DEFAULT '',
        first_name TEXT NOT NULL DEFAULT '',
        last_name TEXT NOT NULL DEFAULT '',
        organization_name TEXT NOT NULL DEFAULT '',
        envelope_name TEXT NOT NULL DEFAULT '',
        salutation TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '',
        phone TEXT NOT NULL DEFAULT '',
        alt_phone TEXT NOT NULL DEFAULT '',
        preferred_contact TEXT NOT NULL DEFAULT 'Email',
        address_line1 TEXT NOT NULL DEFAULT '',
        address_line2 TEXT NOT NULL DEFAULT '',
        city TEXT NOT NULL DEFAULT '',
        state TEXT NOT NULL DEFAULT '',
        postal_code TEXT NOT NULL DEFAULT '',
        country TEXT NOT NULL DEFAULT 'USA',
        opt_in_mail INTEGER NOT NULL DEFAULT 1,
        opt_in_email INTEGER NOT NULL DEFAULT 1,
        is_anonymous_default INTEGER NOT NULL DEFAULT 0,
        employer TEXT NOT NULL DEFAULT '',
        matching_gift_eligible INTEGER NOT NULL DEFAULT 0,
        donor_tier TEXT NOT NULL DEFAULT 'Standard',
        tags TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'Active',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS donations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        donor_id INTEGER NOT NULL REFERENCES donors(id) ON DELETE CASCADE,
        fund_id INTEGER REFERENCES funds(id) ON DELETE SET NULL,
        donation_date TEXT NOT NULL,
        amount REAL NOT NULL CHECK (amount >= 0),
        tax_deductible_amount REAL NOT NULL DEFAULT 0,
        payment_method TEXT NOT NULL DEFAULT 'Check',
        reference_number TEXT NOT NULL DEFAULT '',
        donation_type TEXT NOT NULL DEFAULT 'One-Time',
        campaign_name TEXT NOT NULL DEFAULT '',
        is_anonymous INTEGER NOT NULL DEFAULT 0,
        goods_services_provided INTEGER NOT NULL DEFAULT 0,
        goods_services_description TEXT NOT NULL DEFAULT '',
        goods_services_value REAL NOT NULL DEFAULT 0,
        in_kind_description TEXT NOT NULL DEFAULT '',
        tribute_type TEXT NOT NULL DEFAULT '',
        tribute_name TEXT NOT NULL DEFAULT '',
        thank_you_status TEXT NOT NULL DEFAULT 'Pending',
        thank_you_sent_date TEXT NOT NULL DEFAULT '',
        thank_you_method TEXT NOT NULL DEFAULT '',
        thank_you_sent_by TEXT NOT NULL DEFAULT '',
        receipt_number TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS grantors (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        organization_name TEXT NOT NULL,
        grantor_type TEXT NOT NULL DEFAULT 'Private Foundation',
        contact_name TEXT NOT NULL DEFAULT '',
        contact_title TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '',
        phone TEXT NOT NULL DEFAULT '',
        website TEXT NOT NULL DEFAULT '',
        portal_url TEXT NOT NULL DEFAULT '',
        ein TEXT NOT NULL DEFAULT '',
        address_line1 TEXT NOT NULL DEFAULT '',
        address_line2 TEXT NOT NULL DEFAULT '',
        city TEXT NOT NULL DEFAULT '',
        state TEXT NOT NULL DEFAULT '',
        postal_code TEXT NOT NULL DEFAULT '',
        country TEXT NOT NULL DEFAULT 'USA',
        typical_grant_min REAL NOT NULL DEFAULT 0,
        typical_grant_max REAL NOT NULL DEFAULT 0,
        focus_areas TEXT NOT NULL DEFAULT '',
        application_guidelines TEXT NOT NULL DEFAULT '',
        relationship_status TEXT NOT NULL DEFAULT 'Prospect',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS grant_applications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        grantor_id INTEGER NOT NULL REFERENCES grantors(id) ON DELETE CASCADE,
        fund_id INTEGER REFERENCES funds(id) ON DELETE SET NULL,
        grant_title TEXT NOT NULL,
        grant_number TEXT NOT NULL DEFAULT '',
        program_area TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'Researching',
        loi_due_date TEXT NOT NULL DEFAULT '',
        application_deadline TEXT NOT NULL DEFAULT '',
        submitted_date TEXT NOT NULL DEFAULT '',
        decision_date TEXT NOT NULL DEFAULT '',
        project_start_date TEXT NOT NULL DEFAULT '',
        project_end_date TEXT NOT NULL DEFAULT '',
        next_report_due_date TEXT NOT NULL DEFAULT '',
        amount_requested REAL NOT NULL DEFAULT 0,
        amount_awarded REAL NOT NULL DEFAULT 0,
        match_required REAL NOT NULL DEFAULT 0,
        lead_writer TEXT NOT NULL DEFAULT '',
        restrictions TEXT NOT NULL DEFAULT '',
        reporting_requirements TEXT NOT NULL DEFAULT '',
        acknowledgment_sent INTEGER NOT NULL DEFAULT 0,
        acknowledgment_date TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS grant_payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        grant_id INTEGER NOT NULL REFERENCES grant_applications(id) ON DELETE CASCADE,
        payment_date TEXT NOT NULL,
        amount REAL NOT NULL CHECK (amount >= 0),
        payment_method TEXT NOT NULL DEFAULT 'Check',
        reference_number TEXT NOT NULL DEFAULT '',
        thank_you_sent INTEGER NOT NULL DEFAULT 0,
        thank_you_date TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS community_contacts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        organization_name TEXT NOT NULL DEFAULT '',
        first_name TEXT NOT NULL DEFAULT '',
        last_name TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '',
        phone TEXT NOT NULL DEFAULT '',
        address_line1 TEXT NOT NULL DEFAULT '',
        address_line2 TEXT NOT NULL DEFAULT '',
        city TEXT NOT NULL DEFAULT '',
        state TEXT NOT NULL DEFAULT '',
        postal_code TEXT NOT NULL DEFAULT '',
        country TEXT NOT NULL DEFAULT 'USA',
        category TEXT NOT NULL DEFAULT 'Chamber Member',
        opt_in_email INTEGER NOT NULL DEFAULT 1,
        opt_in_mail INTEGER NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'Active',
        tags TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_donations_donor_id ON donations(donor_id);
      CREATE INDEX IF NOT EXISTS idx_donations_date ON donations(donation_date);
      CREATE INDEX IF NOT EXISTS idx_donations_thank_you ON donations(thank_you_status);
      CREATE INDEX IF NOT EXISTS idx_grants_grantor_id ON grant_applications(grantor_id);
      CREATE INDEX IF NOT EXISTS idx_grants_status ON grant_applications(status);
      CREATE INDEX IF NOT EXISTS idx_grant_payments_grant_id ON grant_payments(grant_id);
      CREATE INDEX IF NOT EXISTS idx_community_category ON community_contacts(category);
      CREATE INDEX IF NOT EXISTS idx_community_status ON community_contacts(status);
    `);

    // Ensure blank default org settings exist (empty database by default)
    const insertSetting = this.db.prepare(
      'INSERT OR IGNORE INTO org_settings (key, value) VALUES (?, ?)'
    );
    for (const [k, v] of Object.entries(BLANK_ORG_SETTINGS)) {
      if (k === 'org_initialized') {
        insertSetting.run(k, v ? '1' : '0');
      } else {
        insertSetting.run(k, String(v));
      }
    }

    this.ensureDefaultAdminUser();
  }

  // ==================== ORGANIZATION SETTINGS ====================

  public isDatabaseEmpty(): boolean {
    const c = this.getRecordCounts();
    return (
      c.donors === 0 &&
      c.donations === 0 &&
      c.grantors === 0 &&
      c.grants === 0 &&
      c.communityContacts === 0
    );
  }

  public getOrgSettings(): OrgSettings {
    const rows = this.db.prepare('SELECT key, value FROM org_settings').all() as Array<{
      key: string;
      value: string;
    }>;
    const map: Record<string, string> = {};
    for (const r of rows) {
      map[r.key] = r.value;
    }
    const orgName = map.org_name ?? BLANK_ORG_SETTINGS.org_name;
    const initialized =
      map.org_initialized === '1' ||
      Boolean(orgName.trim()) ||
      !this.isDatabaseEmpty();

    return {
      org_name: orgName,
      tagline: map.tagline ?? BLANK_ORG_SETTINGS.tagline,
      ein: map.ein ?? BLANK_ORG_SETTINGS.ein,
      address_line1: map.address_line1 ?? BLANK_ORG_SETTINGS.address_line1,
      address_line2: map.address_line2 ?? BLANK_ORG_SETTINGS.address_line2,
      city: map.city ?? BLANK_ORG_SETTINGS.city,
      state: map.state ?? BLANK_ORG_SETTINGS.state,
      postal_code: map.postal_code ?? BLANK_ORG_SETTINGS.postal_code,
      country: map.country ?? BLANK_ORG_SETTINGS.country,
      phone: map.phone ?? BLANK_ORG_SETTINGS.phone,
      email: map.email ?? BLANK_ORG_SETTINGS.email,
      website: map.website ?? BLANK_ORG_SETTINGS.website,
      signatory_name: map.signatory_name ?? BLANK_ORG_SETTINGS.signatory_name,
      signatory_title: map.signatory_title ?? BLANK_ORG_SETTINGS.signatory_title,
      thank_you_template: map.thank_you_template ?? BLANK_ORG_SETTINGS.thank_you_template,
      tax_statement_boilerplate:
        map.tax_statement_boilerplate ?? BLANK_ORG_SETTINGS.tax_statement_boilerplate,
      thank_you_logo_enabled:
        map.thank_you_logo_enabled === undefined
          ? BLANK_ORG_SETTINGS.thank_you_logo_enabled
          : map.thank_you_logo_enabled !== '0',
      thank_you_logo_url:
        map.thank_you_logo_url === './HLHFH-logo.png'
          ? './images/donorbuilder-icon.svg'
          : map.thank_you_logo_url ?? BLANK_ORG_SETTINGS.thank_you_logo_url,
      thank_you_logo_position:
        map.thank_you_logo_position === 'top-center' ||
        map.thank_you_logo_position === 'top-right' ||
        map.thank_you_logo_position === 'top-left'
          ? map.thank_you_logo_position
          : BLANK_ORG_SETTINGS.thank_you_logo_position,
      thank_you_logo_height: Number.isFinite(Number(map.thank_you_logo_height))
        ? Number(map.thank_you_logo_height)
        : BLANK_ORG_SETTINGS.thank_you_logo_height,
      thank_you_logo_offset_x: Number.isFinite(Number(map.thank_you_logo_offset_x))
        ? Number(map.thank_you_logo_offset_x)
        : BLANK_ORG_SETTINGS.thank_you_logo_offset_x,
      thank_you_logo_offset_y: Number.isFinite(Number(map.thank_you_logo_offset_y))
        ? Number(map.thank_you_logo_offset_y)
        : BLANK_ORG_SETTINGS.thank_you_logo_offset_y,
      thank_you_signature_enabled:
        map.thank_you_signature_enabled === undefined
          ? BLANK_ORG_SETTINGS.thank_you_signature_enabled
          : map.thank_you_signature_enabled === '1',
      thank_you_signature_font:
        map.thank_you_signature_font === 'Alex Brush' ||
        map.thank_you_signature_font === 'Auto Signature' ||
        map.thank_you_signature_font === 'Dancing Script' ||
        map.thank_you_signature_font === 'Great Vibes' ||
        map.thank_you_signature_font === 'Marck Script' ||
        map.thank_you_signature_font === 'Satisfy'
          ? map.thank_you_signature_font
          : BLANK_ORG_SETTINGS.thank_you_signature_font,
      thank_you_signature_text:
        map.thank_you_signature_text ?? BLANK_ORG_SETTINGS.thank_you_signature_text,
      thank_you_signature_size: Number.isFinite(Number(map.thank_you_signature_size))
        ? Number(map.thank_you_signature_size)
        : BLANK_ORG_SETTINGS.thank_you_signature_size,
      thank_you_signature_color:
        map.thank_you_signature_color ?? BLANK_ORG_SETTINGS.thank_you_signature_color,
      default_donation_fund_id:
        map.default_donation_fund_id && Number(map.default_donation_fund_id) > 0
          ? Number(map.default_donation_fund_id)
          : null,
      fiscal_year_start_month: Number(
        map.fiscal_year_start_month ?? BLANK_ORG_SETTINGS.fiscal_year_start_month
      ),
      currency_symbol: map.currency_symbol ?? BLANK_ORG_SETTINGS.currency_symbol,
      org_initialized: initialized,
    };
  }

  public updateOrgSettings(settings: Partial<OrgSettings>): OrgSettings {
    const upsert = this.db.prepare(
      'INSERT INTO org_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    );
    this.db.exec('BEGIN TRANSACTION');
    try {
      for (const [k, v] of Object.entries(settings)) {
        if (v !== undefined) {
          if (
            k === 'org_initialized' ||
            k === 'thank_you_logo_enabled' ||
            k === 'thank_you_signature_enabled'
          ) {
            upsert.run(k, v ? '1' : '0');
          } else if (k === 'default_donation_fund_id') {
            upsert.run(k, v ? String(v) : '');
          } else {
            upsert.run(k, String(v));
          }
        }
      }
      if (settings.org_name && settings.org_name.trim()) {
        upsert.run('org_initialized', '1');
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
    return this.getOrgSettings();
  }

  public initializeNewOrganization(
    settings: Partial<OrgSettings>,
    options?: { adminPassphrase?: string; createDefaultFund?: boolean }
  ): OrgSettings {
    if (options?.adminPassphrase && options.adminPassphrase.trim()) {
      this.setupAdminPassphrase(options.adminPassphrase);
    }
    const updated = this.updateOrgSettings({
      ...settings,
      org_initialized: true,
    });
    if (options?.createDefaultFund !== false && this.listFunds().length === 0) {
      this.createFund({
        name: 'General Operating Fund',
        code: 'GEN-OP',
        description: 'Unrestricted mission support and general operations',
        goal_amount: 0,
        is_restricted: false,
        is_active: true,
      });
    }
    return updated;
  }

  // ==================== FUNDS / CAMPAIGNS ====================

  public listFunds(): Fund[] {
    const rows = this.db
      .prepare(
        `SELECT
          f.*,
          COALESCE((SELECT SUM(d.amount) FROM donations d WHERE d.fund_id = f.id), 0) AS total_raised,
          COALESCE((SELECT COUNT(d.id) FROM donations d WHERE d.fund_id = f.id), 0) AS donation_count,
          COALESCE((SELECT SUM(g.amount_awarded) FROM grant_applications g WHERE g.fund_id = f.id AND g.status IN ('Awarded', 'Active', 'Reporting Due', 'Completed')), 0) AS grants_awarded
        FROM funds f
        ORDER BY f.is_active DESC, f.name ASC`
      )
      .all() as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      code: String(r.code || ''),
      description: String(r.description || ''),
      goal_amount: Number(r.goal_amount || 0),
      is_restricted: Boolean(r.is_restricted),
      is_active: Boolean(r.is_active),
      created_at: String(r.created_at),
      total_raised: Number(r.total_raised || 0),
      donation_count: Number(r.donation_count || 0),
      grants_awarded: Number(r.grants_awarded || 0),
    }));
  }

  public createFund(input: FundInput): Fund {
    const res = this.db
      .prepare(
        `INSERT INTO funds (name, code, description, goal_amount, is_restricted, is_active)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.name.trim(),
        (input.code || '').trim(),
        (input.description || '').trim(),
        Number(input.goal_amount || 0),
        input.is_restricted ? 1 : 0,
        input.is_active !== false ? 1 : 0
      );
    const id = Number(res.lastInsertRowid);
    return this.listFunds().find((f) => f.id === id)!;
  }

  public updateFund(id: number, input: Partial<FundInput>): Fund {
    const existing = this.listFunds().find((f) => f.id === id);
    if (!existing) throw new Error(`Fund ${id} not found`);
    const merged = { ...existing, ...input };
    this.db
      .prepare(
        `UPDATE funds
         SET name = ?, code = ?, description = ?, goal_amount = ?, is_restricted = ?, is_active = ?
         WHERE id = ?`
      )
      .run(
        merged.name.trim(),
        (merged.code || '').trim(),
        (merged.description || '').trim(),
        Number(merged.goal_amount || 0),
        merged.is_restricted ? 1 : 0,
        merged.is_active ? 1 : 0,
        id
      );
    return this.listFunds().find((f) => f.id === id)!;
  }

  public deleteFund(id: number): void {
    this.db.prepare('DELETE FROM funds WHERE id = ?').run(id);
    this.db
      .prepare("DELETE FROM org_settings WHERE key = 'default_donation_fund_id' AND value = ?")
      .run(String(id));
  }

  // ==================== DONORS ====================

  private mapDonorRow(r: Record<string, unknown>): Donor {
    const donor: Donor = {
      id: Number(r.id),
      donor_type: (r.donor_type as Donor['donor_type']) || 'Individual',
      title: String(r.title || ''),
      first_name: String(r.first_name || ''),
      last_name: String(r.last_name || ''),
      organization_name: String(r.organization_name || ''),
      envelope_name: String(r.envelope_name || ''),
      salutation: String(r.salutation || ''),
      email: String(r.email || ''),
      phone: String(r.phone || ''),
      alt_phone: String(r.alt_phone || ''),
      preferred_contact: (r.preferred_contact as Donor['preferred_contact']) || 'Email',
      address_line1: String(r.address_line1 || ''),
      address_line2: String(r.address_line2 || ''),
      city: String(r.city || ''),
      state: String(r.state || ''),
      postal_code: String(r.postal_code || ''),
      country: String(r.country || 'USA'),
      opt_in_mail: Boolean(r.opt_in_mail),
      opt_in_email: Boolean(r.opt_in_email),
      is_anonymous_default: Boolean(r.is_anonymous_default),
      employer: String(r.employer || ''),
      matching_gift_eligible: Boolean(r.matching_gift_eligible),
      donor_tier: (r.donor_tier as Donor['donor_tier']) || 'Standard',
      tags: String(r.tags || ''),
      status: (r.status as Donor['status']) || 'Active',
      notes: String(r.notes || ''),
      created_at: String(r.created_at || ''),
      updated_at: String(r.updated_at || ''),
      total_donated: Number(r.total_donated || 0),
      ytd_donated: Number(r.ytd_donated || 0),
      donation_count: Number(r.donation_count || 0),
      first_donation_date: r.first_donation_date ? String(r.first_donation_date) : null,
      last_donation_date: r.last_donation_date ? String(r.last_donation_date) : null,
      pending_thank_you_count: Number(r.pending_thank_you_count || 0),
    };
    donor.display_name = computeDonorDisplayName(donor);
    if (!donor.envelope_name) {
      donor.envelope_name = computeEnvelopeName(donor);
    }
    if (!donor.salutation) {
      donor.salutation = computeSalutation(donor);
    }
    return donor;
  }

  public listDonors(filters?: {
    search?: string;
    donorType?: string;
    donorTier?: string;
    status?: string;
    year?: number;
  }): Donor[] {
    const yearStr = String(filters?.year || new Date().getFullYear());
    const startOfYear = `${yearStr}-01-01`;
    const endOfYear = `${yearStr}-12-31`;

    let sql = `
      SELECT
        d.*,
        COALESCE(SUM(dn.amount), 0) AS total_donated,
        COALESCE(SUM(CASE WHEN dn.donation_date BETWEEN ? AND ? THEN dn.amount ELSE 0 END), 0) AS ytd_donated,
        COUNT(dn.id) AS donation_count,
        MIN(dn.donation_date) AS first_donation_date,
        MAX(dn.donation_date) AS last_donation_date,
        COALESCE(SUM(CASE WHEN dn.thank_you_status = 'Pending' THEN 1 ELSE 0 END), 0) AS pending_thank_you_count
      FROM donors d
      LEFT JOIN donations dn ON dn.donor_id = d.id
      WHERE 1 = 1
    `;
    const params: Array<string | number> = [startOfYear, endOfYear];

    if (filters?.donorType && filters.donorType !== 'All') {
      sql += ' AND d.donor_type = ?';
      params.push(filters.donorType);
    }
    if (filters?.donorTier && filters.donorTier !== 'All') {
      sql += ' AND d.donor_tier = ?';
      params.push(filters.donorTier);
    }
    if (filters?.status && filters.status !== 'All') {
      sql += ' AND d.status = ?';
      params.push(filters.status);
    }
    if (filters?.search && filters.search.trim()) {
      const q = `%${filters.search.trim()}%`;
      sql += ` AND (
        d.first_name LIKE ? OR
        d.last_name LIKE ? OR
        d.organization_name LIKE ? OR
        d.email LIKE ? OR
        d.phone LIKE ? OR
        d.city LIKE ? OR
        d.tags LIKE ?
      )`;
      params.push(q, q, q, q, q, q, q);
    }

    sql += ' GROUP BY d.id ORDER BY total_donated DESC, d.last_name ASC, d.organization_name ASC';
    const rows = this.db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    return rows.map((r) => this.mapDonorRow(r));
  }

  public getDonor(id: number): Donor | null {
    const yearStr = String(new Date().getFullYear());
    const row = this.db
      .prepare(
        `SELECT
          d.*,
          COALESCE(SUM(dn.amount), 0) AS total_donated,
          COALESCE(SUM(CASE WHEN dn.donation_date BETWEEN ? AND ? THEN dn.amount ELSE 0 END), 0) AS ytd_donated,
          COUNT(dn.id) AS donation_count,
          MIN(dn.donation_date) AS first_donation_date,
          MAX(dn.donation_date) AS last_donation_date,
          COALESCE(SUM(CASE WHEN dn.thank_you_status = 'Pending' THEN 1 ELSE 0 END), 0) AS pending_thank_you_count
        FROM donors d
        LEFT JOIN donations dn ON dn.donor_id = d.id
        WHERE d.id = ?
        GROUP BY d.id`
      )
      .get(`${yearStr}-01-01`, `${yearStr}-12-31`, id) as Record<string, unknown> | undefined;
    return row ? this.mapDonorRow(row) : null;
  }

  public createDonor(input: DonorInput): Donor {
    const res = this.db
      .prepare(
        `INSERT INTO donors (
          donor_type, title, first_name, last_name, organization_name,
          envelope_name, salutation, email, phone, alt_phone, preferred_contact,
          address_line1, address_line2, city, state, postal_code, country,
          opt_in_mail, opt_in_email, is_anonymous_default, employer, matching_gift_eligible,
          donor_tier, tags, status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.donor_type || 'Individual',
        (input.title || '').trim(),
        (input.first_name || '').trim(),
        (input.last_name || '').trim(),
        (input.organization_name || '').trim(),
        (input.envelope_name || '').trim(),
        (input.salutation || '').trim(),
        (input.email || '').trim(),
        (input.phone || '').trim(),
        (input.alt_phone || '').trim(),
        input.preferred_contact || 'Email',
        (input.address_line1 || '').trim(),
        (input.address_line2 || '').trim(),
        (input.city || '').trim(),
        (input.state || '').trim(),
        (input.postal_code || '').trim(),
        (input.country || 'USA').trim(),
        input.opt_in_mail !== false ? 1 : 0,
        input.opt_in_email !== false ? 1 : 0,
        input.is_anonymous_default ? 1 : 0,
        (input.employer || '').trim(),
        input.matching_gift_eligible ? 1 : 0,
        input.donor_tier || 'Standard',
        (input.tags || '').trim(),
        input.status || 'Active',
        (input.notes || '').trim()
      );
    return this.getDonor(Number(res.lastInsertRowid))!;
  }

  public updateDonor(id: number, input: Partial<DonorInput>): Donor {
    const existing = this.db.prepare('SELECT * FROM donors WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) throw new Error(`Donor ${id} not found`);

    const m = { ...this.mapDonorRow(existing), ...input };
    this.db
      .prepare(
        `UPDATE donors SET
          donor_type = ?, title = ?, first_name = ?, last_name = ?, organization_name = ?,
          envelope_name = ?, salutation = ?, email = ?, phone = ?, alt_phone = ?, preferred_contact = ?,
          address_line1 = ?, address_line2 = ?, city = ?, state = ?, postal_code = ?, country = ?,
          opt_in_mail = ?, opt_in_email = ?, is_anonymous_default = ?, employer = ?, matching_gift_eligible = ?,
          donor_tier = ?, tags = ?, status = ?, notes = ?, updated_at = datetime('now')
        WHERE id = ?`
      )
      .run(
        m.donor_type,
        (m.title || '').trim(),
        (m.first_name || '').trim(),
        (m.last_name || '').trim(),
        (m.organization_name || '').trim(),
        (input.envelope_name !== undefined ? input.envelope_name : String(existing.envelope_name || '')).trim(),
        (input.salutation !== undefined ? input.salutation : String(existing.salutation || '')).trim(),
        (m.email || '').trim(),
        (m.phone || '').trim(),
        (m.alt_phone || '').trim(),
        m.preferred_contact,
        (m.address_line1 || '').trim(),
        (m.address_line2 || '').trim(),
        (m.city || '').trim(),
        (m.state || '').trim(),
        (m.postal_code || '').trim(),
        (m.country || 'USA').trim(),
        m.opt_in_mail ? 1 : 0,
        m.opt_in_email ? 1 : 0,
        m.is_anonymous_default ? 1 : 0,
        (m.employer || '').trim(),
        m.matching_gift_eligible ? 1 : 0,
        m.donor_tier,
        (m.tags || '').trim(),
        m.status,
        (m.notes || '').trim(),
        id
      );

    return this.getDonor(id)!;
  }

  public deleteDonor(id: number): void {
    this.db.prepare('DELETE FROM donors WHERE id = ?').run(id);
  }

  public importDonorsCsv(
    csvContent: string,
    columnMapping?: Record<string, string>
  ): {
    imported: number;
    skipped: number;
    detectedHeaders: string[];
  } {
    const { rawHeaders, rows } = parseCsvWithHeaders(csvContent);
    let imported = 0;
    let skipped = 0;

    this.db.exec('BEGIN TRANSACTION');
    try {
      for (const rawRow of rows) {
        const r = columnMapping ? applyColumnMappingToRow(rawRow, columnMapping) : rawRow;
        const parsed = parseSmartDonorCsvRow(r);
        if (!parsed) {
          skipped++;
          continue;
        }
        const statusRaw = (r.status || '').trim().toLowerCase();
        const donorStatus: Donor['status'] =
          statusRaw === 'inactive'
            ? 'Inactive'
            : statusRaw === 'deceased'
              ? 'Deceased'
              : 'Active';
        this.createDonor({
          donor_type: parsed.donor_type,
          title: parsed.title,
          first_name: parsed.first_name,
          last_name: parsed.last_name,
          organization_name: parsed.organization_name,
          envelope_name: parsed.envelope_name,
          salutation: parsed.salutation,
          email: parsed.email,
          phone: parsed.phone,
          alt_phone: parsed.alt_phone,
          preferred_contact: parsed.preferred_contact,
          address_line1: parsed.address_line1,
          address_line2: parsed.address_line2,
          city: parsed.city,
          state: parsed.state,
          postal_code: parsed.postal_code,
          country: parsed.country,
          opt_in_mail: parsed.opt_in_mail,
          opt_in_email: parsed.opt_in_email,
          is_anonymous_default: false,
          employer: parsed.employer,
          matching_gift_eligible: false,
          donor_tier: parsed.donor_tier,
          tags: parsed.tags,
          status: donorStatus,
          notes: parsed.notes,
        });
        imported++;
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return { imported, skipped, detectedHeaders: rawHeaders };
  }

  // ==================== DONATIONS & THANK-YOU LETTERS ====================

  private mapDonationRow(r: Record<string, unknown>): Donation {
    const donorPartial = {
      donor_type: String(r.d_donor_type || 'Individual'),
      title: String(r.d_title || ''),
      first_name: String(r.d_first_name || ''),
      last_name: String(r.d_last_name || ''),
      organization_name: String(r.d_organization_name || ''),
      envelope_name: String(r.d_envelope_name || ''),
      salutation: String(r.d_salutation || ''),
    };

    return {
      id: Number(r.id),
      donor_id: Number(r.donor_id),
      fund_id: r.fund_id !== null && r.fund_id !== undefined ? Number(r.fund_id) : null,
      donation_date: String(r.donation_date),
      amount: Number(r.amount || 0),
      tax_deductible_amount: Number(r.tax_deductible_amount ?? r.amount ?? 0),
      payment_method: (r.payment_method as Donation['payment_method']) || 'Check',
      reference_number: String(r.reference_number || ''),
      donation_type: (r.donation_type as Donation['donation_type']) || 'One-Time',
      campaign_name: String(r.campaign_name || ''),
      is_anonymous: Boolean(r.is_anonymous),
      goods_services_provided: Boolean(r.goods_services_provided),
      goods_services_description: String(r.goods_services_description || ''),
      goods_services_value: Number(r.goods_services_value || 0),
      in_kind_description: String(r.in_kind_description || ''),
      tribute_type: (r.tribute_type as Donation['tribute_type']) || '',
      tribute_name: String(r.tribute_name || ''),
      thank_you_status: (r.thank_you_status as Donation['thank_you_status']) || 'Pending',
      thank_you_sent_date: String(r.thank_you_sent_date || ''),
      thank_you_method: (r.thank_you_method as Donation['thank_you_method']) || '',
      thank_you_sent_by: String(r.thank_you_sent_by || ''),
      receipt_number: String(r.receipt_number || ''),
      notes: String(r.notes || ''),
      created_at: String(r.created_at || ''),
      updated_at: String(r.updated_at || ''),
      donor_display_name: computeDonorDisplayName(donorPartial),
      donor_salutation: computeSalutation(donorPartial),
      donor_envelope_name: computeEnvelopeName(donorPartial),
      donor_email: String(r.d_email || ''),
      donor_address_line1: String(r.d_address_line1 || ''),
      donor_address_line2: String(r.d_address_line2 || ''),
      donor_city: String(r.d_city || ''),
      donor_state: String(r.d_state || ''),
      donor_postal_code: String(r.d_postal_code || ''),
      donor_country: String(r.d_country || 'USA'),
      fund_name: r.fund_name ? String(r.fund_name) : 'General Operating Fund',
    };
  }

  public listDonations(filters?: {
    donorId?: number;
    fundId?: number;
    thankYouStatus?: string;
    paymentMethod?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
  }): Donation[] {
    let sql = `
      SELECT
        dn.*,
        d.donor_type AS d_donor_type,
        d.title AS d_title,
        d.first_name AS d_first_name,
        d.last_name AS d_last_name,
        d.organization_name AS d_organization_name,
        d.envelope_name AS d_envelope_name,
        d.salutation AS d_salutation,
        d.email AS d_email,
        d.address_line1 AS d_address_line1,
        d.address_line2 AS d_address_line2,
        d.city AS d_city,
        d.state AS d_state,
        d.postal_code AS d_postal_code,
        d.country AS d_country,
        f.name AS fund_name
      FROM donations dn
      JOIN donors d ON d.id = dn.donor_id
      LEFT JOIN funds f ON f.id = dn.fund_id
      WHERE 1 = 1
    `;
    const params: Array<string | number> = [];

    if (filters?.donorId) {
      sql += ' AND dn.donor_id = ?';
      params.push(filters.donorId);
    }
    if (filters?.fundId) {
      sql += ' AND dn.fund_id = ?';
      params.push(filters.fundId);
    }
    if (filters?.thankYouStatus && filters.thankYouStatus !== 'All') {
      sql += ' AND dn.thank_you_status = ?';
      params.push(filters.thankYouStatus);
    }
    if (filters?.paymentMethod && filters.paymentMethod !== 'All') {
      sql += ' AND dn.payment_method = ?';
      params.push(filters.paymentMethod);
    }
    if (filters?.startDate) {
      sql += ' AND dn.donation_date >= ?';
      params.push(filters.startDate);
    }
    if (filters?.endDate) {
      sql += ' AND dn.donation_date <= ?';
      params.push(filters.endDate);
    }
    if (filters?.search && filters.search.trim()) {
      const q = `%${filters.search.trim()}%`;
      sql += ` AND (
        d.first_name LIKE ? OR
        d.last_name LIKE ? OR
        d.organization_name LIKE ? OR
        dn.reference_number LIKE ? OR
        dn.receipt_number LIKE ? OR
        dn.campaign_name LIKE ? OR
        dn.notes LIKE ?
      )`;
      params.push(q, q, q, q, q, q, q);
    }

    sql += ' ORDER BY dn.donation_date DESC, dn.id DESC';
    const rows = this.db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    return rows.map((r) => this.mapDonationRow(r));
  }

  public getDonation(id: number): Donation | null {
    const rows = this.db
      .prepare(
        `SELECT
          dn.*,
          d.donor_type AS d_donor_type,
          d.title AS d_title,
          d.first_name AS d_first_name,
          d.last_name AS d_last_name,
          d.organization_name AS d_organization_name,
          d.envelope_name AS d_envelope_name,
          d.salutation AS d_salutation,
          d.email AS d_email,
          d.address_line1 AS d_address_line1,
          d.address_line2 AS d_address_line2,
          d.city AS d_city,
          d.state AS d_state,
          d.postal_code AS d_postal_code,
          d.country AS d_country,
          f.name AS fund_name
        FROM donations dn
        JOIN donors d ON d.id = dn.donor_id
        LEFT JOIN funds f ON f.id = dn.fund_id
        WHERE dn.id = ?`
      )
      .get(id) as Record<string, unknown> | undefined;
    return rows ? this.mapDonationRow(rows) : null;
  }

  private generateReceiptNumber(donationDate: string, idHint: number): string {
    const year = (donationDate || '').slice(0, 4) || String(new Date().getFullYear());
    return `RCP-${year}-${String(idHint).padStart(4, '0')}`;
  }

  public createDonation(input: DonationInput): Donation {
    const amount = Number(input.amount || 0);
    const goodsVal = input.goods_services_provided ? Number(input.goods_services_value || 0) : 0;
    const taxDeductible =
      input.tax_deductible_amount !== undefined
        ? Number(input.tax_deductible_amount)
        : Math.max(0, amount - goodsVal);

    const res = this.db
      .prepare(
        `INSERT INTO donations (
          donor_id, fund_id, donation_date, amount, tax_deductible_amount,
          payment_method, reference_number, donation_type, campaign_name,
          is_anonymous, goods_services_provided, goods_services_description, goods_services_value,
          in_kind_description, tribute_type, tribute_name,
          thank_you_status, thank_you_sent_date, thank_you_method, thank_you_sent_by,
          receipt_number, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.donor_id,
        input.fund_id ?? null,
        input.donation_date,
        amount,
        taxDeductible,
        input.payment_method || 'Check',
        (input.reference_number || '').trim(),
        input.donation_type || 'One-Time',
        (input.campaign_name || '').trim(),
        input.is_anonymous ? 1 : 0,
        input.goods_services_provided ? 1 : 0,
        (input.goods_services_description || '').trim(),
        goodsVal,
        (input.in_kind_description || '').trim(),
        input.tribute_type || '',
        (input.tribute_name || '').trim(),
        input.thank_you_status || 'Pending',
        input.thank_you_sent_date || '',
        input.thank_you_method || '',
        (input.thank_you_sent_by || '').trim(),
        (input.receipt_number || '').trim(),
        (input.notes || '').trim()
      );

    const newId = Number(res.lastInsertRowid);
    if (!input.receipt_number || !input.receipt_number.trim()) {
      const receiptNo = this.generateReceiptNumber(input.donation_date, newId);
      this.db
        .prepare('UPDATE donations SET receipt_number = ? WHERE id = ?')
        .run(receiptNo, newId);
    }

    return this.getDonation(newId)!;
  }

  public updateDonation(id: number, input: Partial<DonationInput>): Donation {
    const existing = this.getDonation(id);
    if (!existing) throw new Error(`Donation ${id} not found`);
    const m = { ...existing, ...input };
    const amount = Number(m.amount || 0);
    const goodsVal = m.goods_services_provided ? Number(m.goods_services_value || 0) : 0;
    const taxDeductible =
      input.tax_deductible_amount !== undefined
        ? Number(input.tax_deductible_amount)
        : Math.max(0, amount - goodsVal);

    this.db
      .prepare(
        `UPDATE donations SET
          donor_id = ?, fund_id = ?, donation_date = ?, amount = ?, tax_deductible_amount = ?,
          payment_method = ?, reference_number = ?, donation_type = ?, campaign_name = ?,
          is_anonymous = ?, goods_services_provided = ?, goods_services_description = ?, goods_services_value = ?,
          in_kind_description = ?, tribute_type = ?, tribute_name = ?,
          thank_you_status = ?, thank_you_sent_date = ?, thank_you_method = ?, thank_you_sent_by = ?,
          receipt_number = ?, notes = ?, updated_at = datetime('now')
        WHERE id = ?`
      )
      .run(
        m.donor_id,
        m.fund_id ?? null,
        m.donation_date,
        amount,
        taxDeductible,
        m.payment_method,
        (m.reference_number || '').trim(),
        m.donation_type,
        (m.campaign_name || '').trim(),
        m.is_anonymous ? 1 : 0,
        m.goods_services_provided ? 1 : 0,
        (m.goods_services_description || '').trim(),
        goodsVal,
        (m.in_kind_description || '').trim(),
        m.tribute_type || '',
        (m.tribute_name || '').trim(),
        m.thank_you_status,
        m.thank_you_sent_date || '',
        m.thank_you_method || '',
        (m.thank_you_sent_by || '').trim(),
        (m.receipt_number || existing.receipt_number).trim(),
        (m.notes || '').trim(),
        id
      );

    return this.getDonation(id)!;
  }

  public deleteDonation(id: number): void {
    this.db.prepare('DELETE FROM donations WHERE id = ?').run(id);
  }

  public markThankYouSent(
    donationIds: number[],
    sentDate: string,
    method: ThankYouMethod,
    sentBy: string
  ): number {
    if (!donationIds.length) return 0;
    const stmt = this.db.prepare(
      `UPDATE donations
       SET thank_you_status = 'Sent',
           thank_you_sent_date = ?,
           thank_you_method = ?,
           thank_you_sent_by = ?,
           updated_at = datetime('now')
       WHERE id = ?`
    );
    let updated = 0;
    this.db.exec('BEGIN TRANSACTION');
    try {
      for (const id of donationIds) {
        const res = stmt.run(sentDate, method || 'Mail / Printed Letter', sentBy.trim(), id);
        updated += Number(res.changes || 0);
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
    return updated;
  }

  // ==================== GRANTORS ====================

  private mapGrantorRow(r: Record<string, unknown>): Grantor {
    return {
      id: Number(r.id),
      organization_name: String(r.organization_name || ''),
      grantor_type: (r.grantor_type as Grantor['grantor_type']) || 'Private Foundation',
      contact_name: String(r.contact_name || ''),
      contact_title: String(r.contact_title || ''),
      email: String(r.email || ''),
      phone: String(r.phone || ''),
      website: String(r.website || ''),
      portal_url: String(r.portal_url || ''),
      ein: String(r.ein || ''),
      address_line1: String(r.address_line1 || ''),
      address_line2: String(r.address_line2 || ''),
      city: String(r.city || ''),
      state: String(r.state || ''),
      postal_code: String(r.postal_code || ''),
      country: String(r.country || 'USA'),
      typical_grant_min: Number(r.typical_grant_min || 0),
      typical_grant_max: Number(r.typical_grant_max || 0),
      focus_areas: String(r.focus_areas || ''),
      application_guidelines: String(r.application_guidelines || ''),
      relationship_status:
        (r.relationship_status as Grantor['relationship_status']) || 'Prospect',
      notes: String(r.notes || ''),
      created_at: String(r.created_at || ''),
      updated_at: String(r.updated_at || ''),
      applications_count: Number(r.applications_count || 0),
      awarded_count: Number(r.awarded_count || 0),
      total_requested: Number(r.total_requested || 0),
      total_awarded: Number(r.total_awarded || 0),
      total_received: Number(r.total_received || 0),
    };
  }

  public listGrantors(filters?: {
    search?: string;
    grantorType?: string;
    relationshipStatus?: string;
  }): Grantor[] {
    let sql = `
      SELECT
        gr.*,
        COUNT(ga.id) AS applications_count,
        COALESCE(SUM(CASE WHEN ga.status IN ('Awarded', 'Active', 'Reporting Due', 'Completed') THEN 1 ELSE 0 END), 0) AS awarded_count,
        COALESCE(SUM(ga.amount_requested), 0) AS total_requested,
        COALESCE(SUM(CASE WHEN ga.status IN ('Awarded', 'Active', 'Reporting Due', 'Completed') THEN ga.amount_awarded ELSE 0 END), 0) AS total_awarded,
        COALESCE((
          SELECT SUM(gp.amount)
          FROM grant_payments gp
          JOIN grant_applications ga2 ON ga2.id = gp.grant_id
          WHERE ga2.grantor_id = gr.id
        ), 0) AS total_received
      FROM grantors gr
      LEFT JOIN grant_applications ga ON ga.grantor_id = gr.id
      WHERE 1 = 1
    `;
    const params: Array<string | number> = [];

    if (filters?.grantorType && filters.grantorType !== 'All') {
      sql += ' AND gr.grantor_type = ?';
      params.push(filters.grantorType);
    }
    if (filters?.relationshipStatus && filters.relationshipStatus !== 'All') {
      sql += ' AND gr.relationship_status = ?';
      params.push(filters.relationshipStatus);
    }
    if (filters?.search && filters.search.trim()) {
      const q = `%${filters.search.trim()}%`;
      sql += ` AND (
        gr.organization_name LIKE ? OR
        gr.contact_name LIKE ? OR
        gr.focus_areas LIKE ? OR
        gr.city LIKE ? OR
        gr.notes LIKE ?
      )`;
      params.push(q, q, q, q, q);
    }

    sql += ' GROUP BY gr.id ORDER BY total_awarded DESC, gr.organization_name ASC';
    const rows = this.db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    return rows.map((r) => this.mapGrantorRow(r));
  }

  public getGrantor(id: number): Grantor | null {
    const list = this.listGrantors();
    return list.find((g) => g.id === id) || null;
  }

  public createGrantor(input: GrantorInput): Grantor {
    const res = this.db
      .prepare(
        `INSERT INTO grantors (
          organization_name, grantor_type, contact_name, contact_title,
          email, phone, website, portal_url, ein,
          address_line1, address_line2, city, state, postal_code, country,
          typical_grant_min, typical_grant_max, focus_areas, application_guidelines,
          relationship_status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.organization_name.trim(),
        input.grantor_type || 'Private Foundation',
        (input.contact_name || '').trim(),
        (input.contact_title || '').trim(),
        (input.email || '').trim(),
        (input.phone || '').trim(),
        (input.website || '').trim(),
        (input.portal_url || '').trim(),
        (input.ein || '').trim(),
        (input.address_line1 || '').trim(),
        (input.address_line2 || '').trim(),
        (input.city || '').trim(),
        (input.state || '').trim(),
        (input.postal_code || '').trim(),
        (input.country || 'USA').trim(),
        Number(input.typical_grant_min || 0),
        Number(input.typical_grant_max || 0),
        (input.focus_areas || '').trim(),
        (input.application_guidelines || '').trim(),
        input.relationship_status || 'Prospect',
        (input.notes || '').trim()
      );
    return this.getGrantor(Number(res.lastInsertRowid))!;
  }

  public updateGrantor(id: number, input: Partial<GrantorInput>): Grantor {
    const existing = this.getGrantor(id);
    if (!existing) throw new Error(`Grantor ${id} not found`);
    const m = { ...existing, ...input };
    this.db
      .prepare(
        `UPDATE grantors SET
          organization_name = ?, grantor_type = ?, contact_name = ?, contact_title = ?,
          email = ?, phone = ?, website = ?, portal_url = ?, ein = ?,
          address_line1 = ?, address_line2 = ?, city = ?, state = ?, postal_code = ?, country = ?,
          typical_grant_min = ?, typical_grant_max = ?, focus_areas = ?, application_guidelines = ?,
          relationship_status = ?, notes = ?, updated_at = datetime('now')
        WHERE id = ?`
      )
      .run(
        m.organization_name.trim(),
        m.grantor_type,
        (m.contact_name || '').trim(),
        (m.contact_title || '').trim(),
        (m.email || '').trim(),
        (m.phone || '').trim(),
        (m.website || '').trim(),
        (m.portal_url || '').trim(),
        (m.ein || '').trim(),
        (m.address_line1 || '').trim(),
        (m.address_line2 || '').trim(),
        (m.city || '').trim(),
        (m.state || '').trim(),
        (m.postal_code || '').trim(),
        (m.country || 'USA').trim(),
        Number(m.typical_grant_min || 0),
        Number(m.typical_grant_max || 0),
        (m.focus_areas || '').trim(),
        (m.application_guidelines || '').trim(),
        m.relationship_status,
        (m.notes || '').trim(),
        id
      );
    return this.getGrantor(id)!;
  }

  public deleteGrantor(id: number): void {
    this.db.prepare('DELETE FROM grantors WHERE id = ?').run(id);
  }

  // ==================== GRANT APPLICATIONS & GRANTS RECEIVED ====================

  private mapGrantApplicationRow(r: Record<string, unknown>): GrantApplication {
    const awarded = Number(r.amount_awarded || 0);
    const received = Number(r.amount_received || 0);
    return {
      id: Number(r.id),
      grantor_id: Number(r.grantor_id),
      fund_id: r.fund_id !== null && r.fund_id !== undefined ? Number(r.fund_id) : null,
      grant_title: String(r.grant_title || ''),
      grant_number: String(r.grant_number || ''),
      program_area: String(r.program_area || ''),
      status: (r.status as GrantStatus) || 'Researching',
      loi_due_date: String(r.loi_due_date || ''),
      application_deadline: String(r.application_deadline || ''),
      submitted_date: String(r.submitted_date || ''),
      decision_date: String(r.decision_date || ''),
      project_start_date: String(r.project_start_date || ''),
      project_end_date: String(r.project_end_date || ''),
      next_report_due_date: String(r.next_report_due_date || ''),
      amount_requested: Number(r.amount_requested || 0),
      amount_awarded: awarded,
      match_required: Number(r.match_required || 0),
      lead_writer: String(r.lead_writer || ''),
      restrictions: String(r.restrictions || ''),
      reporting_requirements: String(r.reporting_requirements || ''),
      acknowledgment_sent: Boolean(r.acknowledgment_sent),
      acknowledgment_date: String(r.acknowledgment_date || ''),
      notes: String(r.notes || ''),
      created_at: String(r.created_at || ''),
      updated_at: String(r.updated_at || ''),
      grantor_name: String(r.grantor_name || ''),
      grantor_type: (r.grantor_type as Grantor['grantor_type']) || 'Private Foundation',
      grantor_contact_name: String(r.grantor_contact_name || ''),
      grantor_email: String(r.grantor_email || ''),
      fund_name: r.fund_name ? String(r.fund_name) : 'General Operating Fund',
      amount_received: received,
      balance_remaining: Math.max(0, awarded - received),
      payments_count: Number(r.payments_count || 0),
    };
  }

  public listGrantApplications(filters?: {
    grantorId?: number;
    status?: string;
    search?: string;
  }): GrantApplication[] {
    let sql = `
      SELECT
        ga.*,
        gr.organization_name AS grantor_name,
        gr.grantor_type AS grantor_type,
        gr.contact_name AS grantor_contact_name,
        gr.email AS grantor_email,
        f.name AS fund_name,
        COALESCE((SELECT SUM(gp.amount) FROM grant_payments gp WHERE gp.grant_id = ga.id), 0) AS amount_received,
        COALESCE((SELECT COUNT(gp.id) FROM grant_payments gp WHERE gp.grant_id = ga.id), 0) AS payments_count
      FROM grant_applications ga
      JOIN grantors gr ON gr.id = ga.grantor_id
      LEFT JOIN funds f ON f.id = ga.fund_id
      WHERE 1 = 1
    `;
    const params: Array<string | number> = [];

    if (filters?.grantorId) {
      sql += ' AND ga.grantor_id = ?';
      params.push(filters.grantorId);
    }
    if (filters?.status && filters.status !== 'All') {
      if (filters.status === 'Awarded/Active') {
        sql += " AND ga.status IN ('Awarded', 'Active', 'Reporting Due', 'Completed')";
      } else if (filters.status === 'Pipeline') {
        sql += " AND ga.status IN ('Researching', 'LOI Submitted', 'Drafting', 'Submitted', 'Under Review')";
      } else {
        sql += ' AND ga.status = ?';
        params.push(filters.status);
      }
    }
    if (filters?.search && filters.search.trim()) {
      const q = `%${filters.search.trim()}%`;
      sql += ` AND (
        ga.grant_title LIKE ? OR
        ga.grant_number LIKE ? OR
        ga.program_area LIKE ? OR
        gr.organization_name LIKE ? OR
        ga.lead_writer LIKE ?
      )`;
      params.push(q, q, q, q, q);
    }

    sql += " ORDER BY COALESCE(NULLIF(ga.application_deadline, ''), ga.created_at) DESC, ga.id DESC";
    const rows = this.db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    return rows.map((r) => this.mapGrantApplicationRow(r));
  }

  public getGrantApplication(id: number): GrantApplication | null {
    const rows = this.db
      .prepare(
        `SELECT
          ga.*,
          gr.organization_name AS grantor_name,
          gr.grantor_type AS grantor_type,
          gr.contact_name AS grantor_contact_name,
          gr.email AS grantor_email,
          f.name AS fund_name,
          COALESCE((SELECT SUM(gp.amount) FROM grant_payments gp WHERE gp.grant_id = ga.id), 0) AS amount_received,
          COALESCE((SELECT COUNT(gp.id) FROM grant_payments gp WHERE gp.grant_id = ga.id), 0) AS payments_count
        FROM grant_applications ga
        JOIN grantors gr ON gr.id = ga.grantor_id
        LEFT JOIN funds f ON f.id = ga.fund_id
        WHERE ga.id = ?`
      )
      .get(id) as Record<string, unknown> | undefined;
    return rows ? this.mapGrantApplicationRow(rows) : null;
  }

  public createGrantApplication(input: GrantApplicationInput): GrantApplication {
    const res = this.db
      .prepare(
        `INSERT INTO grant_applications (
          grantor_id, fund_id, grant_title, grant_number, program_area, status,
          loi_due_date, application_deadline, submitted_date, decision_date,
          project_start_date, project_end_date, next_report_due_date,
          amount_requested, amount_awarded, match_required, lead_writer,
          restrictions, reporting_requirements, acknowledgment_sent, acknowledgment_date, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.grantor_id,
        input.fund_id ?? null,
        input.grant_title.trim(),
        (input.grant_number || '').trim(),
        (input.program_area || '').trim(),
        input.status || 'Researching',
        input.loi_due_date || '',
        input.application_deadline || '',
        input.submitted_date || '',
        input.decision_date || '',
        input.project_start_date || '',
        input.project_end_date || '',
        input.next_report_due_date || '',
        Number(input.amount_requested || 0),
        Number(input.amount_awarded || 0),
        Number(input.match_required || 0),
        (input.lead_writer || '').trim(),
        (input.restrictions || '').trim(),
        (input.reporting_requirements || '').trim(),
        input.acknowledgment_sent ? 1 : 0,
        input.acknowledgment_date || '',
        (input.notes || '').trim()
      );
    return this.getGrantApplication(Number(res.lastInsertRowid))!;
  }

  public updateGrantApplication(
    id: number,
    input: Partial<GrantApplicationInput>
  ): GrantApplication {
    const existing = this.getGrantApplication(id);
    if (!existing) throw new Error(`Grant application ${id} not found`);
    const m = { ...existing, ...input };
    this.db
      .prepare(
        `UPDATE grant_applications SET
          grantor_id = ?, fund_id = ?, grant_title = ?, grant_number = ?, program_area = ?, status = ?,
          loi_due_date = ?, application_deadline = ?, submitted_date = ?, decision_date = ?,
          project_start_date = ?, project_end_date = ?, next_report_due_date = ?,
          amount_requested = ?, amount_awarded = ?, match_required = ?, lead_writer = ?,
          restrictions = ?, reporting_requirements = ?, acknowledgment_sent = ?, acknowledgment_date = ?,
          notes = ?, updated_at = datetime('now')
        WHERE id = ?`
      )
      .run(
        m.grantor_id,
        m.fund_id ?? null,
        m.grant_title.trim(),
        (m.grant_number || '').trim(),
        (m.program_area || '').trim(),
        m.status,
        m.loi_due_date || '',
        m.application_deadline || '',
        m.submitted_date || '',
        m.decision_date || '',
        m.project_start_date || '',
        m.project_end_date || '',
        m.next_report_due_date || '',
        Number(m.amount_requested || 0),
        Number(m.amount_awarded || 0),
        Number(m.match_required || 0),
        (m.lead_writer || '').trim(),
        (m.restrictions || '').trim(),
        (m.reporting_requirements || '').trim(),
        m.acknowledgment_sent ? 1 : 0,
        m.acknowledgment_date || '',
        (m.notes || '').trim(),
        id
      );
    return this.getGrantApplication(id)!;
  }

  public deleteGrantApplication(id: number): void {
    this.db.prepare('DELETE FROM grant_applications WHERE id = ?').run(id);
  }

  // ==================== GRANT PAYMENTS (GRANTS RECEIVED DISBURSEMENTS) ====================

  public listGrantPayments(grantId?: number): GrantPayment[] {
    let sql = `
      SELECT
        gp.*,
        ga.grant_title,
        ga.grant_number,
        ga.grantor_id,
        gr.organization_name AS grantor_name
      FROM grant_payments gp
      JOIN grant_applications ga ON ga.id = gp.grant_id
      JOIN grantors gr ON gr.id = ga.grantor_id
      WHERE 1 = 1
    `;
    const params: number[] = [];
    if (grantId) {
      sql += ' AND gp.grant_id = ?';
      params.push(grantId);
    }
    sql += ' ORDER BY gp.payment_date DESC, gp.id DESC';
    const rows = this.db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: Number(r.id),
      grant_id: Number(r.grant_id),
      payment_date: String(r.payment_date),
      amount: Number(r.amount || 0),
      payment_method: String(r.payment_method || 'Check'),
      reference_number: String(r.reference_number || ''),
      thank_you_sent: Boolean(r.thank_you_sent),
      thank_you_date: String(r.thank_you_date || ''),
      notes: String(r.notes || ''),
      created_at: String(r.created_at || ''),
      grant_title: String(r.grant_title || ''),
      grant_number: String(r.grant_number || ''),
      grantor_id: Number(r.grantor_id),
      grantor_name: String(r.grantor_name || ''),
    }));
  }

  public createGrantPayment(input: GrantPaymentInput): GrantPayment {
    const res = this.db
      .prepare(
        `INSERT INTO grant_payments (
          grant_id, payment_date, amount, payment_method, reference_number,
          thank_you_sent, thank_you_date, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.grant_id,
        input.payment_date,
        Number(input.amount || 0),
        (input.payment_method || 'Check').trim(),
        (input.reference_number || '').trim(),
        input.thank_you_sent ? 1 : 0,
        input.thank_you_date || '',
        (input.notes || '').trim()
      );
    const id = Number(res.lastInsertRowid);
    return this.listGrantPayments(input.grant_id).find((p) => p.id === id)!;
  }

  public deleteGrantPayment(id: number): void {
    this.db.prepare('DELETE FROM grant_payments WHERE id = ?').run(id);
  }

  // ==================== DASHBOARD & ANALYTICS ====================

  public getDashboardSummary(referenceIsoDate?: string): DashboardSummary {
    const now = referenceIsoDate ? new Date(`${referenceIsoDate}T12:00:00`) : new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const startOfYear = `${year}-01-01`;
    const endOfYear = `${year}-12-31`;
    const startOfMonth = `${year}-${month}-01`;
    const endOfMonth = `${year}-${month}-31`;

    const donationAgg = this.db
      .prepare(
        `SELECT
          COALESCE(SUM(amount), 0) AS total_all,
          COUNT(id) AS count_all,
          COALESCE(SUM(CASE WHEN donation_date BETWEEN ? AND ? THEN amount ELSE 0 END), 0) AS total_ytd,
          COALESCE(SUM(CASE WHEN donation_date BETWEEN ? AND ? THEN 1 ELSE 0 END), 0) AS count_ytd,
          COALESCE(SUM(CASE WHEN donation_date BETWEEN ? AND ? THEN amount ELSE 0 END), 0) AS total_month,
          COALESCE(SUM(CASE WHEN thank_you_status = 'Pending' THEN 1 ELSE 0 END), 0) AS pending_ty_count,
          COALESCE(SUM(CASE WHEN thank_you_status = 'Pending' THEN amount ELSE 0 END), 0) AS pending_ty_amount
        FROM donations`
      )
      .get(
        startOfYear,
        endOfYear,
        startOfYear,
        endOfYear,
        startOfMonth,
        endOfMonth
      ) as Record<string, number>;

    const activeDonorsRow = this.db
      .prepare("SELECT COUNT(*) AS cnt FROM donors WHERE status = 'Active'")
      .get() as { cnt: number };

    const grantorsRow = this.db
      .prepare('SELECT COUNT(*) AS cnt FROM grantors')
      .get() as { cnt: number };

    const grantsAgg = this.db
      .prepare(
        `SELECT
          COALESCE(SUM(CASE WHEN status IN ('Researching', 'LOI Submitted', 'Drafting', 'Submitted', 'Under Review') THEN 1 ELSE 0 END), 0) AS active_apps,
          COALESCE(SUM(CASE WHEN status IN ('Researching', 'LOI Submitted', 'Drafting', 'Submitted', 'Under Review') THEN amount_requested ELSE 0 END), 0) AS pipeline_requested,
          COALESCE(SUM(CASE WHEN status IN ('Awarded', 'Active', 'Reporting Due', 'Completed') THEN amount_awarded ELSE 0 END), 0) AS awarded_all
        FROM grant_applications`
      )
      .get() as Record<string, number>;

    const grantPayAgg = this.db
      .prepare(
        `SELECT
          COALESCE(SUM(amount), 0) AS received_all,
          COALESCE(SUM(CASE WHEN payment_date BETWEEN ? AND ? THEN amount ELSE 0 END), 0) AS received_ytd
        FROM grant_payments`
      )
      .get(startOfYear, endOfYear) as Record<string, number>;

    // Last 12 months giving chart
    const monthlyGiving: DashboardSummary['monthlyGiving'] = [];
    for (let i = 11; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const label = dt.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      const dSum = this.db
        .prepare(
          'SELECT COALESCE(SUM(amount), 0) AS s FROM donations WHERE substr(donation_date, 1, 7) = ?'
        )
        .get(ym) as { s: number };
      const gSum = this.db
        .prepare(
          'SELECT COALESCE(SUM(amount), 0) AS s FROM grant_payments WHERE substr(payment_date, 1, 7) = ?'
        )
        .get(ym) as { s: number };
      monthlyGiving.push({
        month: ym,
        label,
        donations: Number(dSum.s || 0),
        grants: Number(gSum.s || 0),
      });
    }

    const funds = this.listFunds();
    const fundBreakdown = funds.map((f) => ({
      fund_name: f.name,
      amount: Number(f.total_raised || 0),
      count: Number(f.donation_count || 0),
      goal: Number(f.goal_amount || 0),
    }));

    const recentDonations = this.listDonations().slice(0, 8);
    const upcomingGrantDeadlines = this.listGrantApplications()
      .filter((g) => g.status !== 'Completed' && g.status !== 'Declined' && g.status !== 'Withdrawn')
      .sort((a, b) => {
        const da = a.next_report_due_date || a.application_deadline || a.loi_due_date || '9999-12-31';
        const dbDate = b.next_report_due_date || b.application_deadline || b.loi_due_date || '9999-12-31';
        return da.localeCompare(dbDate);
      })
      .slice(0, 6);

    const countYtd = Number(donationAgg.count_ytd || 0);
    const totalYtd = Number(donationAgg.total_ytd || 0);

    return {
      totalDonationsAllTime: Number(donationAgg.total_all || 0),
      totalDonationsYTD: totalYtd,
      totalDonationsThisMonth: Number(donationAgg.total_month || 0),
      donationCountAllTime: Number(donationAgg.count_all || 0),
      donationCountYTD: countYtd,
      averageGiftYTD: countYtd > 0 ? totalYtd / countYtd : 0,
      activeDonorsCount: Number(activeDonorsRow.cnt || 0),
      pendingThankYouCount: Number(donationAgg.pending_ty_count || 0),
      pendingThankYouAmount: Number(donationAgg.pending_ty_amount || 0),
      grantorsCount: Number(grantorsRow.cnt || 0),
      activeGrantApplicationsCount: Number(grantsAgg.active_apps || 0),
      totalGrantsAwardedAllTime: Number(grantsAgg.awarded_all || 0),
      totalGrantsReceivedAllTime: Number(grantPayAgg.received_all || 0),
      totalGrantsReceivedYTD: Number(grantPayAgg.received_ytd || 0),
      pipelinePendingRequested: Number(grantsAgg.pipeline_requested || 0),
      monthlyGiving,
      fundBreakdown,
      recentDonations,
      upcomingGrantDeadlines,
    };
  }

  // ==================== REPORTS, LYBUNT/SYBUNT & ANNUAL TAX STATEMENTS ====================

  public getReportsBundle(
    startDate: string,
    endDate: string,
    referenceYear?: number
  ): ReportsBundle {
    const currentYear = referenceYear || Number(endDate.slice(0, 4)) || new Date().getFullYear();
    const priorYear = currentYear - 1;

    const donationsInPeriod = this.listDonations({ startDate, endDate });

    const byMethodRows = this.db
      .prepare(
        `SELECT payment_method AS method, COALESCE(SUM(amount), 0) AS total, COUNT(id) AS count
         FROM donations
         WHERE donation_date BETWEEN ? AND ?
         GROUP BY payment_method
         ORDER BY total DESC`
      )
      .all(startDate, endDate) as Array<{ method: string; total: number; count: number }>;

    const byFundRows = this.db
      .prepare(
        `SELECT
          COALESCE(f.name, 'Unassigned / General') AS fund_name,
          COALESCE(f.is_restricted, 0) AS is_restricted,
          COALESCE(f.goal_amount, 0) AS goal_amount,
          COALESCE(SUM(dn.amount), 0) AS total,
          COUNT(dn.id) AS count
         FROM donations dn
         LEFT JOIN funds f ON f.id = dn.fund_id
         WHERE dn.donation_date BETWEEN ? AND ?
         GROUP BY dn.fund_id
         ORDER BY total DESC`
      )
      .all(startDate, endDate) as Array<Record<string, unknown>>;

    const topDonorRows = this.db
      .prepare(
        `SELECT
          d.*,
          SUM(CASE WHEN dn.donation_date BETWEEN ? AND ? THEN dn.amount ELSE 0 END) AS period_total,
          SUM(CASE WHEN dn.donation_date BETWEEN ? AND ? THEN 1 ELSE 0 END) AS period_count,
          SUM(dn.amount) AS lifetime_total,
          MAX(dn.donation_date) AS last_gift_date
         FROM donors d
         JOIN donations dn ON dn.donor_id = d.id
         GROUP BY d.id
         HAVING period_total > 0
         ORDER BY period_total DESC`
      )
      .all(startDate, endDate, startDate, endDate) as Array<Record<string, unknown>>;

    // LYBUNT: Gave in priorYear, $0 in currentYear
    const lybuntRows = this.db
      .prepare(
        `SELECT
          d.*,
          SUM(CASE WHEN substr(dn.donation_date, 1, 4) = ? THEN dn.amount ELSE 0 END) AS prior_year_total,
          SUM(CASE WHEN substr(dn.donation_date, 1, 4) = ? THEN dn.amount ELSE 0 END) AS curr_year_total,
          SUM(dn.amount) AS lifetime_total,
          MAX(dn.donation_date) AS last_donation_date,
          COUNT(dn.id) AS donation_count
         FROM donors d
         JOIN donations dn ON dn.donor_id = d.id
         WHERE d.status = 'Active'
         GROUP BY d.id
         HAVING prior_year_total > 0 AND curr_year_total = 0
         ORDER BY prior_year_total DESC`
      )
      .all(String(priorYear), String(currentYear)) as Array<Record<string, unknown>>;

    // SYBUNT: Gave in some year prior to currentYear, $0 in currentYear
    const sybuntRows = this.db
      .prepare(
        `SELECT
          d.*,
          SUM(CASE WHEN substr(dn.donation_date, 1, 4) = ? THEN dn.amount ELSE 0 END) AS prior_year_total,
          SUM(CASE WHEN substr(dn.donation_date, 1, 4) < ? THEN dn.amount ELSE 0 END) AS pre_curr_total,
          SUM(CASE WHEN substr(dn.donation_date, 1, 4) = ? THEN dn.amount ELSE 0 END) AS curr_year_total,
          SUM(dn.amount) AS lifetime_total,
          MAX(dn.donation_date) AS last_donation_date,
          COUNT(dn.id) AS donation_count
         FROM donors d
         JOIN donations dn ON dn.donor_id = d.id
         WHERE d.status = 'Active'
         GROUP BY d.id
         HAVING pre_curr_total > 0 AND curr_year_total = 0
         ORDER BY lifetime_total DESC`
      )
      .all(String(priorYear), String(currentYear), String(currentYear)) as Array<
        Record<string, unknown>
      >;

    const mapRetention = (r: Record<string, unknown>): DonorRetentionRecord => ({
      id: Number(r.id),
      display_name: computeDonorDisplayName({
        donor_type: String(r.donor_type || ''),
        first_name: String(r.first_name || ''),
        last_name: String(r.last_name || ''),
        organization_name: String(r.organization_name || ''),
      }),
      donor_type: (r.donor_type as Donor['donor_type']) || 'Individual',
      donor_tier: (r.donor_tier as Donor['donor_tier']) || 'Standard',
      email: String(r.email || ''),
      phone: String(r.phone || ''),
      city: String(r.city || ''),
      state: String(r.state || ''),
      prior_year_total: Number(r.prior_year_total || 0),
      lifetime_total: Number(r.lifetime_total || 0),
      last_donation_date: String(r.last_donation_date || ''),
      donation_count: Number(r.donation_count || 0),
    });

    const grantsStatusRows = this.db
      .prepare(
        `SELECT
          ga.status,
          COUNT(ga.id) AS count,
          COALESCE(SUM(ga.amount_requested), 0) AS requested,
          COALESCE(SUM(ga.amount_awarded), 0) AS awarded,
          COALESCE((
            SELECT SUM(gp.amount)
            FROM grant_payments gp
            JOIN grant_applications ga2 ON ga2.id = gp.grant_id
            WHERE ga2.status = ga.status
          ), 0) AS received
         FROM grant_applications ga
         GROUP BY ga.status
         ORDER BY awarded DESC, requested DESC`
      )
      .all() as Array<Record<string, unknown>>;

    const grantPaymentsInPeriod = this.listGrantPayments().filter(
      (gp) => gp.payment_date >= startDate && gp.payment_date <= endDate
    );

    return {
      generatedAt: new Date().toISOString(),
      startDate,
      endDate,
      donationsInPeriod,
      donationsByPaymentMethod: byMethodRows.map((r) => ({
        method: r.method,
        total: Number(r.total || 0),
        count: Number(r.count || 0),
      })),
      donationsByFund: byFundRows.map((r) => ({
        fund_name: String(r.fund_name),
        is_restricted: Boolean(r.is_restricted),
        total: Number(r.total || 0),
        count: Number(r.count || 0),
        goal_amount: Number(r.goal_amount || 0),
      })),
      topDonorsInPeriod: topDonorRows.map((r) => ({
        donor_id: Number(r.id),
        display_name: computeDonorDisplayName({
          donor_type: String(r.donor_type || ''),
          first_name: String(r.first_name || ''),
          last_name: String(r.last_name || ''),
          organization_name: String(r.organization_name || ''),
        }),
        donor_type: String(r.donor_type || 'Individual'),
        donor_tier: String(r.donor_tier || 'Standard'),
        email: String(r.email || ''),
        phone: String(r.phone || ''),
        period_total: Number(r.period_total || 0),
        period_count: Number(r.period_count || 0),
        lifetime_total: Number(r.lifetime_total || 0),
        last_gift_date: String(r.last_gift_date || ''),
      })),
      lybuntDonors: lybuntRows.map(mapRetention),
      sybuntDonors: sybuntRows.map(mapRetention),
      grantsByStatus: grantsStatusRows.map((r) => ({
        status: r.status as GrantStatus,
        count: Number(r.count || 0),
        requested: Number(r.requested || 0),
        awarded: Number(r.awarded || 0),
        received: Number(r.received || 0),
      })),
      grantPaymentsInPeriod,
    };
  }

  public getAnnualTaxStatements(year: number, donorId?: number): AnnualTaxStatement[] {
    const startDate = `${year}-01-01`;
    const endDate = `${year}-12-31`;
    const donations = this.listDonations({
      donorId,
      startDate,
      endDate,
    });

    const grouped = new Map<number, Donation[]>();
    for (const dn of donations) {
      const list = grouped.get(dn.donor_id) || [];
      list.push(dn);
      grouped.set(dn.donor_id, list);
    }

    const statements: AnnualTaxStatement[] = [];
    for (const [dId, donorDonations] of grouped.entries()) {
      const donor = this.getDonor(dId);
      if (!donor) continue;
      const sorted = [...donorDonations].sort((a, b) =>
        a.donation_date.localeCompare(b.donation_date)
      );
      statements.push({
        year,
        donor,
        donations: sorted,
        totalAmount: sorted.reduce((acc, x) => acc + x.amount, 0),
        totalTaxDeductible: sorted.reduce((acc, x) => acc + x.tax_deductible_amount, 0),
        totalGoodsServicesValue: sorted.reduce((acc, x) => acc + x.goods_services_value, 0),
      });
    }

    return statements.sort((a, b) => b.totalAmount - a.totalAmount);
  }

  // ==================== MAILING LABELS & ENVELOPES ====================

  public getMailingRecipients(options: MailingFilterOptions): MailingRecipient[] {
    const recipients: MailingRecipient[] = [];
    const nameFormat = options.nameFormat || 'envelope';

    if (options.audience === 'donors' || options.audience === 'both' || options.audience === 'all') {
      const donors = this.listDonors({ status: 'Active' });
      const matchingDonorIds = new Set<number>();

      if (options.fundId || options.donatedStartDate || options.donatedEndDate || options.onlyPendingThankYou) {
        const filteredDonations = this.listDonations({
          fundId: options.fundId || undefined,
          startDate: options.donatedStartDate || undefined,
          endDate: options.donatedEndDate || undefined,
          thankYouStatus: options.onlyPendingThankYou ? 'Pending' : undefined,
        });
        for (const dn of filteredDonations) {
          matchingDonorIds.add(dn.donor_id);
        }
      }

      for (const d of donors) {
        if (options.respectMailOptIn !== false) {
          if (!d.opt_in_mail || d.preferred_contact === 'Do Not Contact') continue;
        }
        if (options.donorTier && options.donorTier !== 'All' && d.donor_tier !== options.donorTier) {
          continue;
        }
        if (
          options.minLifetimeDonated !== undefined &&
          options.minLifetimeDonated > 0 &&
          Number(d.total_donated || 0) < options.minLifetimeDonated
        ) {
          continue;
        }
        if (
          (options.fundId ||
            options.donatedStartDate ||
            options.donatedEndDate ||
            options.onlyPendingThankYou) &&
          !matchingDonorIds.has(d.id)
        ) {
          continue;
        }

        const hasCompleteAddress = Boolean(
          d.address_line1.trim() && d.city.trim() && (d.state.trim() || d.postal_code.trim())
        );
        if (options.onlyCompleteAddresses !== false && !hasCompleteAddress) {
          continue;
        }

        let line1 = computeEnvelopeName(d);
        let line2 = '';
        const personName = [d.title, d.first_name, d.last_name].filter(Boolean).join(' ').trim();

        if (nameFormat === 'full_name') {
          line1 = personName || d.organization_name || computeEnvelopeName(d);
          if (personName && d.organization_name) {
            line2 = d.organization_name;
          }
        } else if (nameFormat === 'organization_first') {
          if (d.organization_name) {
            line1 = d.organization_name;
            line2 = personName ? `Attn: ${personName}` : '';
          } else {
            line1 = computeEnvelopeName(d);
          }
        } else {
          // 'envelope'
          line1 = computeEnvelopeName(d);
          if (
            (d.donor_type === 'Business' ||
              d.donor_type === 'Foundation' ||
              d.donor_type === 'Organization' ||
              d.donor_type === 'Civic/Religious') &&
            d.organization_name &&
            personName
          ) {
            line2 = `Attn: ${personName}`;
          }
        }

        recipients.push({
          key: `donor-${d.id}`,
          source: 'donor',
          sourceId: d.id,
          recipientLine1: line1,
          recipientLine2: line2,
          addressLine1: d.address_line1,
          addressLine2: d.address_line2,
          city: d.city,
          state: d.state,
          postalCode: d.postal_code,
          country: d.country,
          category: d.donor_tier,
          hasCompleteAddress,
        });
      }
    }

    if (options.audience === 'grantors' || options.audience === 'both' || options.audience === 'all') {
      const grantors = this.listGrantors();
      for (const gr of grantors) {
        if (gr.relationship_status === 'Inactive') continue;
        const hasCompleteAddress = Boolean(
          gr.address_line1.trim() && gr.city.trim() && (gr.state.trim() || gr.postal_code.trim())
        );
        if (options.onlyCompleteAddresses !== false && !hasCompleteAddress) {
          continue;
        }
        recipients.push({
          key: `grantor-${gr.id}`,
          source: 'grantor',
          sourceId: gr.id,
          recipientLine1: gr.organization_name,
          recipientLine2: gr.contact_name
            ? `Attn: ${gr.contact_name}${gr.contact_title ? `, ${gr.contact_title}` : ''}`
            : '',
          addressLine1: gr.address_line1,
          addressLine2: gr.address_line2,
          city: gr.city,
          state: gr.state,
          postalCode: gr.postal_code,
          country: gr.country,
          category: gr.grantor_type,
          hasCompleteAddress,
        });
      }
    }

    if (options.audience === 'community' || options.audience === 'all') {
      const contacts = this.listCommunityContacts({ status: 'Active' });
      for (const c of contacts) {
        if (options.respectMailOptIn !== false && !c.opt_in_mail) {
          continue;
        }
        if (
          options.communityCategory &&
          options.communityCategory !== 'All' &&
          c.category !== options.communityCategory
        ) {
          continue;
        }
        const hasCompleteAddress = Boolean(
          c.address_line1.trim() && c.city.trim() && (c.state.trim() || c.postal_code.trim())
        );
        if (options.onlyCompleteAddresses !== false && !hasCompleteAddress) {
          continue;
        }
        const personName = [c.first_name, c.last_name].filter(Boolean).join(' ').trim();
        let line1 = c.organization_name || personName || 'Community Contact';
        let line2 = '';
        if (nameFormat === 'full_name') {
          line1 = personName || c.organization_name || 'Community Contact';
          if (personName && c.organization_name) line2 = c.organization_name;
        } else if (c.organization_name && personName) {
          line1 = c.organization_name;
          line2 = `Attn: ${personName}${c.title ? `, ${c.title}` : ''}`;
        }
        recipients.push({
          key: `community-${c.id}`,
          source: 'community',
          sourceId: c.id,
          recipientLine1: line1,
          recipientLine2: line2,
          addressLine1: c.address_line1,
          addressLine2: c.address_line2,
          city: c.city,
          state: c.state,
          postalCode: c.postal_code,
          country: c.country,
          category: c.category,
          hasCompleteAddress,
        });
      }
    }

    return recipients;
  }

  // ==================== COMMUNITY DIRECTORY ====================

  private formatCommunityRow(row: Record<string, unknown>): CommunityContact {
    const orgName = String(row.organization_name || '').trim();
    const personName = [row.first_name, row.last_name]
      .map((s) => String(s || '').trim())
      .filter(Boolean)
      .join(' ');
    const displayName =
      orgName && personName
        ? `${orgName} (${personName})`
        : orgName || personName || `Contact #${row.id}`;
    return {
      id: Number(row.id),
      organization_name: orgName,
      first_name: String(row.first_name || ''),
      last_name: String(row.last_name || ''),
      title: String(row.title || ''),
      email: String(row.email || ''),
      phone: String(row.phone || ''),
      address_line1: String(row.address_line1 || ''),
      address_line2: String(row.address_line2 || ''),
      city: String(row.city || ''),
      state: String(row.state || ''),
      postal_code: String(row.postal_code || ''),
      country: String(row.country || 'USA'),
      category: (String(row.category || 'Chamber Member') as CommunityCategory),
      opt_in_email: Boolean(row.opt_in_email),
      opt_in_mail: Boolean(row.opt_in_mail),
      status: (String(row.status || 'Active') as CommunityStatus),
      tags: String(row.tags || ''),
      notes: String(row.notes || ''),
      created_at: String(row.created_at || ''),
      updated_at: String(row.updated_at || ''),
      display_name: displayName,
    };
  }

  public listCommunityContacts(filters?: {
    search?: string;
    category?: string;
    status?: string;
  }): CommunityContact[] {
    const clauses: string[] = [];
    const params: (string | number)[] = [];
    if (filters?.category && filters.category !== 'All') {
      clauses.push('category = ?');
      params.push(filters.category);
    }
    if (filters?.status && filters.status !== 'All') {
      clauses.push('status = ?');
      params.push(filters.status);
    }
    if (filters?.search?.trim()) {
      const q = `%${filters.search.trim().toLowerCase()}%`;
      clauses.push(
        '(LOWER(organization_name) LIKE ? OR LOWER(first_name) LIKE ? OR LOWER(last_name) LIKE ? OR LOWER(email) LIKE ? OR LOWER(city) LIKE ? OR LOWER(tags) LIKE ?)'
      );
      params.push(q, q, q, q, q, q);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db
      .prepare(
        `SELECT * FROM community_contacts ${where} ORDER BY LOWER(COALESCE(NULLIF(organization_name,''), last_name, first_name)), id`
      )
      .all(...params) as Array<Record<string, unknown>>;
    return rows.map((r) => this.formatCommunityRow(r));
  }

  public getCommunityContact(id: number): CommunityContact {
    const row = this.db
      .prepare('SELECT * FROM community_contacts WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    if (!row) {
      throw new Error(`Community contact #${id} not found.`);
    }
    return this.formatCommunityRow(row);
  }

  public createCommunityContact(input: CommunityContactInput): CommunityContact {
    const res = this.db
      .prepare(
        `INSERT INTO community_contacts (
          organization_name, first_name, last_name, title, email, phone,
          address_line1, address_line2, city, state, postal_code, country,
          category, opt_in_email, opt_in_mail, status, tags, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.organization_name || '',
        input.first_name || '',
        input.last_name || '',
        input.title || '',
        input.email || '',
        input.phone || '',
        input.address_line1 || '',
        input.address_line2 || '',
        input.city || '',
        input.state || '',
        input.postal_code || '',
        input.country || 'USA',
        input.category || 'Chamber Member',
        input.opt_in_email ? 1 : 0,
        input.opt_in_mail ? 1 : 0,
        input.status || 'Active',
        input.tags || '',
        input.notes || ''
      );
    return this.getCommunityContact(Number(res.lastInsertRowid));
  }

  public updateCommunityContact(
    id: number,
    input: Partial<CommunityContactInput>
  ): CommunityContact {
    const existing = this.getCommunityContact(id);
    const merged: CommunityContactInput = { ...existing, ...input };
    this.db
      .prepare(
        `UPDATE community_contacts SET
          organization_name = ?, first_name = ?, last_name = ?, title = ?, email = ?, phone = ?,
          address_line1 = ?, address_line2 = ?, city = ?, state = ?, postal_code = ?, country = ?,
          category = ?, opt_in_email = ?, opt_in_mail = ?, status = ?, tags = ?, notes = ?,
          updated_at = datetime('now')
        WHERE id = ?`
      )
      .run(
        merged.organization_name || '',
        merged.first_name || '',
        merged.last_name || '',
        merged.title || '',
        merged.email || '',
        merged.phone || '',
        merged.address_line1 || '',
        merged.address_line2 || '',
        merged.city || '',
        merged.state || '',
        merged.postal_code || '',
        merged.country || 'USA',
        merged.category || 'Chamber Member',
        merged.opt_in_email ? 1 : 0,
        merged.opt_in_mail ? 1 : 0,
        merged.status || 'Active',
        merged.tags || '',
        merged.notes || '',
        id
      );
    return this.getCommunityContact(id);
  }

  public deleteCommunityContact(id: number): void {
    this.db.prepare('DELETE FROM community_contacts WHERE id = ?').run(id);
  }

  public promoteCommunityContactToDonor(id: number): Donor {
    const c = this.getCommunityContact(id);
    const isOrg = Boolean(c.organization_name.trim());
    return this.createDonor({
      donor_type: isOrg ? 'Business' : 'Individual',
      title: '',
      first_name: c.first_name,
      last_name: c.last_name,
      organization_name: c.organization_name,
      envelope_name: '',
      salutation: '',
      email: c.email,
      phone: c.phone,
      alt_phone: '',
      preferred_contact: c.email ? 'Email' : 'Mail',
      address_line1: c.address_line1,
      address_line2: c.address_line2,
      city: c.city,
      state: c.state,
      postal_code: c.postal_code,
      country: c.country || 'USA',
      opt_in_mail: c.opt_in_mail,
      opt_in_email: c.opt_in_email,
      is_anonymous_default: false,
      employer: c.organization_name,
      matching_gift_eligible: false,
      donor_tier: 'Standard',
      tags: [c.category, c.tags].filter(Boolean).join(', '),
      status: 'Active',
      notes: c.notes ? `Promoted from Community Directory (${c.category}). ${c.notes}` : `Promoted from Community Directory (${c.category}).`,
    });
  }

  public importCommunityContactsCsv(
    csvContent: string,
    columnMapping?: Record<string, string>
  ): ImportSummary {
    const records = parseCsvString(csvContent);
    let communityContactsImported = 0;
    let skipped = 0;

    const getVal = (row: Record<string, string>, keys: string[]): string => {
      for (const k of keys) {
        if (row[k] !== undefined && row[k].trim() !== '') return row[k].trim();
      }
      return '';
    };

    this.db.exec('BEGIN TRANSACTION');
    try {
      for (const rawRow of records) {
        const row = columnMapping ? applyColumnMappingToRow(rawRow, columnMapping) : rawRow;
        const orgName = getVal(row, ['organization_name', 'company_name', 'company', 'business', 'entity', 'organization']);
        const firstName = getVal(row, ['first_name', 'firstname', 'first']);
        const lastName = getVal(row, ['last_name', 'lastname', 'last']);
        const contactFull = getVal(row, ['contact', 'contact_name', 'name', 'full_name']);
        const email = getVal(row, ['email', 'email_address', 'e-mail']);

        let fName = firstName;
        let lName = lastName;
        if (!fName && !lName && contactFull) {
          const parts = contactFull.split(/\s+/);
          fName = parts[0] || '';
          lName = parts.slice(1).join(' ');
        }

        if (!orgName && !fName && !lName && !email) {
          skipped++;
          continue;
        }

        const catRaw = getVal(row, ['category', 'type', 'group', 'list']);
        const validCategories: CommunityCategory[] = [
          'Chamber Member',
          'Business Partner',
          'Civic / Government',
          'Media / Press',
          'Newsletter Subscriber',
          'Volunteer / Supporter',
          'Other',
        ];
        const category =
          validCategories.find((vc) => vc.toLowerCase() === catRaw.toLowerCase()) ||
          'Chamber Member';

        const optEmailRaw = getVal(row, ['opt_in_email', 'email_opt_in', 'newsletter']).toLowerCase();
        const optMailRaw = getVal(row, ['opt_in_mail', 'mail_opt_in']).toLowerCase();
        const statusRaw = getVal(row, ['status']).toLowerCase();
        const status: CommunityStatus =
          statusRaw === 'unsubscribed'
            ? 'Unsubscribed'
            : statusRaw === 'inactive'
              ? 'Inactive'
              : 'Active';

        this.createCommunityContact({
          organization_name: orgName,
          first_name: fName,
          last_name: lName,
          title: getVal(row, ['title', 'role', 'position']),
          email,
          phone: getVal(row, ['phone', 'telephone', 'mobile']),
          address_line1: getVal(row, ['address_line1', 'address', 'street', 'address1']),
          address_line2: getVal(row, ['address_line2', 'address2', 'suite']),
          city: getVal(row, ['city', 'town']),
          state: getVal(row, ['state', 'province', 'st']),
          postal_code: getVal(row, ['postal_code', 'zip', 'zipcode', 'postal']),
          country: getVal(row, ['country']) || 'USA',
          category,
          opt_in_email: optEmailRaw !== 'false' && optEmailRaw !== '0' && optEmailRaw !== 'no',
          opt_in_mail: optMailRaw !== 'false' && optMailRaw !== '0' && optMailRaw !== 'no',
          status,
          tags: getVal(row, ['tags', 'tag']),
          notes: getVal(row, ['notes', 'note', 'comments']),
        });
        communityContactsImported++;
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return {
      donorsImported: 0,
      donationsImported: 0,
      grantorsImported: 0,
      grantsImported: 0,
      fundsImported: 0,
      communityContactsImported,
      skipped,
    };
  }

  // ==================== BACKUP, RESTORE & UTILITIES ====================

  public backupTo(destinationPath: string): void {
    fs.mkdirSync(path.dirname(destinationPath), { recursive: true });
    if (fs.existsSync(destinationPath)) {
      fs.unlinkSync(destinationPath);
    }
    const escaped = destinationPath.replace(/'/g, "''");
    this.db.exec(`VACUUM INTO '${escaped}'`);
  }

  public restoreFrom(sourcePath: string): void {
    if (!fs.existsSync(sourcePath)) {
      throw new Error(`Backup file not found: ${sourcePath}`);
    }
    // Validate that sourcePath is a valid SQLite DonorBuilder database
    const checkDb = new DatabaseSync(sourcePath, { open: true });
    try {
      const tbl = checkDb
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='donors'")
        .get() as { name?: string } | undefined;
      if (!tbl?.name) {
        throw new Error('Selected file is not a valid DonorBuilder database.');
      }
    } finally {
      checkDb.close();
    }

    if (this.dbPath === ':memory:') {
      throw new Error('Cannot overwrite in-memory database via file copy.');
    }

    this.close();
    // Remove WAL/SHM files before copying restored database
    for (const suffix of ['', '-wal', '-shm']) {
      const target = `${this.dbPath}${suffix}`;
      if (suffix && fs.existsSync(target)) {
        fs.unlinkSync(target);
      }
    }
    fs.copyFileSync(sourcePath, this.dbPath);
    this.openConnection();
  }

  // ==================== ADMINISTRATOR SECURITY & ZERO-OUT ====================

  public static readonly DEFAULT_ADMIN_PASSPHRASE = 'admin';

  private getAdminSecurityValue(key: string): string | undefined {
    const row = this.db
      .prepare('SELECT value FROM admin_security WHERE key = ?')
      .get(key) as { value?: string } | undefined;
    return row?.value;
  }

  private upsertAdminSecurity(key: string, value: string): void {
    this.db
      .prepare(
        'INSERT INTO admin_security (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      )
      .run(key, value);
  }

  private deleteAdminSecurity(key: string): void {
    this.db.prepare('DELETE FROM admin_security WHERE key = ?').run(key);
  }

  private hashSecret(secret: string, salt?: string): { salt: string; hash: string } {
    const s = salt || crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(secret, s, 64).toString('hex');
    return { salt: s, hash };
  }

  private verifySecret(candidate: string, expectedHash: string, salt: string): boolean {
    if (!candidate || !expectedHash || !salt) return false;
    const candidateBuf = crypto.scryptSync(candidate, salt, 64);
    const expectedBuf = Buffer.from(expectedHash, 'hex');
    if (candidateBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(candidateBuf, expectedBuf);
  }

  private ensureDefaultAdminUser(): void {
    if (this.getAllStoredUsers().length > 0) return;

    // Seed initial "admin" user, inheriting existing admin_passphrase_hash if present
    let salt = this.getAdminSecurityValue('admin_passphrase_salt')?.trim();
    let hash = this.getAdminSecurityValue('admin_passphrase_hash')?.trim();
    if (hash && hash.includes(':')) {
      const parts = hash.split(':');
      if (parts.length === 2 && parts[0] && parts[1]) {
        if (!salt) salt = parts[0].trim();
        hash = parts[1].trim();
      }
    }
    if (!salt || !hash) {
      const generated = this.hashSecret(DonorDatabase.DEFAULT_ADMIN_PASSPHRASE);
      salt = generated.salt;
      hash = generated.hash;
    }
    const now = new Date().toISOString();
    this.saveStoredUser({
      username: 'admin',
      display_name: 'Administrator',
      role: 'admin',
      active: true,
      salt,
      hash,
      created_at: now,
      updated_at: now,
    });
  }

  private syncAdminUserCredential(salt: string, hash: string): void {
    const existing = this.getStoredUser('admin');
    const now = new Date().toISOString();
    this.saveStoredUser({
      username: 'admin',
      display_name: existing?.display_name || 'Administrator',
      role: 'admin',
      active: true,
      salt,
      hash,
      created_at: existing?.created_at || now,
      updated_at: now,
    });
  }

  public isCustomAdminPassphraseSet(): boolean {
    const usingDefault = this.getAdminSecurityValue('admin_using_default');
    if (usingDefault === '1') return false;
    if (usingDefault === '0') return true;
    const hash = this.getAdminSecurityValue('admin_passphrase_hash');
    return Boolean(hash && hash.includes(':'));
  }

  public isAdminPassphraseSet(): boolean {
    return true;
  }

  public getAdminStatus(): AdminStatus {
    const org = this.getOrgSettings();
    const hasCustom = this.isCustomAdminPassphraseSet();
    return {
      passphraseConfigured: true,
      usingDefaultPassphrase: !hasCustom,
      isDatabaseEmpty: this.isDatabaseEmpty(),
      orgInitialized: Boolean(org.org_initialized),
    };
  }

  public setupAdminPassphrase(passphrase: string): void {
    const clean = (passphrase || '').trim();
    if (clean.length < 4) {
      throw new Error('Administrator password must be at least 4 characters.');
    }
    const { salt, hash } = this.hashSecret(clean);
    this.upsertAdminSecurity('admin_passphrase_hash', `${salt}:${hash}`);
    this.upsertAdminSecurity(
      'admin_using_default',
      clean === DonorDatabase.DEFAULT_ADMIN_PASSPHRASE ? '1' : '0'
    );
    this.syncAdminUserCredential(salt, hash);
  }

  public verifyAdminPassphrase(passphrase: string, actorUsername?: string): boolean {
    const candidate = (passphrase || '').trim();
    if (!candidate) return false;
    if (actorUsername) {
      const actor = this.authenticateUser(actorUsername, candidate);
      if (actor && actor.role === 'admin') return true;
    }
    const storedHash = this.getAdminSecurityValue('admin_passphrase_hash')?.trim();
    if (!storedHash) {
      return candidate === DonorDatabase.DEFAULT_ADMIN_PASSPHRASE;
    }
    if (storedHash.includes(':')) {
      return verifyPassphraseHash(candidate, storedHash);
    }
    const salt = this.getAdminSecurityValue('admin_passphrase_salt')?.trim();
    if (!salt) return false;
    return this.verifySecret(candidate, storedHash, salt);
  }

  public changeAdminPassphrase(currentPassphrase: string, newPassphrase: string): void {
    if (!this.verifyAdminPassphrase(currentPassphrase)) {
      throw new Error('Current Administrator password is incorrect.');
    }
    const cleanNew = (newPassphrase || '').trim();
    if (cleanNew.length < 4) {
      throw new Error('New Administrator password must be at least 4 characters.');
    }
    const { salt, hash } = this.hashSecret(cleanNew);
    this.upsertAdminSecurity('admin_passphrase_hash', `${salt}:${hash}`);
    this.upsertAdminSecurity(
      'admin_using_default',
      cleanNew === DonorDatabase.DEFAULT_ADMIN_PASSPHRASE ? '1' : '0'
    );
    this.syncAdminUserCredential(salt, hash);
  }

  /**
   * Strictly Admin-only factory reset: completely zeros out all records, funds,
   * auto-increment sequences, and organization identity so the app re-opens
   * as a 100% empty database ready for a new organization or data import.
   */
  public zeroOutForNewOrganization(
    adminPassphrase: string,
    resetAdminPassphrase = false,
    actorUsername?: string
  ): AdminStatus {
    if (!this.verifyAdminPassphrase(adminPassphrase, actorUsername)) {
      throw new Error('Invalid Administrator passphrase. Zero-out aborted.');
    }

    this.db.exec('BEGIN TRANSACTION');
    try {
      this.db.exec(`
        DELETE FROM grant_payments;
        DELETE FROM grant_applications;
        DELETE FROM grantors;
        DELETE FROM donations;
        DELETE FROM donors;
        DELETE FROM funds;
        DELETE FROM community_contacts;
        DELETE FROM org_settings;
        DELETE FROM sqlite_sequence WHERE name IN (
          'grant_payments', 'grant_applications', 'grantors', 'donations', 'donors', 'funds', 'community_contacts'
        );
      `);
      if (resetAdminPassphrase) {
        this.db.exec(
          "DELETE FROM admin_security WHERE key IN ('admin_passphrase_hash', 'admin_passphrase_salt', 'admin_using_default');"
        );
        const { salt, hash } = this.hashSecret(DonorDatabase.DEFAULT_ADMIN_PASSPHRASE);
        this.syncAdminUserCredential(salt, hash);
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    this.initializeSchema();
    // Physically reclaim free pages from disk
    this.db.exec('VACUUM;');
    return this.getAdminStatus();
  }

  // ==================== USER ACCOUNTS & ROLE-BASED ACCESS ====================

  private normalizeUsername(username: string): string {
    return (username || '').trim().toLowerCase();
  }

  private getStoredUser(username: string): {
    username: string;
    display_name: string;
    role: UserRole;
    active: boolean;
    salt: string;
    hash: string;
    created_at: string;
    updated_at: string;
  } | null {
    const norm = this.normalizeUsername(username);
    if (!norm) return null;
    const raw = this.getAdminSecurityValue(`user:${norm}`);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      return {
        username: norm,
        display_name: String(parsed.display_name || norm),
        role: parsed.role === 'admin' ? 'admin' : 'user',
        active: parsed.active !== false,
        salt: String(parsed.salt || ''),
        hash: String(parsed.hash || ''),
        created_at: String(parsed.created_at || ''),
        updated_at: String(parsed.updated_at || ''),
      };
    } catch {
      return null;
    }
  }

  private getAllStoredUsers(): Array<{
    username: string;
    display_name: string;
    role: UserRole;
    active: boolean;
    salt: string;
    hash: string;
    created_at: string;
    updated_at: string;
  }> {
    const rows = this.db
      .prepare("SELECT key FROM admin_security WHERE key LIKE 'user:%'")
      .all() as Array<{ key: string }>;
    const users: Array<{
      username: string;
      display_name: string;
      role: UserRole;
      active: boolean;
      salt: string;
      hash: string;
      created_at: string;
      updated_at: string;
    }> = [];
    for (const row of rows) {
      const uname = row.key.slice('user:'.length);
      const u = this.getStoredUser(uname);
      if (u) users.push(u);
    }
    return users;
  }

  private saveStoredUser(record: {
    username: string;
    display_name: string;
    role: UserRole;
    active: boolean;
    salt: string;
    hash: string;
    created_at: string;
    updated_at: string;
  }): void {
    const norm = this.normalizeUsername(record.username);
    this.upsertAdminSecurity(`user:${norm}`, JSON.stringify({ ...record, username: norm }));
  }

  private toPublicUser(record: {
    username: string;
    display_name: string;
    role: UserRole;
    active: boolean;
    created_at: string;
    updated_at: string;
  }): AppUser {
    return {
      username: record.username,
      display_name: record.display_name,
      role: record.role,
      active: record.active,
      created_at: record.created_at,
      updated_at: record.updated_at,
    };
  }

  public listUsers(): AppUser[] {
    return this.getAllStoredUsers()
      .map((u) => this.toPublicUser(u))
      .sort((a, b) => {
        if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
        return a.username.localeCompare(b.username);
      });
  }

  public authenticateUser(username: string, password: string): AppUser | null {
    const user = this.getStoredUser(username);
    if (!user || !user.active) return null;
    const candidate = (password || '').trim();
    if (!this.verifySecret(candidate, user.hash, user.salt)) return null;
    return this.toPublicUser(user);
  }

  public createUser(input: CreateUserInput): AppUser {
    const username = this.normalizeUsername(input.username);
    if (!/^[a-z0-9._-]{2,32}$/.test(username)) {
      throw new Error('Username must be 2-32 characters (letters, numbers, ., _, -).');
    }
    if (this.getStoredUser(username)) {
      throw new Error(`User "${username}" already exists.`);
    }
    const displayName = (input.display_name || '').trim() || username;
    const cleanPass = (input.password || '').trim();
    if (cleanPass.length < 4) {
      throw new Error('Password must be at least 4 characters long.');
    }
    const role: UserRole = input.role === 'admin' ? 'admin' : 'user';
    const { salt, hash } = this.hashSecret(cleanPass);
    const now = new Date().toISOString();
    const record = {
      username,
      display_name: displayName,
      role,
      active: true,
      salt,
      hash,
      created_at: now,
      updated_at: now,
    };
    this.saveStoredUser(record);
    return this.toPublicUser(record);
  }

  public updateUser(
    username: string,
    updates: { display_name?: string; role?: UserRole; active?: boolean; password?: string }
  ): AppUser {
    const existing = this.getStoredUser(username);
    if (!existing) {
      throw new Error(`User "${username}" not found.`);
    }
    const nextRole: UserRole =
      updates.role !== undefined ? (updates.role === 'admin' ? 'admin' : 'user') : existing.role;
    const nextActive = updates.active !== undefined ? Boolean(updates.active) : existing.active;

    if (existing.role === 'admin' && existing.active && (nextRole !== 'admin' || !nextActive)) {
      const activeAdmins = this.getAllStoredUsers().filter((u) => u.role === 'admin' && u.active);
      if (activeAdmins.length <= 1) {
        throw new Error('Cannot remove or deactivate the last active administrator.');
      }
    }

    let salt = existing.salt;
    let hash = existing.hash;
    if (updates.password !== undefined && updates.password.trim().length > 0) {
      const cleanPass = updates.password.trim();
      if (cleanPass.length < 4) {
        throw new Error('Password must be at least 4 characters long.');
      }
      const next = this.hashSecret(cleanPass);
      salt = next.salt;
      hash = next.hash;
      if (existing.username === 'admin') {
        this.upsertAdminSecurity('admin_passphrase_hash', `${salt}:${hash}`);
        this.upsertAdminSecurity(
          'admin_using_default',
          cleanPass === DonorDatabase.DEFAULT_ADMIN_PASSPHRASE ? '1' : '0'
        );
      }
    }

    const updated = {
      ...existing,
      display_name:
        updates.display_name !== undefined
          ? updates.display_name.trim() || existing.username
          : existing.display_name,
      role: nextRole,
      active: nextActive,
      salt,
      hash,
      updated_at: new Date().toISOString(),
    };
    this.saveStoredUser(updated);
    return this.toPublicUser(updated);
  }

  public changeOwnPassword(
    username: string,
    currentPassword: string,
    newPassword: string
  ): void {
    const existing = this.getStoredUser(username);
    if (!existing || !existing.active) {
      throw new Error('User not found or inactive.');
    }
    if (!this.verifySecret((currentPassword || '').trim(), existing.hash, existing.salt)) {
      throw new Error('Current password is incorrect.');
    }
    this.updateUser(username, { password: newPassword });
  }

  public deleteUser(username: string): void {
    const norm = this.normalizeUsername(username);
    const existing = this.getStoredUser(norm);
    if (!existing) return;
    if (existing.role === 'admin' && existing.active) {
      const activeAdmins = this.getAllStoredUsers().filter((u) => u.role === 'admin' && u.active);
      if (activeAdmins.length <= 1) {
        throw new Error('Cannot delete the last active administrator.');
      }
    }
    this.deleteAdminSecurity(`user:${norm}`);
  }

  /**
   * Strictly Admin-only partial zero-out: clears all donor and donation records
   * while leaving Community Directory, Grantors, Grants, Funds, and Org Settings intact.
   */
  public zeroOutDonorData(
    adminPassphrase: string,
    actorUsername?: string,
    skipPassphraseCheck = false
  ): {
    deletedDonors: number;
    deletedDonations: number;
    counts: ReturnType<DonorDatabase['getRecordCounts']>;
  } {
    if (!skipPassphraseCheck && !this.verifyAdminPassphrase(adminPassphrase, actorUsername)) {
      throw new Error('Invalid Administrator passphrase. Zero-out aborted.');
    }

    const before = this.getRecordCounts();
    this.db.exec('BEGIN TRANSACTION');
    try {
      this.db.exec(`
        DELETE FROM donations;
        DELETE FROM donors;
        DELETE FROM sqlite_sequence WHERE name IN ('donations', 'donors');
        INSERT INTO org_settings (key, value) VALUES ('org_initialized', '1')
          ON CONFLICT(key) DO UPDATE SET value = '1';
      `);
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    this.db.exec('VACUUM;');
    return {
      deletedDonors: before.donors,
      deletedDonations: before.donations,
      counts: this.getRecordCounts(),
    };
  }

  /**
   * Strictly Admin-only partial zero-out: clears all Community Directory contacts
   * while leaving Donors, Donations, Grantors, Grants, Funds, and Org Settings intact.
   */
  public zeroOutCommunityData(
    adminPassphrase: string,
    actorUsername?: string,
    skipPassphraseCheck = false
  ): {
    deletedCommunityContacts: number;
    counts: ReturnType<DonorDatabase['getRecordCounts']>;
  } {
    if (!skipPassphraseCheck && !this.verifyAdminPassphrase(adminPassphrase, actorUsername)) {
      throw new Error('Invalid Administrator passphrase. Zero-out aborted.');
    }

    const before = this.getRecordCounts();
    this.db.exec('BEGIN TRANSACTION');
    try {
      this.db.exec(`
        DELETE FROM community_contacts;
        DELETE FROM sqlite_sequence WHERE name = 'community_contacts';
        INSERT INTO org_settings (key, value) VALUES ('org_initialized', '1')
          ON CONFLICT(key) DO UPDATE SET value = '1';
      `);
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    this.db.exec('VACUUM;');
    return {
      deletedCommunityContacts: before.communityContacts,
      counts: this.getRecordCounts(),
    };
  }

  public clearAllRecords(): void {
    this.db.exec(`
      BEGIN TRANSACTION;
      DELETE FROM grant_payments;
      DELETE FROM grant_applications;
      DELETE FROM grantors;
      DELETE FROM donations;
      DELETE FROM donors;
      DELETE FROM funds;
      DELETE FROM community_contacts;
      DELETE FROM org_settings;
      DELETE FROM sqlite_sequence WHERE name IN (
        'grant_payments', 'grant_applications', 'grantors', 'donations', 'donors', 'funds', 'community_contacts'
      );
      COMMIT;
    `);
    this.initializeSchema();
  }

  // ==================== MULTI-TABLE CSV & JSON ARCHIVE IMPORTS ====================

  public importDonationsCsv(
    csvContent: string,
    columnMapping?: Record<string, string>
  ): ImportSummary {
    const records = parseCsvString(csvContent);
    let donorsImported = 0;
    let donationsImported = 0;
    let fundsImported = 0;
    let skipped = 0;

    const findOrMakeFund = (fundNameRaw: string): number | null => {
      const name = (fundNameRaw || '').trim();
      if (!name) return null;
      const existing = this.listFunds().find(
        (f) => f.name.toLowerCase() === name.toLowerCase()
      );
      if (existing) return existing.id;
      const created = this.createFund({
        name,
        code: '',
        description: 'Imported from CSV',
        goal_amount: 0,
        is_restricted: false,
        is_active: true,
      });
      fundsImported++;
      return created.id;
    };

    this.db.exec('BEGIN TRANSACTION');
    try {
      for (const rawRow of records) {
        const r = columnMapping ? applyColumnMappingToRow(rawRow, columnMapping) : rawRow;
        const rawAmount = (r.amount || r.gift_amount || r.donation_amount || '')
          .replace(/[$,\s]/g, '')
          .trim();
        const amount = Number(rawAmount);
        if (!rawAmount || isNaN(amount) || amount < 0) {
          skipped++;
          continue;
        }

        const parsedDonor = parseSmartDonorCsvRow(r);
        if (!parsedDonor) {
          skipped++;
          continue;
        }

        const allDonors = this.listDonors({ status: 'All' });
        let matchedDonor = parsedDonor.email
          ? allDonors.find(
            (d) => d.email.toLowerCase() === parsedDonor.email.toLowerCase()
          )
          : undefined;
        if (!matchedDonor) {
          const targetDisplay = computeDonorDisplayName(parsedDonor);
          matchedDonor = allDonors.find(
            (d) => (d.display_name || '').toLowerCase() === targetDisplay.toLowerCase()
          );
        }

        if (!matchedDonor) {
          matchedDonor = this.createDonor({
            donor_type: parsedDonor.donor_type,
            title: parsedDonor.title,
            first_name: parsedDonor.first_name,
            last_name: parsedDonor.last_name,
            organization_name: parsedDonor.organization_name,
            envelope_name: parsedDonor.envelope_name,
            salutation: parsedDonor.salutation,
            email: parsedDonor.email,
            phone: parsedDonor.phone,
            alt_phone: parsedDonor.alt_phone,
            preferred_contact: parsedDonor.preferred_contact,
            address_line1: parsedDonor.address_line1,
            address_line2: parsedDonor.address_line2,
            city: parsedDonor.city,
            state: parsedDonor.state,
            postal_code: parsedDonor.postal_code,
            country: parsedDonor.country,
            opt_in_mail: parsedDonor.opt_in_mail,
            opt_in_email: parsedDonor.opt_in_email,
            is_anonymous_default: false,
            employer: parsedDonor.employer,
            matching_gift_eligible: false,
            donor_tier: parsedDonor.donor_tier,
            tags: parsedDonor.tags,
            status: 'Active',
            notes: parsedDonor.notes,
          });
          donorsImported++;
        }

        const fundId = findOrMakeFund(r.fund || r.fund_name || '');
        const dateStr =
          (r.donation_date || r.date || '').trim() || new Date().toISOString().slice(0, 10);
        const tyRaw = (r.thank_you_status || r.thank_you || '').trim().toLowerCase();
        const tyStatus =
          tyRaw === 'sent' || tyRaw === 'yes' || tyRaw === 'true'
            ? 'Sent'
            : tyRaw === 'not required'
              ? 'Not Required'
              : 'Pending';

        this.createDonation({
          donor_id: matchedDonor.id,
          fund_id: fundId,
          donation_date: dateStr,
          amount,
          tax_deductible_amount: Number(
            (r.tax_deductible || r.tax_deductible_amount || String(amount)).replace(/[$,\s]/g, '')
          ),
          payment_method:
            (r.payment_method as Donation['payment_method']) || 'Check',
          reference_number: r.reference_number || r.reference__ || r.check_number || '',
          donation_type: (r.donation_type || r.type || 'One-Time') as Donation['donation_type'],
          campaign_name: r.campaign || r.campaign_name || '',
          is_anonymous: false,
          goods_services_provided: false,
          goods_services_description: '',
          goods_services_value: 0,
          in_kind_description: '',
          tribute_type: '',
          tribute_name: '',
          thank_you_status: tyStatus,
          thank_you_sent_date: r.thank_you_sent_date || (tyStatus === 'Sent' ? dateStr : ''),
          thank_you_method: (r.thank_you_method as Donation['thank_you_method']) || '',
          thank_you_sent_by: r.thank_you_sent_by || '',
          receipt_number: r.receipt_number || r.receipt__ || '',
          notes: r.notes || '',
        });
        donationsImported++;
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return {
      donorsImported,
      donationsImported,
      grantorsImported: 0,
      grantsImported: 0,
      fundsImported,
      skipped,
    };
  }

  public importGrantsCsv(
    csvContent: string,
    columnMapping?: Record<string, string>
  ): ImportSummary {
    const records = parseCsvString(csvContent);
    let grantorsImported = 0;
    let grantsImported = 0;
    let communityContactsImported = 0;
    let fundsImported = 0;
    let skipped = 0;

    this.db.exec('BEGIN TRANSACTION');
    try {
      for (const rawRow of records) {
        const r = columnMapping ? applyColumnMappingToRow(rawRow, columnMapping) : rawRow;
        const grantorOrg = (
          r.grantor ||
          r.grantor_name ||
          r.organization_name ||
          r.funder ||
          ''
        ).trim();
        if (!grantorOrg) {
          skipped++;
          continue;
        }

        let grantor = this.listGrantors().find(
          (g) => g.organization_name.toLowerCase() === grantorOrg.toLowerCase()
        );
        if (!grantor) {
          grantor = this.createGrantor({
            organization_name: grantorOrg,
            grantor_type:
              (r.grantor_type as Grantor['grantor_type']) || 'Private Foundation',
            contact_name: r.contact_name || '',
            contact_title: r.contact_title || '',
            email: r.email || '',
            phone: r.phone || '',
            website: r.website || '',
            portal_url: r.portal_url || '',
            ein: r.ein || '',
            address_line1: r.address_line1 || '',
            address_line2: r.address_line2 || '',
            city: r.city || '',
            state: r.state || '',
            postal_code: r.postal_code || '',
            country: r.country || 'USA',
            typical_grant_min: Number(r.typical_grant_min || 0),
            typical_grant_max: Number(r.typical_grant_max || 0),
            focus_areas: r.focus_areas || '',
            application_guidelines: r.application_guidelines || '',
            relationship_status: 'Active Partner',
            notes: r.notes || '',
          });
          grantorsImported++;
        }

        const grantTitle = (r.grant_title || r.title || r.proposal_title || '').trim();
        if (grantTitle) {
          let fundId: number | null = null;
          const fundName = (r.fund || r.fund_name || '').trim();
          if (fundName) {
            const existingFund = this.listFunds().find(
              (f) => f.name.toLowerCase() === fundName.toLowerCase()
            );
            if (existingFund) {
              fundId = existingFund.id;
            } else {
              const newFund = this.createFund({
                name: fundName,
                code: '',
                description: 'Imported from Grants CSV',
                goal_amount: 0,
                is_restricted: true,
                is_active: true,
              });
              fundId = newFund.id;
              fundsImported++;
            }
          }

          const cleanMoney = (val?: string) =>
            Number((val || '0').replace(/[$,\s]/g, '')) || 0;

          const app = this.createGrantApplication({
            grantor_id: grantor.id,
            fund_id: fundId,
            grant_title: grantTitle,
            grant_number: r.grant_number || r.grant__ || '',
            program_area: r.program_area || '',
            status: (r.status as GrantStatus) || 'Submitted',
            loi_due_date: r.loi_due_date || '',
            application_deadline: r.application_deadline || r.deadline || '',
            submitted_date: r.submitted_date || '',
            decision_date: r.decision_date || '',
            project_start_date: r.project_start_date || '',
            project_end_date: r.project_end_date || '',
            next_report_due_date: r.next_report_due_date || '',
            amount_requested: cleanMoney(r.amount_requested || r.requested),
            amount_awarded: cleanMoney(r.amount_awarded || r.awarded),
            match_required: cleanMoney(r.match_required),
            lead_writer: r.lead_writer || '',
            restrictions: r.restrictions || '',
            reporting_requirements: r.reporting_requirements || '',
            acknowledgment_sent: false,
            acknowledgment_date: '',
            notes: r.notes || '',
          });
          grantsImported++;

          const receivedAmt = cleanMoney(r.amount_received || r.received);
          if (receivedAmt > 0) {
            this.createGrantPayment({
              grant_id: app.id,
              payment_date:
                r.payment_date ||
                r.decision_date ||
                new Date().toISOString().slice(0, 10),
              amount: receivedAmt,
              payment_method: 'Check / Transfer',
              reference_number: r.grant_number || '',
              thank_you_sent: true,
              thank_you_date: '',
              notes: 'Imported grant disbursement',
            });
          }
        }
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return {
      donorsImported: 0,
      donationsImported: 0,
      grantorsImported,
      grantsImported,
      fundsImported,
      skipped,
    };
  }

  public importMappedCsv(
    target: CsvImportTarget,
    csvContent: string,
    columnMapping?: Record<string, string>
  ): ImportSummary {
    if (target === 'donors') {
      const res = this.importDonorsCsv(csvContent, columnMapping);
      return {
        donorsImported: res.imported,
        donationsImported: 0,
        grantorsImported: 0,
        grantsImported: 0,
        fundsImported: 0,
        communityContactsImported: 0,
        skipped: res.skipped,
        detectedHeaders: res.detectedHeaders,
      };
    }
    if (target === 'community') {
      return this.importCommunityContactsCsv(csvContent, columnMapping);
    }
    if (target === 'donations') {
      return this.importDonationsCsv(csvContent, columnMapping);
    }
    return this.importGrantsCsv(csvContent, columnMapping);
  }

  public exportJsonArchive(): string {
    const payload = {
      format: 'donorbuilder-archive-v1',
      exportedAt: new Date().toISOString(),
      orgSettings: this.getOrgSettings(),
      funds: this.listFunds(),
      donors: this.listDonors({ status: 'All' }),
      donations: this.listDonations(),
      grantors: this.listGrantors(),
      grantApplications: this.listGrantApplications(),
      grantPayments: this.listGrantPayments(),
      communityContacts: this.listCommunityContacts({ status: 'All' }),
    };
    return JSON.stringify(payload, null, 2);
  }

  public overwriteFromJsonArchive(
    jsonString: string,
    adminPassphrase: string,
    actorUsername?: string,
    skipPassphraseCheck = false
  ): ImportSummary {
    if (!skipPassphraseCheck && !this.verifyAdminPassphrase(adminPassphrase, actorUsername)) {
      throw new Error('Invalid Administrator passphrase. JSON overwrite aborted.');
    }
    const parsed = JSON.parse(jsonString) as Record<string, unknown>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      (!parsed.orgSettings &&
        !Array.isArray(parsed.funds) &&
        !Array.isArray(parsed.donors) &&
        !Array.isArray(parsed.donations) &&
        !Array.isArray(parsed.grantors) &&
        !Array.isArray(parsed.grants) &&
        !Array.isArray(parsed.communityContacts))
    ) {
      throw new Error('Invalid DonorBuilder JSON archive format.');
    }
    this.clearAllRecords();
    return this.importJsonArchive(jsonString);
  }

  public importJsonArchive(jsonString: string): ImportSummary {
    const parsed = JSON.parse(jsonString) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Invalid JSON archive file.');
    }

    let fundsImported = 0;
    let donorsImported = 0;
    let donationsImported = 0;
    let grantorsImported = 0;
    let grantsImported = 0;
    let communityContactsImported = 0;

    const fundIdMap = new Map<number, number>();
    const donorIdMap = new Map<number, number>();
    const grantorIdMap = new Map<number, number>();
    const grantIdMap = new Map<number, number>();

    if (parsed.orgSettings && typeof parsed.orgSettings === 'object') {
      this.updateOrgSettings({
        ...(parsed.orgSettings as Partial<OrgSettings>),
        org_initialized: true,
      });
    }

    this.db.exec('BEGIN TRANSACTION');
    try {

      if (Array.isArray(parsed.funds)) {
        for (const f of parsed.funds as Fund[]) {
          const existing = this.listFunds().find(
            (ef) => ef.name.toLowerCase() === String(f.name || '').toLowerCase()
          );
          if (existing) {
            fundIdMap.set(f.id, existing.id);
          } else if (f.name) {
            const created = this.createFund({
              name: f.name,
              code: f.code || '',
              description: f.description || '',
              goal_amount: Number(f.goal_amount || 0),
              is_restricted: Boolean(f.is_restricted),
              is_active: f.is_active !== false,
            });
            fundIdMap.set(f.id, created.id);
            fundsImported++;
          }
        }
      }

      if (Array.isArray(parsed.donors)) {
        for (const d of parsed.donors as Donor[]) {
          const created = this.createDonor({
            donor_type: d.donor_type || 'Individual',
            title: d.title || '',
            first_name: d.first_name || '',
            last_name: d.last_name || '',
            organization_name: d.organization_name || '',
            envelope_name: d.envelope_name || '',
            salutation: d.salutation || '',
            email: d.email || '',
            phone: d.phone || '',
            alt_phone: d.alt_phone || '',
            preferred_contact: d.preferred_contact || 'Email',
            address_line1: d.address_line1 || '',
            address_line2: d.address_line2 || '',
            city: d.city || '',
            state: d.state || '',
            postal_code: d.postal_code || '',
            country: d.country || 'USA',
            opt_in_mail: d.opt_in_mail !== false,
            opt_in_email: d.opt_in_email !== false,
            is_anonymous_default: Boolean(d.is_anonymous_default),
            employer: d.employer || '',
            matching_gift_eligible: Boolean(d.matching_gift_eligible),
            donor_tier: d.donor_tier || 'Standard',
            tags: d.tags || '',
            status: d.status || 'Active',
            notes: d.notes || '',
          });
          donorIdMap.set(d.id, created.id);
          donorsImported++;
        }
      }

      if (Array.isArray(parsed.donations)) {
        for (const dn of parsed.donations as Donation[]) {
          const mappedDonorId = donorIdMap.get(dn.donor_id);
          if (!mappedDonorId) continue;
          const mappedFundId = dn.fund_id ? fundIdMap.get(dn.fund_id) ?? null : null;
          this.createDonation({
            donor_id: mappedDonorId,
            fund_id: mappedFundId,
            donation_date: dn.donation_date,
            amount: Number(dn.amount || 0),
            tax_deductible_amount: Number(dn.tax_deductible_amount ?? dn.amount ?? 0),
            payment_method: dn.payment_method || 'Check',
            reference_number: dn.reference_number || '',
            donation_type: dn.donation_type || 'One-Time',
            campaign_name: dn.campaign_name || '',
            is_anonymous: Boolean(dn.is_anonymous),
            goods_services_provided: Boolean(dn.goods_services_provided),
            goods_services_description: dn.goods_services_description || '',
            goods_services_value: Number(dn.goods_services_value || 0),
            in_kind_description: dn.in_kind_description || '',
            tribute_type: dn.tribute_type || '',
            tribute_name: dn.tribute_name || '',
            thank_you_status: dn.thank_you_status || 'Pending',
            thank_you_sent_date: dn.thank_you_sent_date || '',
            thank_you_method: dn.thank_you_method || '',
            thank_you_sent_by: dn.thank_you_sent_by || '',
            receipt_number: dn.receipt_number || '',
            notes: dn.notes || '',
          });
          donationsImported++;
        }
      }

      if (Array.isArray(parsed.grantors)) {
        for (const gr of parsed.grantors as Grantor[]) {
          const created = this.createGrantor({
            organization_name: gr.organization_name,
            grantor_type: gr.grantor_type || 'Private Foundation',
            contact_name: gr.contact_name || '',
            contact_title: gr.contact_title || '',
            email: gr.email || '',
            phone: gr.phone || '',
            website: gr.website || '',
            portal_url: gr.portal_url || '',
            ein: gr.ein || '',
            address_line1: gr.address_line1 || '',
            address_line2: gr.address_line2 || '',
            city: gr.city || '',
            state: gr.state || '',
            postal_code: gr.postal_code || '',
            country: gr.country || 'USA',
            typical_grant_min: Number(gr.typical_grant_min || 0),
            typical_grant_max: Number(gr.typical_grant_max || 0),
            focus_areas: gr.focus_areas || '',
            application_guidelines: gr.application_guidelines || '',
            relationship_status: gr.relationship_status || 'Prospect',
            notes: gr.notes || '',
          });
          grantorIdMap.set(gr.id, created.id);
          grantorsImported++;
        }
      }

      if (Array.isArray(parsed.grantApplications)) {
        for (const ga of parsed.grantApplications as GrantApplication[]) {
          const mappedGrantorId = grantorIdMap.get(ga.grantor_id);
          if (!mappedGrantorId) continue;
          const mappedFundId = ga.fund_id ? fundIdMap.get(ga.fund_id) ?? null : null;
          const created = this.createGrantApplication({
            grantor_id: mappedGrantorId,
            fund_id: mappedFundId,
            grant_title: ga.grant_title,
            grant_number: ga.grant_number || '',
            program_area: ga.program_area || '',
            status: ga.status || 'Researching',
            loi_due_date: ga.loi_due_date || '',
            application_deadline: ga.application_deadline || '',
            submitted_date: ga.submitted_date || '',
            decision_date: ga.decision_date || '',
            project_start_date: ga.project_start_date || '',
            project_end_date: ga.project_end_date || '',
            next_report_due_date: ga.next_report_due_date || '',
            amount_requested: Number(ga.amount_requested || 0),
            amount_awarded: Number(ga.amount_awarded || 0),
            match_required: Number(ga.match_required || 0),
            lead_writer: ga.lead_writer || '',
            restrictions: ga.restrictions || '',
            reporting_requirements: ga.reporting_requirements || '',
            acknowledgment_sent: Boolean(ga.acknowledgment_sent),
            acknowledgment_date: ga.acknowledgment_date || '',
            notes: ga.notes || '',
          });
          grantIdMap.set(ga.id, created.id);
          grantsImported++;
        }
      }

      if (Array.isArray(parsed.grantPayments)) {
        for (const gp of parsed.grantPayments as GrantPayment[]) {
          const mappedGrantId = grantIdMap.get(gp.grant_id);
          if (!mappedGrantId) continue;
          this.createGrantPayment({
            grant_id: mappedGrantId,
            payment_date: gp.payment_date,
            amount: Number(gp.amount || 0),
            payment_method: gp.payment_method || 'Check',
            reference_number: gp.reference_number || '',
            thank_you_sent: Boolean(gp.thank_you_sent),
            thank_you_date: gp.thank_you_date || '',
            notes: gp.notes || '',
          });
        }
      }

      if (Array.isArray(parsed.communityContacts)) {
        for (const c of parsed.communityContacts as CommunityContact[]) {
          this.createCommunityContact({
            organization_name: c.organization_name || '',
            first_name: c.first_name || '',
            last_name: c.last_name || '',
            title: c.title || '',
            email: c.email || '',
            phone: c.phone || '',
            address_line1: c.address_line1 || '',
            address_line2: c.address_line2 || '',
            city: c.city || '',
            state: c.state || '',
            postal_code: c.postal_code || '',
            country: c.country || 'USA',
            category: c.category || 'Chamber Member',
            opt_in_email: c.opt_in_email !== false,
            opt_in_mail: c.opt_in_mail !== false,
            status: c.status || 'Active',
            tags: c.tags || '',
            notes: c.notes || '',
          });
          communityContactsImported++;
        }
      }

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return {
      donorsImported,
      donationsImported,
      grantorsImported,
      grantsImported,
      fundsImported,
      communityContactsImported,
      skipped: 0,
    };
  }

  public getRecordCounts(): {
    donors: number;
    donations: number;
    grantors: number;
    grants: number;
    funds: number;
    communityContacts: number;
  } {
    const q = (tbl: string) =>
      Number((this.db.prepare(`SELECT COUNT(*) AS c FROM ${tbl}`).get() as { c: number }).c || 0);
    return {
      donors: q('donors'),
      donations: q('donations'),
      grantors: q('grantors'),
      grants: q('grant_applications'),
      funds: q('funds'),
      communityContacts: q('community_contacts'),
    };
  }
}
