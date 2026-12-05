import type { CsvImportTarget } from './types';

export interface DbFieldSpec {
  key: string;
  label: string;
  group: string;
  requiredHint?: boolean;
  aliases: string[];
}

export interface CsvTargetSchema {
  target: CsvImportTarget;
  title: string;
  tableName: string;
  description: string;
  requiredRuleDescription: string;
  fields: DbFieldSpec[];
  validateMappedFields: (mappedFieldKeys: Set<string>) => string | null;
}

const DONOR_FIELDS: DbFieldSpec[] = [
  {
    key: 'organization_name',
    label: 'Organization / Company Name',
    group: 'Identity',
    requiredHint: true,
    aliases: [
      'organization_name',
      'organization',
      'org_name',
      'org',
      'company_name',
      'company',
      'business_name',
      'business',
      'firm',
      'account_name',
      'institution',
      'entity',
    ],
  },
  {
    key: 'contact',
    label: 'Full Name / Household / Contact Person',
    group: 'Identity',
    requiredHint: true,
    aliases: [
      'contact',
      'contact_name',
      'primary_contact',
      'donor_name',
      'donor',
      'full_name',
      'fullname',
      'name',
      'person',
      'household_name',
      'addressee',
    ],
  },
  {
    key: 'title',
    label: 'Title / Prefix (Mr., Ms., Dr.)',
    group: 'Identity',
    aliases: ['title', 'prefix', 'honorific', 'salutation_prefix'],
  },
  {
    key: 'first_name',
    label: 'First Name',
    group: 'Identity',
    requiredHint: true,
    aliases: ['first_name', 'firstname', 'first', 'fname', 'given_name', 'contact_first_name'],
  },
  {
    key: 'middle_name',
    label: 'Middle Name / Initial',
    group: 'Identity',
    aliases: ['middle_name', 'middlename', 'middle', 'mi'],
  },
  {
    key: 'last_name',
    label: 'Last Name',
    group: 'Identity',
    requiredHint: true,
    aliases: [
      'last_name',
      'lastname',
      'last',
      'lname',
      'surname',
      'family_name',
      'contact_last_name',
    ],
  },
  {
    key: 'donor_type',
    label: 'Donor Type (Individual, Household, Business...)',
    group: 'Identity',
    aliases: ['donor_type', 'type', 'constituent_type'],
  },
  {
    key: 'envelope_name',
    label: 'Formal Envelope Name',
    group: 'Mailing & Salutation',
    aliases: ['envelope_name', 'formal_name', 'mailing_name', 'label_name'],
  },
  {
    key: 'salutation',
    label: 'Informal Letter Salutation',
    group: 'Mailing & Salutation',
    aliases: ['salutation', 'informal_salutation', 'greeting', 'dear'],
  },
  {
    key: 'email',
    label: 'Email Address',
    group: 'Contact Info',
    aliases: ['email', 'email_address', 'e_mail', 'e_mail_address', 'contact_email'],
  },
  {
    key: 'phone',
    label: 'Primary Phone',
    group: 'Contact Info',
    aliases: ['phone', 'phone_number', 'primary_phone', 'telephone', 'tel', 'home_phone', 'work_phone'],
  },
  {
    key: 'alt_phone',
    label: 'Alternate / Mobile Phone',
    group: 'Contact Info',
    aliases: ['alt_phone', 'mobile', 'mobile_phone', 'cell', 'cell_phone', 'secondary_phone'],
  },
  {
    key: 'address_line1',
    label: 'Street Address (Line 1)',
    group: 'Address',
    aliases: [
      'address_line1',
      'address_1',
      'address1',
      'address',
      'street_address',
      'street_1',
      'street1',
      'street',
      'mailing_address',
      'addr1',
      'po_box',
    ],
  },
  {
    key: 'address_line2',
    label: 'Address Line 2 (Suite / Apt)',
    group: 'Address',
    aliases: ['address_line2', 'address_2', 'address2', 'apt', 'suite', 'unit', 'addr2'],
  },
  {
    key: 'city',
    label: 'City',
    group: 'Address',
    aliases: ['city', 'town', 'municipality', 'mailing_city'],
  },
  {
    key: 'state',
    label: 'State / Province',
    group: 'Address',
    aliases: ['state', 'province', 'region', 'st', 'state_province', 'mailing_state'],
  },
  {
    key: 'postal_code',
    label: 'ZIP / Postal Code',
    group: 'Address',
    aliases: ['postal_code', 'postal', 'zip_code', 'zipcode', 'zip', 'postcode', 'mailing_zip'],
  },
  {
    key: 'country',
    label: 'Country',
    group: 'Address',
    aliases: ['country', 'mailing_country'],
  },
  {
    key: 'donor_tier',
    label: 'Stewardship Tier',
    group: 'Stewardship & Preferences',
    aliases: ['donor_tier', 'tier', 'level'],
  },
  {
    key: 'employer',
    label: 'Employer',
    group: 'Stewardship & Preferences',
    aliases: ['employer', 'workplace'],
  },
  {
    key: 'opt_in_email',
    label: 'Opt-In Email (true / false)',
    group: 'Stewardship & Preferences',
    aliases: ['opt_in_email', 'email_opt_in'],
  },
  {
    key: 'opt_in_mail',
    label: 'Opt-In Postal Mail (true / false)',
    group: 'Stewardship & Preferences',
    aliases: ['opt_in_mail', 'mail_opt_in'],
  },
  {
    key: 'status',
    label: 'Status (Active, Inactive, Deceased)',
    group: 'Stewardship & Preferences',
    aliases: ['status', 'donor_status'],
  },
  {
    key: 'tags',
    label: 'Tags',
    group: 'Stewardship & Preferences',
    aliases: ['tags', 'tag', 'group', 'groups', 'source', 'list'],
  },
  {
    key: 'notes',
    label: 'Notes',
    group: 'Stewardship & Preferences',
    aliases: ['notes', 'note', 'comments', 'comment', 'memo'],
  },
];

const COMMUNITY_FIELDS: DbFieldSpec[] = [
  {
    key: 'organization_name',
    label: 'Entity / Organization / Company Name',
    group: 'Identity',
    requiredHint: true,
    aliases: [
      'organization_name',
      'organization',
      'org_name',
      'company_name',
      'company',
      'business_name',
      'business',
      'entity',
      'chamber_member',
    ],
  },
  {
    key: 'contact',
    label: 'Full Contact Name',
    group: 'Identity',
    requiredHint: true,
    aliases: ['contact', 'contact_name', 'name', 'full_name', 'fullname', 'representative', 'rep'],
  },
  {
    key: 'first_name',
    label: 'Contact First Name',
    group: 'Identity',
    requiredHint: true,
    aliases: ['first_name', 'firstname', 'first', 'fname'],
  },
  {
    key: 'last_name',
    label: 'Contact Last Name',
    group: 'Identity',
    requiredHint: true,
    aliases: ['last_name', 'lastname', 'last', 'lname', 'surname'],
  },
  {
    key: 'title',
    label: 'Title / Role',
    group: 'Identity',
    aliases: ['title', 'role', 'position', 'job_title', 'contact_title'],
  },
  {
    key: 'category',
    label: 'Category (Chamber Member, Business Partner...)',
    group: 'Classification',
    aliases: ['category', 'type', 'group', 'list', 'member_type'],
  },
  {
    key: 'email',
    label: 'Email Address',
    group: 'Contact Info',
    requiredHint: true,
    aliases: ['email', 'email_address', 'e_mail', 'e_mail_address', 'contact_email'],
  },
  {
    key: 'phone',
    label: 'Phone Number',
    group: 'Contact Info',
    aliases: ['phone', 'phone_number', 'telephone', 'tel', 'mobile'],
  },
  {
    key: 'address_line1',
    label: 'Street Address (Line 1)',
    group: 'Address',
    aliases: ['address_line1', 'address_1', 'address1', 'address', 'street_address', 'street'],
  },
  {
    key: 'address_line2',
    label: 'Address Line 2 (Suite / Unit)',
    group: 'Address',
    aliases: ['address_line2', 'address_2', 'address2', 'suite', 'apt', 'unit'],
  },
  {
    key: 'city',
    label: 'City',
    group: 'Address',
    aliases: ['city', 'town', 'municipality'],
  },
  {
    key: 'state',
    label: 'State / Province',
    group: 'Address',
    aliases: ['state', 'province', 'st'],
  },
  {
    key: 'postal_code',
    label: 'ZIP / Postal Code',
    group: 'Address',
    aliases: ['postal_code', 'postal', 'zip_code', 'zipcode', 'zip'],
  },
  {
    key: 'country',
    label: 'Country',
    group: 'Address',
    aliases: ['country'],
  },
  {
    key: 'opt_in_email',
    label: 'Opt-In Newsletter / Email (true / false)',
    group: 'Preferences',
    aliases: ['opt_in_email', 'email_opt_in', 'newsletter', 'subscribed'],
  },
  {
    key: 'opt_in_mail',
    label: 'Opt-In Postal Mail (true / false)',
    group: 'Preferences',
    aliases: ['opt_in_mail', 'mail_opt_in'],
  },
  {
    key: 'status',
    label: 'Status (Active, Unsubscribed, Inactive)',
    group: 'Preferences',
    aliases: ['status', 'member_status'],
  },
  {
    key: 'tags',
    label: 'Tags',
    group: 'Preferences',
    aliases: ['tags', 'tag'],
  },
  {
    key: 'notes',
    label: 'Notes',
    group: 'Preferences',
    aliases: ['notes', 'note', 'comments', 'comment'],
  },
];

const DONATION_FIELDS: DbFieldSpec[] = [
  {
    key: 'amount',
    label: 'Gift Amount ($) *',
    group: 'Donation Details',
    requiredHint: true,
    aliases: ['amount', 'gift_amount', 'donation_amount', 'total', 'gift'],
  },
  {
    key: 'donation_date',
    label: 'Donation Date (YYYY-MM-DD)',
    group: 'Donation Details',
    aliases: ['donation_date', 'date', 'gift_date', 'received_date'],
  },
  {
    key: 'fund_name',
    label: 'Fund / Designation Name',
    group: 'Donation Details',
    aliases: ['fund_name', 'fund', 'designation'],
  },
  {
    key: 'payment_method',
    label: 'Payment Method (Check, Card, ACH...)',
    group: 'Donation Details',
    aliases: ['payment_method', 'method', 'payment_type', 'tender'],
  },
  {
    key: 'donation_type',
    label: 'Donation Type (One-Time, Recurring...)',
    group: 'Donation Details',
    aliases: ['donation_type', 'gift_type', 'type'],
  },
  {
    key: 'reference_number',
    label: 'Check / Reference Number',
    group: 'Donation Details',
    aliases: ['reference_number', 'reference', 'reference__', 'check_number', 'check_no'],
  },
  {
    key: 'campaign_name',
    label: 'Campaign / Appeal Name',
    group: 'Donation Details',
    aliases: ['campaign_name', 'campaign', 'appeal'],
  },
  {
    key: 'tax_deductible_amount',
    label: 'Tax-Deductible Amount ($)',
    group: 'Receipt & Acknowledgment',
    aliases: ['tax_deductible_amount', 'tax_deductible', 'deductible_amount'],
  },
  {
    key: 'thank_you_status',
    label: 'Thank-You Status (Pending, Sent, Not Required)',
    group: 'Receipt & Acknowledgment',
    aliases: ['thank_you_status', 'thank_you', 'acknowledgment_status'],
  },
  {
    key: 'thank_you_sent_date',
    label: 'Thank-You Sent Date',
    group: 'Receipt & Acknowledgment',
    aliases: ['thank_you_sent_date', 'acknowledged_date'],
  },
  {
    key: 'thank_you_method',
    label: 'Thank-You Method',
    group: 'Receipt & Acknowledgment',
    aliases: ['thank_you_method'],
  },
  {
    key: 'thank_you_sent_by',
    label: 'Thank-You Sent By',
    group: 'Receipt & Acknowledgment',
    aliases: ['thank_you_sent_by', 'signed_by'],
  },
  {
    key: 'receipt_number',
    label: 'Receipt Number',
    group: 'Receipt & Acknowledgment',
    aliases: ['receipt_number', 'receipt', 'receipt__'],
  },
  {
    key: 'organization_name',
    label: 'Donor Organization / Company Name',
    group: 'Donor Identity',
    requiredHint: true,
    aliases: ['organization_name', 'organization', 'company_name', 'company', 'business'],
  },
  {
    key: 'contact',
    label: 'Donor Full Name / Contact',
    group: 'Donor Identity',
    requiredHint: true,
    aliases: ['contact', 'contact_name', 'donor_name', 'donor', 'full_name', 'name'],
  },
  {
    key: 'first_name',
    label: 'Donor First Name',
    group: 'Donor Identity',
    requiredHint: true,
    aliases: ['first_name', 'firstname', 'first', 'fname'],
  },
  {
    key: 'last_name',
    label: 'Donor Last Name',
    group: 'Donor Identity',
    requiredHint: true,
    aliases: ['last_name', 'lastname', 'last', 'lname'],
  },
  {
    key: 'email',
    label: 'Donor Email Address',
    group: 'Donor Contact',
    aliases: ['email', 'email_address', 'donor_email'],
  },
  {
    key: 'phone',
    label: 'Donor Phone',
    group: 'Donor Contact',
    aliases: ['phone', 'phone_number', 'donor_phone'],
  },
  {
    key: 'address_line1',
    label: 'Donor Street Address',
    group: 'Donor Contact',
    aliases: ['address_line1', 'address', 'street_address', 'street'],
  },
  {
    key: 'city',
    label: 'Donor City',
    group: 'Donor Contact',
    aliases: ['city', 'town'],
  },
  {
    key: 'state',
    label: 'Donor State',
    group: 'Donor Contact',
    aliases: ['state', 'st'],
  },
  {
    key: 'postal_code',
    label: 'Donor ZIP / Postal Code',
    group: 'Donor Contact',
    aliases: ['postal_code', 'zip', 'zip_code', 'zipcode'],
  },
  {
    key: 'notes',
    label: 'Gift Notes',
    group: 'Donation Details',
    aliases: ['notes', 'note', 'comments', 'memo'],
  },
];

const GRANT_FIELDS: DbFieldSpec[] = [
  {
    key: 'grantor_name',
    label: 'Grantor / Foundation Name *',
    group: 'Grantor Organization',
    requiredHint: true,
    aliases: ['grantor_name', 'grantor', 'organization_name', 'funder', 'foundation', 'foundation_name'],
  },
  {
    key: 'grantor_type',
    label: 'Grantor Type (Private Foundation, Corporate...)',
    group: 'Grantor Organization',
    aliases: ['grantor_type', 'funder_type'],
  },
  {
    key: 'contact_name',
    label: 'Program Officer / Contact Name',
    group: 'Grantor Organization',
    aliases: ['contact_name', 'contact', 'officer', 'program_officer'],
  },
  {
    key: 'contact_title',
    label: 'Contact Title',
    group: 'Grantor Organization',
    aliases: ['contact_title', 'officer_title'],
  },
  {
    key: 'email',
    label: 'Grantor Email',
    group: 'Grantor Organization',
    aliases: ['email', 'email_address', 'contact_email'],
  },
  {
    key: 'phone',
    label: 'Grantor Phone',
    group: 'Grantor Organization',
    aliases: ['phone', 'phone_number', 'telephone'],
  },
  {
    key: 'website',
    label: 'Website URL',
    group: 'Grantor Organization',
    aliases: ['website', 'url'],
  },
  {
    key: 'ein',
    label: 'Grantor EIN',
    group: 'Grantor Organization',
    aliases: ['ein', 'tax_id'],
  },
  {
    key: 'address_line1',
    label: 'Street Address (Line 1)',
    group: 'Grantor Address',
    aliases: ['address_line1', 'address', 'street_address'],
  },
  {
    key: 'address_line2',
    label: 'Address Line 2',
    group: 'Grantor Address',
    aliases: ['address_line2', 'suite', 'unit'],
  },
  {
    key: 'city',
    label: 'City',
    group: 'Grantor Address',
    aliases: ['city'],
  },
  {
    key: 'state',
    label: 'State',
    group: 'Grantor Address',
    aliases: ['state', 'st'],
  },
  {
    key: 'postal_code',
    label: 'ZIP / Postal Code',
    group: 'Grantor Address',
    aliases: ['postal_code', 'zip', 'zip_code'],
  },
  {
    key: 'grant_title',
    label: 'Grant / Proposal Title',
    group: 'Grant Application',
    aliases: ['grant_title', 'title', 'proposal_title', 'project_title'],
  },
  {
    key: 'grant_number',
    label: 'Grant Reference Number',
    group: 'Grant Application',
    aliases: ['grant_number', 'grant__', 'reference_number'],
  },
  {
    key: 'program_area',
    label: 'Program Area',
    group: 'Grant Application',
    aliases: ['program_area', 'program'],
  },
  {
    key: 'fund_name',
    label: 'Designated Fund Name',
    group: 'Grant Application',
    aliases: ['fund_name', 'fund'],
  },
  {
    key: 'status',
    label: 'Grant Status (Submitted, Awarded, Active...)',
    group: 'Grant Application',
    aliases: ['status', 'grant_status'],
  },
  {
    key: 'loi_due_date',
    label: 'LOI Due Date',
    group: 'Grant Dates & Amounts',
    aliases: ['loi_due_date', 'loi_date'],
  },
  {
    key: 'application_deadline',
    label: 'Application Deadline',
    group: 'Grant Dates & Amounts',
    aliases: ['application_deadline', 'deadline', 'due_date'],
  },
  {
    key: 'submitted_date',
    label: 'Submitted Date',
    group: 'Grant Dates & Amounts',
    aliases: ['submitted_date', 'date_submitted'],
  },
  {
    key: 'decision_date',
    label: 'Decision Date',
    group: 'Grant Dates & Amounts',
    aliases: ['decision_date', 'award_date'],
  },
  {
    key: 'amount_requested',
    label: 'Amount Requested ($)',
    group: 'Grant Dates & Amounts',
    aliases: ['amount_requested', 'requested', 'request_amount'],
  },
  {
    key: 'amount_awarded',
    label: 'Amount Awarded ($)',
    group: 'Grant Dates & Amounts',
    aliases: ['amount_awarded', 'awarded', 'award_amount'],
  },
  {
    key: 'amount_received',
    label: 'Amount Received / Disbursed ($)',
    group: 'Grant Dates & Amounts',
    aliases: ['amount_received', 'received', 'disbursed'],
  },
  {
    key: 'lead_writer',
    label: 'Lead Grant Writer',
    group: 'Grant Application',
    aliases: ['lead_writer', 'writer', 'owner'],
  },
  {
    key: 'notes',
    label: 'Notes',
    group: 'Grant Application',
    aliases: ['notes', 'note', 'comments'],
  },
];

export const CSV_TARGET_SCHEMAS: Record<CsvImportTarget, CsvTargetSchema> = {
  donors: {
    target: 'donors',
    title: 'Donors Directory',
    tableName: 'donors',
    description: 'Import individual, household, corporate, and foundation donor profiles.',
    requiredRuleDescription:
      'Map at least one name/entity column (Organization Name, Full Name / Contact, First Name, or Last Name).',
    fields: DONOR_FIELDS,
    validateMappedFields: (mapped) => {
      if (
        !mapped.has('organization_name') &&
        !mapped.has('contact') &&
        !mapped.has('first_name') &&
        !mapped.has('last_name')
      ) {
        return 'Please map at least one Donor identity field (Organization Name, Full Name / Contact, First Name, or Last Name).';
      }
      return null;
    },
  },
  community: {
    target: 'community',
    title: 'Community Directory',
    tableName: 'community_contacts',
    description:
      'Import Chamber of Commerce members, local business & civic partners, and newsletter subscribers.',
    requiredRuleDescription:
      'Map at least one identity or contact column (Entity Name, Full Contact Name, First/Last Name, or Email Address).',
    fields: COMMUNITY_FIELDS,
    validateMappedFields: (mapped) => {
      if (
        !mapped.has('organization_name') &&
        !mapped.has('contact') &&
        !mapped.has('first_name') &&
        !mapped.has('last_name') &&
        !mapped.has('email')
      ) {
        return 'Please map at least one Community identity or email field (Entity Name, Full Contact Name, First/Last Name, or Email Address).';
      }
      return null;
    },
  },
  donations: {
    target: 'donations',
    title: 'Donations Ledger',
    tableName: 'donations',
    description: 'Import gift transactions and automatically match or create donor profiles.',
    requiredRuleDescription:
      'Map Gift Amount ($) plus at least one Donor identity column (Organization Name, Full Name / Contact, First Name, or Last Name).',
    fields: DONATION_FIELDS,
    validateMappedFields: (mapped) => {
      if (!mapped.has('amount')) {
        return 'Please map a CSV column to Gift Amount ($).';
      }
      if (
        !mapped.has('organization_name') &&
        !mapped.has('contact') &&
        !mapped.has('first_name') &&
        !mapped.has('last_name')
      ) {
        return 'Please map at least one Donor identity field (Donor Organization, Donor Full Name, First Name, or Last Name).';
      }
      return null;
    },
  },
  grants: {
    target: 'grants',
    title: 'Grantors & Grants',
    tableName: 'grantors / grant_applications',
    description: 'Import foundation grantors, grant proposals, and received disbursements.',
    requiredRuleDescription: 'Map at least Grantor / Foundation Name.',
    fields: GRANT_FIELDS,
    validateMappedFields: (mapped) => {
      if (!mapped.has('grantor_name')) {
        return 'Please map a CSV column to Grantor / Foundation Name.';
      }
      return null;
    },
  },
};

/**
 * Automatically proposes a mapping from normalized CSV column keys to canonical DB field keys
 * without assigning two CSV columns to the same DB field.
 */
export function buildAutoColumnMapping(
  normalizedHeaders: string[],
  target: CsvImportTarget
): Record<string, string> {
  const schema = CSV_TARGET_SCHEMAS[target];
  const mapping: Record<string, string> = {};
  const usedDbFields = new Set<string>();

  // Pass 1: Exact key or exact alias match
  for (const normHeader of normalizedHeaders) {
    const match = schema.fields.find(
      (f) =>
        !usedDbFields.has(f.key) &&
        (f.key === normHeader || f.aliases.includes(normHeader))
    );
    if (match) {
      mapping[normHeader] = match.key;
      usedDbFields.add(match.key);
    } else {
      mapping[normHeader] = '';
    }
  }

  // Pass 2: Substring / fuzzy token match for remaining unmapped headers
  for (const normHeader of normalizedHeaders) {
    if (mapping[normHeader]) continue;
    const fuzzy = schema.fields.find(
      (f) =>
        !usedDbFields.has(f.key) &&
        f.aliases.some(
          (alias) =>
            alias.length >= 4 &&
            (normHeader.includes(alias) || alias.includes(normHeader))
        )
    );
    if (fuzzy) {
      mapping[normHeader] = fuzzy.key;
      usedDbFields.add(fuzzy.key);
    }
  }

  return mapping;
}

/**
 * Projects a parsed CSV row (keyed by normalized CSV headers) into a canonical row
 * keyed by DB field names according to the user's explicit columnMapping.
 * Unmapped columns (mapped to '') are excluded so they cannot accidentally pollute other fields.
 */
export function applyColumnMappingToRow(
  row: Record<string, string>,
  columnMapping: Record<string, string>
): Record<string, string> {
  const mapped: Record<string, string> = {};
  for (const [normCsvKey, dbFieldKey] of Object.entries(columnMapping)) {
    if (!dbFieldKey || dbFieldKey === '__skip__') continue;
    const val = (row[normCsvKey] ?? '').trim();
    if (!val) continue;
    if (mapped[dbFieldKey]) {
      mapped[dbFieldKey] = `${mapped[dbFieldKey]} ${val}`;
    } else {
      mapped[dbFieldKey] = val;
    }
  }
  return mapped;
}
