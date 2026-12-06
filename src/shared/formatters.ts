import type { Donor, Donation, OrgSettings } from './types';

export function computeDonorDisplayName(d: {
  donor_type?: string;
  title?: string;
  first_name?: string;
  last_name?: string;
  organization_name?: string;
}): string {
  const first = (d.first_name || '').trim();
  const last = (d.last_name || '').trim();
  const org = (d.organization_name || '').trim();
  const personName = [first, last].filter(Boolean).join(' ');

  if (
    (d.donor_type === 'Business' ||
      d.donor_type === 'Foundation' ||
      d.donor_type === 'Organization' ||
      d.donor_type === 'Civic/Religious') &&
    org
  ) {
    return personName ? `${org} (${personName})` : org;
  }

  if (personName) {
    return personName;
  }
  return org || 'Unnamed Donor';
}

export function computeEnvelopeName(d: {
  donor_type?: string;
  title?: string;
  first_name?: string;
  last_name?: string;
  organization_name?: string;
  envelope_name?: string;
}): string {
  if (d.envelope_name && d.envelope_name.trim()) {
    return d.envelope_name.trim();
  }
  const title = (d.title || '').trim();
  const first = (d.first_name || '').trim();
  const last = (d.last_name || '').trim();
  const org = (d.organization_name || '').trim();

  if (
    (d.donor_type === 'Business' ||
      d.donor_type === 'Foundation' ||
      d.donor_type === 'Organization' ||
      d.donor_type === 'Civic/Religious') &&
    org
  ) {
    return org;
  }

  const fullName = [title, first, last].filter(Boolean).join(' ');
  return fullName || org || 'Friend';
}

export function computeSalutation(d: {
  donor_type?: string;
  title?: string;
  first_name?: string;
  last_name?: string;
  organization_name?: string;
  salutation?: string;
}): string {
  if (d.salutation && d.salutation.trim()) {
    return d.salutation.trim();
  }
  const title = (d.title || '').trim();
  const first = (d.first_name || '').trim();
  const last = (d.last_name || '').trim();
  const org = (d.organization_name || '').trim();

  if (first) return first;
  if (title && last) return `${title} ${last}`;
  if (org) return `Friends at ${org}`;
  return 'Valued Supporter';
}

export function formatCurrency(amount: number | undefined | null, symbol = '$'): string {
  const num = Number(amount || 0);
  const formatted = Math.abs(num).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return num < 0 ? `-${symbol}${formatted}` : `${symbol}${formatted}`;
}

export function formatDateDisplay(isoDate: string | undefined | null): string {
  if (!isoDate) return '—';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dt = new Date(year, month, day);
  if (isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function isUnvaluedInKindDonation(
  donation: Pick<Donation, 'payment_method' | 'donation_type' | 'amount'>
): boolean {
  return (
    (donation.payment_method === 'In-Kind' || donation.donation_type === 'In-Kind') &&
    Number(donation.amount || 0) <= 0
  );
}

export function renderThankYouLetterBody(
  donation: Donation,
  org: OrgSettings,
  donor?: Partial<Donor>
): string {
  const salutation =
    donation.donor_salutation ||
    (donor ? computeSalutation(donor) : '') ||
    donation.donor_display_name ||
    'Friend';
  const donorName =
    donation.donor_envelope_name ||
    (donor ? computeEnvelopeName(donor) : '') ||
    donation.donor_display_name ||
    'Valued Supporter';
  const fundName = donation.fund_name || 'General Operating Fund';
  const unvaluedInKind = isUnvaluedInKindDonation(donation);
  const inKindDesc = (donation.in_kind_description || '').trim();
  const amountStr = unvaluedInKind
    ? inKindDesc
      ? `an in-kind gift (${inKindDesc})`
      : 'an in-kind non-cash gift'
    : formatCurrency(donation.amount, org.currency_symbol || '$');
  const deductibleStr = unvaluedInKind
    ? 'Non-Cash (Donor Valued)'
    : formatCurrency(donation.tax_deductible_amount, org.currency_symbol || '$');
  const dateStr = formatDateDisplay(donation.donation_date);

  const orgName = org.org_name || 'Our Organization';
  let taxNote = org.tax_statement_boilerplate || '';
  if (unvaluedInKind) {
    taxNote = `No goods or services were provided in exchange for this non-cash contribution${
      inKindDesc ? ` (${inKindDesc})` : ''
    }. In accordance with IRS regulations, ${orgName} (EIN: ${
      org.ein || 'On File'
    }) does not assign a dollar value to in-kind donations; please consult your tax advisor regarding deductibility.`;
  } else if (donation.goods_services_provided && donation.goods_services_value > 0) {
    const goodsVal = formatCurrency(donation.goods_services_value, org.currency_symbol || '$');
    taxNote = `In accordance with IRS regulations, we estimate the fair market value of goods or services provided in exchange for this contribution (${
      donation.goods_services_description || 'benefit provided'
    }) to be ${goodsVal}. The tax-deductible portion of your gift is ${deductibleStr}. ${orgName} is a 501(c)(3) tax-exempt non-profit organization (EIN: ${
      org.ein || 'On File'
    }).`;
  } else {
    taxNote = taxNote
      .replace(/\{\{org_name\}\}/g, orgName)
      .replace(/\{\{ein\}\}/g, org.ein || 'On File');
  }

  const tributeSentence =
    donation.tribute_type && donation.tribute_name
      ? `\n\nWe are honored to recognize this special gift made ${donation.tribute_type.toLowerCase()} ${donation.tribute_name}.`
      : '';

  const template =
    org.thank_you_template ||
    `Dear {{salutation}},\n\nOn behalf of everyone at {{org_name}}, thank you sincerely for your generous contribution of {{amount}} received on {{donation_date}} in support of our {{fund_name}}.{{tribute_note}}\n\nYour partnership directly sustains our mission and makes a lasting, measurable impact in our community.\n\n{{tax_statement}}\n\nWith heartfelt gratitude,\n\n{{signatory_name}}\n{{signatory_title}}\n{{org_name}}`;

  return template
    .replace(/\{\{salutation\}\}/g, salutation)
    .replace(/\{\{donor_name\}\}/g, donorName)
    .replace(/\{\{amount\}\}/g, amountStr)
    .replace(/\{\{tax_deductible_amount\}\}/g, deductibleStr)
    .replace(/\{\{donation_date\}\}/g, dateStr)
    .replace(/\{\{fund_name\}\}/g, fundName)
    .replace(/\{\{receipt_number\}\}/g, donation.receipt_number || `RCP-${donation.id}`)
    .replace(/\{\{org_name\}\}/g, orgName)
    .replace(/\{\{ein\}\}/g, org.ein || 'On File')
    .replace(/\{\{tribute_note\}\}/g, tributeSentence)
    .replace(/\{\{in_kind_description\}\}/g, inKindDesc)
    .replace(/\{\{tax_statement\}\}/g, taxNote)
    .replace(/\{\{signatory_name\}\}/g, org.signatory_name || 'Executive Director')
    .replace(/\{\{signatory_title\}\}/g, org.signatory_title || '');
}

export function toCsvString(headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>): string {
  const escapeCell = (val: string | number | boolean | null | undefined): string => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ];
  return lines.join('\r\n');
}

export function parseCsvWithHeaders(csvContent: string): {
  rawHeaders: string[];
  normalizedHeaders: string[];
  rows: Array<Record<string, string>>;
} {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  const text = csvContent.replace(/^\uFEFF/, '');

  // Auto-detect delimiter (comma, tab, or semicolon) from first non-empty line
  const firstLine = text.split(/\r?\n/).find((l) => l.trim().length > 0) || '';
  let delimiter = ',';
  if (!firstLine.includes(',') && firstLine.includes('\t')) {
    delimiter = '\t';
  } else if (!firstLine.includes(',') && firstLine.includes(';')) {
    delimiter = ';';
  }

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"' && currentField.length === 0) {
        inQuotes = true;
      } else if (ch === delimiter) {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (ch === '\r' && next === '\n') {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    rows.push(currentRow);
  }

  const nonEmpty = rows.filter((r) => r.some((cell) => cell !== ''));
  if (nonEmpty.length < 2) {
    return { rawHeaders: nonEmpty[0] || [], normalizedHeaders: [], rows: [] };
  }

  const rawHeaders = nonEmpty[0].map((h) => h.trim());
  const usedNorm = new Map<string, number>();
  const normalizedHeaders = rawHeaders.map((h, idx) => {
    const clean = h
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    const base = clean || `col_${idx}`;
    const count = usedNorm.get(base) || 0;
    usedNorm.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });

  const parsedRows = nonEmpty.slice(1).map((row) => {
    const obj: Record<string, string> = {};
    normalizedHeaders.forEach((h, idx) => {
      if (!(h in obj) || !obj[h]) {
        obj[h] = (row[idx] ?? '').trim();
      }
    });
    return obj;
  });

  return { rawHeaders, normalizedHeaders, rows: parsedRows };
}

export function parseCsvString(csvContent: string): Array<Record<string, string>> {
  return parseCsvWithHeaders(csvContent).rows;
}

const ENTITY_KEYWORD_RE =
  /\b(llc|pllc|inc\.?|corp\.?|corporation|corporate|company|co\.|partnership|llp|ltd\.?|foundation|charit(?:y|ies)|trust|church|ministries|parish|knights|league|club|association|society|cafe|restaurant|grill|bakery|market|markets|realtors|realty|architects|homes|nursery|brewing|roofing|remodeling|bank|clinic|hospital|school|academy|university|center|council|department)\b/i;

const CIVIC_RELIGIOUS_RE =
  /\b(church|parish|ministries|lutheran|baptist|methodist|catholic|presbyterian|episcopal|synagogue|temple|mosque|knights|league|rotary|lions|kiwanis|vfw|legion|civic)\b/i;

const FOUNDATION_TRUST_RE = /\b(foundation|charit(?:y|ies)|trust|endowment|fund)\b/i;

const NAME_PREFIX_RE =
  /^(mr\.?\s*(?:and|&)\s*mrs\.?|dr\.?\s*(?:and|&)\s*mrs\.?|dr\.?\s*(?:and|&)\s*dr\.?|mr\.?|mrs\.?|ms\.?|miss|dr\.?|rev\.?|pastor|fr\.?|hon\.?)\s+/i;

const NAME_SUFFIX_RE = /^(jr\.?|sr\.?|ii|iii|iv|v|md|m\.d\.|phd|ph\.d\.|esq\.?)$/i;

function pickFirst(row: Record<string, string>, keys: string[]): string {
  for (const k of keys) {
    if (row[k] && row[k].trim()) {
      return row[k].trim();
    }
  }
  return '';
}

export function classifyOrgDonorType(orgName: string): Donor['donor_type'] {
  if (CIVIC_RELIGIOUS_RE.test(orgName)) return 'Civic/Religious';
  if (FOUNDATION_TRUST_RE.test(orgName)) return 'Foundation';
  return 'Business';
}

export function parsePersonOrCoupleName(fullText: string): {
  title: string;
  firstName: string;
  lastName: string;
  salutation: string;
  isHousehold: boolean;
} {
  let working = fullText.trim();
  let title = '';
  let isHousehold = false;

  // Handle "Last, First" when not followed by a suffix/LLC
  if (working.includes(',')) {
    const [left, right] = working.split(',', 2).map((s) => s.trim());
    if (left && right && !NAME_SUFFIX_RE.test(right) && !ENTITY_KEYWORD_RE.test(right)) {
      working = `${right} ${left}`.trim();
    }
  }

  const prefixMatch = working.match(NAME_PREFIX_RE);
  if (prefixMatch) {
    title = prefixMatch[1].trim();
    working = working.slice(prefixMatch[0].length).trim();
    if (/and|&/i.test(title)) {
      isHousehold = true;
    }
  }

  const tokens = working.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return { title, firstName: '', lastName: '', salutation: '', isHousehold };
  }
  if (tokens.length === 1) {
    return {
      title,
      firstName: tokens[0],
      lastName: '',
      salutation: tokens[0],
      isHousehold,
    };
  }

  // Keep trailing generational/professional suffix attached to lastName (e.g., "Robert Erbbrick Jr.")
  let suffix = '';
  if (tokens.length >= 3 && NAME_SUFFIX_RE.test(tokens[tokens.length - 1].replace(/,/g, ''))) {
    suffix = tokens.pop()!;
  }

  const rawLast = tokens.pop()!;
  const lastName = suffix ? `${rawLast} ${suffix}` : rawLast;
  const firstName = tokens.join(' ');

  if (/\b(?:and|&)\b/i.test(firstName)) {
    isHousehold = true;
  }

  let salutation = '';
  if (/\b(?:and|&)\b/i.test(firstName)) {
    // Normalize "James And Sharon" -> "James and Sharon"
    salutation = firstName.replace(/\bAnd\b/g, 'and');
  } else if (title && isHousehold && lastName) {
    salutation = `${title} ${lastName}`;
  } else {
    salutation = tokens[0] || firstName;
  }

  return { title, firstName, lastName, salutation, isHousehold };
}

export function parseSmartDonorCsvRow(r: Record<string, string>): {
  donor_type: Donor['donor_type'];
  title: string;
  first_name: string;
  last_name: string;
  organization_name: string;
  envelope_name: string;
  salutation: string;
  email: string;
  phone: string;
  alt_phone: string;
  preferred_contact: Donor['preferred_contact'];
  address_line1: string;
  address_line2: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  opt_in_mail: boolean;
  opt_in_email: boolean;
  employer: string;
  donor_tier: Donor['donor_tier'];
  tags: string;
  notes: string;
} | null {
  let orgName = pickFirst(r, [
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
  ]);

  let title = pickFirst(r, ['title', 'prefix', 'honorific', 'salutation_prefix']);
  let firstName = pickFirst(r, [
    'first_name',
    'firstname',
    'first',
    'fname',
    'given_name',
    'contact_first_name',
  ]);
  const middleName = pickFirst(r, ['middle_name', 'middlename', 'middle', 'mi']);
  if (firstName && middleName) {
    firstName = `${firstName} ${middleName}`;
  }
  let lastName = pickFirst(r, [
    'last_name',
    'lastname',
    'last',
    'lname',
    'surname',
    'family_name',
    'contact_last_name',
  ]);

  const fullContact = pickFirst(r, [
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
  ]);

  let envelopeName = pickFirst(r, [
    'envelope_name',
    'formal_name',
    'mailing_name',
    'label_name',
  ]);
  let salutation = pickFirst(r, [
    'salutation',
    'informal_salutation',
    'greeting',
    'dear',
  ]);

  let donorType = pickFirst(r, ['donor_type', 'type']) as Donor['donor_type'] | '';

  if (!firstName && !lastName && fullContact) {
    // Check if CONTACT actually contains a Company/Foundation/Trust/Cafe when COMPANY NAME was left blank
    if (!orgName && ENTITY_KEYWORD_RE.test(fullContact)) {
      orgName = fullContact;
      if (!donorType) {
        donorType = classifyOrgDonorType(orgName);
      }
    } else if (!orgName && /^(.+?)\s+family$/i.test(fullContact)) {
      const famMatch = fullContact.match(/^(.+?)\s+family$/i)!;
      lastName = famMatch[1].trim();
      donorType = donorType || 'Household';
      envelopeName = envelopeName || fullContact;
      salutation = salutation || `The ${lastName} Family`;
    } else {
      const parsed = parsePersonOrCoupleName(fullContact);
      if (!title && parsed.title) title = parsed.title;
      firstName = parsed.firstName;
      lastName = parsed.lastName;
      if (!salutation && parsed.salutation) salutation = parsed.salutation;
      if (!orgName && parsed.isHousehold && !donorType) {
        donorType = 'Household';
      }
      if (!orgName && !envelopeName) {
        envelopeName = fullContact;
      }
    }
  }

  if (!firstName && !lastName && !orgName) {
    return null;
  }

  if (!donorType) {
    if (orgName) {
      donorType = classifyOrgDonorType(orgName);
    } else if (/\b(?:and|&)\b/i.test(firstName) || /and|&/i.test(title)) {
      donorType = 'Household';
    } else {
      donorType = 'Individual';
    }
  }

  const email = pickFirst(r, [
    'email',
    'email_address',
    'e_mail',
    'e_mail_address',
    'contact_email',
  ]);
  const phone = pickFirst(r, [
    'phone',
    'phone_number',
    'primary_phone',
    'telephone',
    'tel',
    'home_phone',
    'work_phone',
  ]);
  const altPhone = pickFirst(r, [
    'alt_phone',
    'mobile',
    'mobile_phone',
    'cell',
    'cell_phone',
    'secondary_phone',
  ]);
  const addressLine1 = pickFirst(r, [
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
  ]);
  const addressLine2 = pickFirst(r, [
    'address_line2',
    'address_2',
    'address2',
    'apt',
    'suite',
    'unit',
    'addr2',
  ]);
  const city = pickFirst(r, ['city', 'town', 'municipality', 'mailing_city']);
  const state = pickFirst(r, [
    'state',
    'province',
    'region',
    'st',
    'state_province',
    'mailing_state',
  ]);
  const postalCode = pickFirst(r, [
    'postal_code',
    'postal',
    'zip_code',
    'zipcode',
    'zip',
    'postcode',
    'mailing_zip',
  ]);
  const country = pickFirst(r, ['country', 'mailing_country']) || 'USA';
  const employer = pickFirst(r, ['employer', 'workplace']);
  const tags = pickFirst(r, ['tags', 'tag', 'group', 'groups', 'source', 'list']) || 'CSV Import';
  const notes = pickFirst(r, ['notes', 'note', 'comments', 'comment', 'memo']);
  const rawTier = pickFirst(r, ['donor_tier', 'tier', 'level']) as Donor['donor_tier'] | '';

  const preferredContact: Donor['preferred_contact'] = email
    ? 'Email'
    : addressLine1
    ? 'Mail'
    : phone
    ? 'Phone'
    : 'Email';

  return {
    donor_type: donorType,
    title,
    first_name: firstName,
    last_name: lastName,
    organization_name: orgName,
    envelope_name: envelopeName,
    salutation,
    email,
    phone,
    alt_phone: altPhone,
    preferred_contact: preferredContact,
    address_line1: addressLine1,
    address_line2: addressLine2,
    city,
    state,
    postal_code: postalCode,
    country,
    opt_in_mail: r.opt_in_mail !== 'false' && r.opt_in_mail !== '0',
    opt_in_email: r.opt_in_email !== 'false' && r.opt_in_email !== '0',
    employer,
    donor_tier: rawTier || 'Standard',
    tags,
    notes,
  };
}
