export type DonorType =
  | 'Individual'
  | 'Household'
  | 'Business'
  | 'Foundation'
  | 'Organization'
  | 'Civic/Religious';

export type DonorTier =
  | 'Standard'
  | 'Recurring Sustainer'
  | 'Major Donor'
  | 'Board Member'
  | 'Volunteer'
  | 'Legacy Society';

export type DonorStatus = 'Active' | 'Inactive' | 'Deceased';

export type PreferredContact = 'Email' | 'Mail' | 'Phone' | 'Do Not Contact';

export type PaymentMethod =
  | 'Check'
  | 'Credit/Debit Card'
  | 'ACH / Bank Transfer'
  | 'Cash'
  | 'Online Portal'
  | 'Donor-Advised Fund'
  | 'Stock / Securities'
  | 'In-Kind'
  | 'Other';

export type DonationType =
  | 'One-Time'
  | 'Recurring'
  | 'Pledge Payment'
  | 'Matching Gift'
  | 'In-Kind'
  | 'Event / Sponsorship';

export type ThankYouStatus = 'Pending' | 'Sent' | 'Not Required';

export type ThankYouMethod =
  | ''
  | 'Mail / Printed Letter'
  | 'Email'
  | 'Hand-Delivered'
  | 'Phone Call';

export type GrantorType =
  | 'Private Foundation'
  | 'Community Foundation'
  | 'Corporate Giving'
  | 'Federal Government'
  | 'State / Local Government'
  | 'Charitable Trust'
  | 'Service Club / Other';

export type GrantorRelationship =
  | 'Prospect'
  | 'Active Partner'
  | 'Past Funder'
  | 'Invitation Only'
  | 'Inactive';

export type GrantStatus =
  | 'Researching'
  | 'LOI Submitted'
  | 'Drafting'
  | 'Submitted'
  | 'Under Review'
  | 'Awarded'
  | 'Active'
  | 'Reporting Due'
  | 'Completed'
  | 'Declined'
  | 'Withdrawn';

export type ThankYouLogoPosition = 'top-left' | 'top-center' | 'top-right';
export type ThankYouSignatureFont =
  | 'Alex Brush'
  | 'Auto Signature'
  | 'Dancing Script'
  | 'Great Vibes'
  | 'Marck Script'
  | 'Satisfy';

export interface OrgSettings {
  org_name: string;
  tagline: string;
  ein: string;
  address_line1: string;
  address_line2: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  phone: string;
  email: string;
  website: string;
  signatory_name: string;
  signatory_title: string;
  thank_you_template: string;
  tax_statement_boilerplate: string;
  thank_you_logo_enabled: boolean;
  thank_you_logo_url: string;
  thank_you_logo_position: ThankYouLogoPosition;
  thank_you_logo_height: number;
  thank_you_logo_offset_x: number;
  thank_you_logo_offset_y: number;
  thank_you_signature_enabled: boolean;
  thank_you_signature_font: ThankYouSignatureFont;
  thank_you_signature_text: string;
  thank_you_signature_size: number;
  thank_you_signature_color: string;
  default_donation_fund_id: number | null;
  fiscal_year_start_month: number;
  currency_symbol: string;
  org_initialized?: boolean;
}

export interface Fund {
  id: number;
  name: string;
  code: string;
  description: string;
  goal_amount: number;
  is_restricted: boolean;
  is_active: boolean;
  created_at: string;
  total_raised?: number;
  donation_count?: number;
  grants_awarded?: number;
}

export type FundInput = Omit<Fund, 'id' | 'created_at' | 'total_raised' | 'donation_count' | 'grants_awarded'>;

export interface Donor {
  id: number;
  donor_type: DonorType;
  title: string;
  first_name: string;
  last_name: string;
  organization_name: string;
  envelope_name: string;
  salutation: string;
  email: string;
  phone: string;
  alt_phone: string;
  preferred_contact: PreferredContact;
  address_line1: string;
  address_line2: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  opt_in_mail: boolean;
  opt_in_email: boolean;
  is_anonymous_default: boolean;
  employer: string;
  matching_gift_eligible: boolean;
  donor_tier: DonorTier;
  tags: string;
  status: DonorStatus;
  notes: string;
  created_at: string;
  updated_at: string;
  // Computed fields
  display_name?: string;
  total_donated?: number;
  ytd_donated?: number;
  donation_count?: number;
  first_donation_date?: string | null;
  last_donation_date?: string | null;
  pending_thank_you_count?: number;
}

export type DonorInput = Omit<
  Donor,
  | 'id'
  | 'created_at'
  | 'updated_at'
  | 'display_name'
  | 'total_donated'
  | 'ytd_donated'
  | 'donation_count'
  | 'first_donation_date'
  | 'last_donation_date'
  | 'pending_thank_you_count'
>;

export interface Donation {
  id: number;
  donor_id: number;
  fund_id: number | null;
  donation_date: string;
  amount: number;
  tax_deductible_amount: number;
  payment_method: PaymentMethod;
  reference_number: string;
  donation_type: DonationType;
  campaign_name: string;
  is_anonymous: boolean;
  goods_services_provided: boolean;
  goods_services_description: string;
  goods_services_value: number;
  in_kind_description: string;
  tribute_type: '' | 'In Honor Of' | 'In Memory Of';
  tribute_name: string;
  thank_you_status: ThankYouStatus;
  thank_you_sent_date: string;
  thank_you_method: ThankYouMethod;
  thank_you_sent_by: string;
  receipt_number: string;
  notes: string;
  created_at: string;
  updated_at: string;
  // Joined fields
  donor_display_name?: string;
  donor_salutation?: string;
  donor_envelope_name?: string;
  donor_email?: string;
  donor_address_line1?: string;
  donor_address_line2?: string;
  donor_city?: string;
  donor_state?: string;
  donor_postal_code?: string;
  donor_country?: string;
  fund_name?: string;
}

export type DonationInput = Omit<
  Donation,
  | 'id'
  | 'created_at'
  | 'updated_at'
  | 'donor_display_name'
  | 'donor_salutation'
  | 'donor_envelope_name'
  | 'donor_email'
  | 'donor_address_line1'
  | 'donor_address_line2'
  | 'donor_city'
  | 'donor_state'
  | 'donor_postal_code'
  | 'donor_country'
  | 'fund_name'
>;

export interface Grantor {
  id: number;
  organization_name: string;
  grantor_type: GrantorType;
  contact_name: string;
  contact_title: string;
  email: string;
  phone: string;
  website: string;
  portal_url: string;
  ein: string;
  address_line1: string;
  address_line2: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  typical_grant_min: number;
  typical_grant_max: number;
  focus_areas: string;
  application_guidelines: string;
  relationship_status: GrantorRelationship;
  notes: string;
  created_at: string;
  updated_at: string;
  // Computed fields
  applications_count?: number;
  awarded_count?: number;
  total_requested?: number;
  total_awarded?: number;
  total_received?: number;
}

export type GrantorInput = Omit<
  Grantor,
  | 'id'
  | 'created_at'
  | 'updated_at'
  | 'applications_count'
  | 'awarded_count'
  | 'total_requested'
  | 'total_awarded'
  | 'total_received'
>;

export interface GrantApplication {
  id: number;
  grantor_id: number;
  fund_id: number | null;
  grant_title: string;
  grant_number: string;
  program_area: string;
  status: GrantStatus;
  loi_due_date: string;
  application_deadline: string;
  submitted_date: string;
  decision_date: string;
  project_start_date: string;
  project_end_date: string;
  next_report_due_date: string;
  amount_requested: number;
  amount_awarded: number;
  match_required: number;
  lead_writer: string;
  restrictions: string;
  reporting_requirements: string;
  acknowledgment_sent: boolean;
  acknowledgment_date: string;
  notes: string;
  created_at: string;
  updated_at: string;
  // Joined & computed fields
  grantor_name?: string;
  grantor_type?: GrantorType;
  grantor_contact_name?: string;
  grantor_email?: string;
  fund_name?: string;
  amount_received?: number;
  balance_remaining?: number;
  payments_count?: number;
}

export type GrantApplicationInput = Omit<
  GrantApplication,
  | 'id'
  | 'created_at'
  | 'updated_at'
  | 'grantor_name'
  | 'grantor_type'
  | 'grantor_contact_name'
  | 'grantor_email'
  | 'fund_name'
  | 'amount_received'
  | 'balance_remaining'
  | 'payments_count'
>;

export interface GrantPayment {
  id: number;
  grant_id: number;
  payment_date: string;
  amount: number;
  payment_method: string;
  reference_number: string;
  thank_you_sent: boolean;
  thank_you_date: string;
  notes: string;
  created_at: string;
  // Joined fields
  grant_title?: string;
  grant_number?: string;
  grantor_id?: number;
  grantor_name?: string;
}

export type GrantPaymentInput = Omit<
  GrantPayment,
  'id' | 'created_at' | 'grant_title' | 'grant_number' | 'grantor_id' | 'grantor_name'
>;

export interface DashboardSummary {
  totalDonationsAllTime: number;
  totalDonationsYTD: number;
  totalDonationsThisMonth: number;
  donationCountAllTime: number;
  donationCountYTD: number;
  averageGiftYTD: number;
  activeDonorsCount: number;
  pendingThankYouCount: number;
  pendingThankYouAmount: number;
  grantorsCount: number;
  activeGrantApplicationsCount: number;
  totalGrantsAwardedAllTime: number;
  totalGrantsReceivedAllTime: number;
  totalGrantsReceivedYTD: number;
  pipelinePendingRequested: number;
  monthlyGiving: Array<{ month: string; label: string; donations: number; grants: number }>;
  fundBreakdown: Array<{ fund_name: string; amount: number; count: number; goal: number }>;
  recentDonations: Donation[];
  upcomingGrantDeadlines: GrantApplication[];
}

export interface DonorRetentionRecord {
  id: number;
  display_name: string;
  donor_type: DonorType;
  donor_tier: DonorTier;
  email: string;
  phone: string;
  city: string;
  state: string;
  prior_year_total: number;
  lifetime_total: number;
  last_donation_date: string;
  donation_count: number;
}

export interface ReportsBundle {
  generatedAt: string;
  startDate: string;
  endDate: string;
  donationsInPeriod: Donation[];
  donationsByPaymentMethod: Array<{ method: string; total: number; count: number }>;
  donationsByFund: Array<{ fund_name: string; is_restricted: boolean; total: number; count: number; goal_amount: number }>;
  topDonorsInPeriod: Array<{
    donor_id: number;
    display_name: string;
    donor_type: string;
    donor_tier: string;
    email: string;
    phone: string;
    period_total: number;
    period_count: number;
    lifetime_total: number;
    last_gift_date: string;
  }>;
  lybuntDonors: DonorRetentionRecord[];
  sybuntDonors: DonorRetentionRecord[];
  grantsByStatus: Array<{ status: GrantStatus; count: number; requested: number; awarded: number; received: number }>;
  grantPaymentsInPeriod: GrantPayment[];
}

export interface AnnualTaxStatement {
  year: number;
  donor: Donor;
  donations: Donation[];
  totalAmount: number;
  totalTaxDeductible: number;
  totalGoodsServicesValue: number;
}

export interface MailingRecipient {
  key: string;
  source: 'donor' | 'grantor' | 'community';
  sourceId: number;
  recipientLine1: string;
  recipientLine2: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  category: string;
  hasCompleteAddress: boolean;
}

export type CommunityCategory =
  | 'Chamber Member'
  | 'Business Partner'
  | 'Civic / Government'
  | 'Media / Press'
  | 'Newsletter Subscriber'
  | 'Volunteer / Supporter'
  | 'Other';

export type CommunityStatus = 'Active' | 'Unsubscribed' | 'Inactive';

export interface CommunityContact {
  id: number;
  organization_name: string;
  first_name: string;
  last_name: string;
  title: string;
  email: string;
  phone: string;
  address_line1: string;
  address_line2: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  category: CommunityCategory;
  opt_in_email: boolean;
  opt_in_mail: boolean;
  status: CommunityStatus;
  tags: string;
  notes: string;
  created_at: string;
  updated_at: string;
  display_name?: string;
}

export type CommunityContactInput = Omit<
  CommunityContact,
  'id' | 'created_at' | 'updated_at' | 'display_name'
>;

export type UserRole = 'admin' | 'user';

export interface AppUser {
  username: string;
  display_name: string;
  role: UserRole;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateUserInput {
  username: string;
  display_name: string;
  password: string;
  role: UserRole;
}

export interface AdminStatus {
  passphraseConfigured: boolean;
  usingDefaultPassphrase?: boolean;
  isDatabaseEmpty: boolean;
  orgInitialized: boolean;
}

export interface ImportSummary {
  canceled?: boolean;
  filePath?: string;
  donorsImported: number;
  donationsImported: number;
  grantorsImported: number;
  grantsImported: number;
  fundsImported: number;
  communityContactsImported?: number;
  skipped: number;
  detectedHeaders?: string[];
}

export type CsvImportTarget = 'donors' | 'community' | 'donations' | 'grants';

export interface CsvPreviewResult {
  canceled: boolean;
  filePath?: string;
  fileName?: string;
  rawHeaders: string[];
  normalizedHeaders: string[];
  sampleRows: Array<Record<string, string>>;
  totalRows: number;
}

export type AppView =
  | 'dashboard'
  | 'donors'
  | 'donations'
  | 'thank-yous'
  | 'grantors'
  | 'grants'
  | 'community'
  | 'funds'
  | 'reports'
  | 'labels'
  | 'settings'
  | 'admin'
  | 'csv-mapper';

export type MenuCommand =
  | { type: 'navigate'; view: AppView }
  | {
      type: 'modal';
      modal:
        | 'new-donor'
        | 'new-donation'
        | 'new-grantor'
        | 'new-grant'
        | 'new-fund'
        | 'new-community-contact'
        | 'import-center'
        | 'admin-zero-out'
        | 'about';
    }
  | {
      type: 'action';
      action:
        | 'print'
        | 'export-pdf'
        | 'backup-db'
        | 'import-donations-csv'
        | 'import-grants-csv'
        | 'import-json-archive'
        | 'export-json-archive'
        | 'export-donations-csv'
        | 'export-grants-csv';
    };
