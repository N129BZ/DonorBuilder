import React, { useState } from 'react';
import {
  Users,
  Plus,
  Minus,
  Search,
  Upload,
  Download,
  Pencil,
  Trash2,
  Eye,
  HeartHandshake,
  Mail,
  Phone,
  MapPin,
} from 'lucide-react';
import type {
  Donation,
  Donor,
  DonorInput,
  DonorStatus,
  DonorTier,
  DonorType,
  OrgSettings,
  PreferredContact,
} from '../../shared/types';
import { formatCurrency, formatDateDisplay } from '../../shared/formatters';
import { ConfirmModal, inputCls, labelCls, Modal, ThankYouBadge } from '../components/ui';

export const emptyDonorInput: DonorInput = {
  donor_type: 'Individual',
  title: '',
  first_name: '',
  last_name: '',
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
};

export const DonorFormModal: React.FC<{
  open: boolean;
  editingDonor: Donor | null;
  donorList?: Donor[];
  onSelectDonor?: (donor: Donor) => void;
  onClose: () => void;
  onSave: (input: DonorInput, id?: number) => Promise<void>;
}> = ({ open, editingDonor, donorList = [], onSelectDonor, onClose, onSave }) => {
  const [form, setForm] = useState<DonorInput>(emptyDonorInput);
  const [isDirty, setIsDirty] = useState(false);

  const currentIndex = React.useMemo(() => {
    if (!editingDonor || donorList.length === 0) return -1;
    return donorList.findIndex((d) => d.id === editingDonor.id);
  }, [editingDonor, donorList]);

  const canNavigate = Boolean(
    editingDonor && onSelectDonor && donorList.length > 1 && currentIndex >= 0
  );

  const goToIndex = (targetIdx: number) => {
    if (!onSelectDonor || targetIdx < 0 || targetIdx >= donorList.length) return;
    onSelectDonor(donorList[targetIdx]);
  };

  React.useEffect(() => {
    if (editingDonor) {
      setForm({
        donor_type: editingDonor.donor_type,
        title: editingDonor.title,
        first_name: editingDonor.first_name,
        last_name: editingDonor.last_name,
        organization_name: editingDonor.organization_name,
        envelope_name: editingDonor.envelope_name,
        salutation: editingDonor.salutation,
        email: editingDonor.email,
        phone: editingDonor.phone,
        alt_phone: editingDonor.alt_phone,
        preferred_contact: editingDonor.preferred_contact,
        address_line1: editingDonor.address_line1,
        address_line2: editingDonor.address_line2,
        city: editingDonor.city,
        state: editingDonor.state,
        postal_code: editingDonor.postal_code,
        country: editingDonor.country || 'USA',
        opt_in_mail: editingDonor.opt_in_mail,
        opt_in_email: editingDonor.opt_in_email,
        is_anonymous_default: editingDonor.is_anonymous_default,
        employer: editingDonor.employer,
        matching_gift_eligible: editingDonor.matching_gift_eligible,
        donor_tier: editingDonor.donor_tier,
        tags: editingDonor.tags,
        status: editingDonor.status,
        notes: editingDonor.notes,
      });
      setIsDirty(false);
    } else {
      setForm(emptyDonorInput);
      setIsDirty(false);
    }
  }, [editingDonor, open]);

  const updateForm = (patch: Partial<DonorInput>) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setIsDirty(true);
  };

  const isValidForm = () =>
    Boolean(
      form.first_name.trim() || form.last_name.trim() || form.organization_name.trim()
    );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidForm()) return;
    await onSave(form, editingDonor?.id);
    setIsDirty(false);
    if (!editingDonor) {
      onClose();
    }
  };

  const handleSaveAndClose = async () => {
    if (!isValidForm()) return;
    await onSave(form, editingDonor?.id);
    setIsDirty(false);
    onClose();
  };

  return (
    <Modal
      open={open}
      title={editingDonor ? 'Edit Donor Profile' : 'Add New Donor'}
      subtitle="Store personal contact details, formal mailing names, communication preferences, and stewardship notes"
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Horizontal Donor Paging Scrollbar ([ - ] [ === Scroll Area === ] [ + ]) */}
        {canNavigate && editingDonor && (
          <div
            data-testid="donor-edit-pager"
            className="bg-slate-100/90 border border-slate-200 rounded-xl px-3.5 py-2.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800 truncate">
                Donor {currentIndex + 1} of {donorList.length}:{' '}
                <span className="text-emerald-800">{editingDonor.display_name}</span>
              </span>
              {isDirty && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold shrink-0">
                  Unsaved edits
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous donor"
                disabled={currentIndex <= 0}
                onClick={() => goToIndex(currentIndex - 1)}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs shrink-0"
                title="Previous Donor (-)"
              >
                <Minus className="w-4 h-4" />
              </button>

              <div className="flex-1 flex items-center bg-white border border-slate-300 rounded-lg px-3 h-8 shadow-inner">
                <input
                  type="range"
                  aria-label="Scroll through donors"
                  min={0}
                  max={donorList.length - 1}
                  step={1}
                  value={currentIndex}
                  onChange={(e) => goToIndex(Number(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                />
              </div>

              <button
                type="button"
                aria-label="Next donor"
                disabled={currentIndex >= donorList.length - 1}
                onClick={() => goToIndex(currentIndex + 1)}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs shrink-0"
                title="Next Donor (+)"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Donor Type</label>
            <select
              className={inputCls}
              value={form.donor_type}
              onChange={(e) => updateForm({ donor_type: e.target.value as DonorType })}
            >
              <option value="Individual">Individual</option>
              <option value="Household">Household / Couple</option>
              <option value="Business">Business / Corporate</option>
              <option value="Foundation">Foundation</option>
              <option value="Organization">Organization</option>
              <option value="Civic/Religious">Civic / Religious Group</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Stewardship Tier</label>
            <select
              className={inputCls}
              value={form.donor_tier}
              onChange={(e) => updateForm({ donor_tier: e.target.value as DonorTier })}
            >
              <option value="Standard">Standard</option>
              <option value="Recurring Sustainer">Recurring Sustainer</option>
              <option value="Major Donor">Major Donor</option>
              <option value="Board Member">Board Member</option>
              <option value="Volunteer">Volunteer</option>
              <option value="Legacy Society">Legacy Society</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Status</label>
            <select
              className={inputCls}
              value={form.status}
              onChange={(e) => updateForm({ status: e.target.value as DonorStatus })}
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Deceased">Deceased</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
          <div className="sm:col-span-1">
            <label className={labelCls}>Title</label>
            <input
              className={inputCls}
              value={form.title}
              onChange={(e) => updateForm({ title: e.target.value })}
              placeholder="Mr./Dr."
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>First Name(s)</label>
            <input
              className={inputCls}
              value={form.first_name}
              onChange={(e) => updateForm({ first_name: e.target.value })}
              placeholder="e.g., Clara"
            />
          </div>
          <div className="sm:col-span-3">
            <label className={labelCls}>Last Name</label>
            <input
              className={inputCls}
              value={form.last_name}
              onChange={(e) => updateForm({ last_name: e.target.value })}
              placeholder="e.g., Whitaker"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Organization / Company Name</label>
            <input
              className={inputCls}
              value={form.organization_name}
              onChange={(e) => updateForm({ organization_name: e.target.value })}
              placeholder="For corporate or group donors"
            />
          </div>
          <div>
            <label className={labelCls}>Formal Envelope / Label Name</label>
            <input
              className={inputCls}
              value={form.envelope_name}
              onChange={(e) => updateForm({ envelope_name: e.target.value })}
              placeholder="Auto-filled if left blank"
            />
          </div>
          <div>
            <label className={labelCls}>Letter Salutation ("Dear ...")</label>
            <input
              className={inputCls}
              value={form.salutation}
              onChange={(e) => updateForm({ salutation: e.target.value })}
              placeholder="e.g., Clara or Friends"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
          <div className="sm:col-span-2">
            <label className={labelCls}>Email Address</label>
            <input
              type="email"
              className={inputCls}
              value={form.email}
              onChange={(e) => updateForm({ email: e.target.value })}
              placeholder="donor@example.org"
            />
          </div>
          <div>
            <label className={labelCls}>Primary Phone</label>
            <input
              className={inputCls}
              value={form.phone}
              onChange={(e) => updateForm({ phone: e.target.value })}
              placeholder="(608) 555-0100"
            />
          </div>
          <div>
            <label className={labelCls}>Preferred Contact</label>
            <select
              className={inputCls}
              value={form.preferred_contact}
              onChange={(e) =>
                updateForm({ preferred_contact: e.target.value as PreferredContact })
              }
            >
              <option value="Email">Email</option>
              <option value="Mail">Postal Mail</option>
              <option value="Phone">Phone</option>
              <option value="Do Not Contact">Do Not Contact</option>
            </select>
          </div>
        </div>

        {/* Mailing Address */}
        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Mailing Address (Used for Labels, Envelopes &amp; Tax Statements)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Street Address Line 1</label>
              <input
                className={inputCls}
                value={form.address_line1}
                onChange={(e) => updateForm({ address_line1: e.target.value })}
                placeholder="123 Maple Ave"
              />
            </div>
            <div>
              <label className={labelCls}>Apt / Suite / Line 2</label>
              <input
                className={inputCls}
                value={form.address_line2}
                onChange={(e) => updateForm({ address_line2: e.target.value })}
                placeholder="Apt 4B"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className={labelCls}>City</label>
              <input
                className={inputCls}
                value={form.city}
                onChange={(e) => updateForm({ city: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>State / Province</label>
              <input
                className={inputCls}
                value={form.state}
                onChange={(e) => updateForm({ state: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>ZIP / Postal Code</label>
              <input
                className={inputCls}
                value={form.postal_code}
                onChange={(e) => updateForm({ postal_code: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Country</label>
              <input
                className={inputCls}
                value={form.country}
                onChange={(e) => updateForm({ country: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Employer / Workplace</label>
            <input
              className={inputCls}
              value={form.employer}
              onChange={(e) => updateForm({ employer: e.target.value })}
              placeholder="Optional employer name"
            />
          </div>
          <div>
            <label className={labelCls}>Tags (comma-separated)</label>
            <input
              className={inputCls}
              value={form.tags}
              onChange={(e) => updateForm({ tags: e.target.value })}
              placeholder="Gala Attendee, Youth Literacy, Newsletter"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.opt_in_mail}
              onChange={(e) => updateForm({ opt_in_mail: e.target.checked })}
              className="rounded border-slate-300 text-emerald-600"
            />
            Include in Postal Mailings &amp; Labels
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.opt_in_email}
              onChange={(e) => updateForm({ opt_in_email: e.target.checked })}
              className="rounded border-slate-300 text-emerald-600"
            />
            Opt-in Email Updates
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.matching_gift_eligible}
              onChange={(e) => updateForm({ matching_gift_eligible: e.target.checked })}
              className="rounded border-slate-300 text-emerald-600"
            />
            Employer Matching Gift Eligible
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_anonymous_default}
              onChange={(e) => updateForm({ is_anonymous_default: e.target.checked })}
              className="rounded border-slate-300 text-emerald-600"
            />
            Default Anonymous Recognition
          </label>
        </div>

        <div>
          <label className={labelCls}>Stewardship &amp; Relationship Notes</label>
          <textarea
            rows={2}
            className={inputCls}
            value={form.notes}
            onChange={(e) => updateForm({ notes: e.target.value })}
            placeholder="Interests, family notes, preferred thank-you style..."
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            {editingDonor ? 'Close' : 'Cancel'}
          </button>
          <div className="flex items-center gap-2">
            {editingDonor ? (
              <>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100"
                >
                  Save Changes
                </button>
                <button
                  type="button"
                  onClick={handleSaveAndClose}
                  className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700"
                >
                  Save &amp; Close
                </button>
              </>
            ) : (
              <button
                type="submit"
                className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700"
              >
                Create Donor
              </button>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
};

export const DonorsView: React.FC<{
  donors: Donor[];
  donations: Donation[];
  org: OrgSettings;
  onSaveDonor: (input: DonorInput, id?: number) => Promise<void>;
  onDeleteDonor: (id: number) => Promise<void>;
  onOpenNewDonationForDonor: (donorId: number) => void;
  onImportCsv: () => Promise<void>;
  onExportCsv: () => Promise<void>;
}> = ({
  donors,
  donations,
  org,
  onSaveDonor,
  onDeleteDonor,
  onOpenNewDonationForDonor,
  onImportCsv,
  onExportCsv,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [tierFilter, setTierFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('Active');
  const [editingDonor, setEditingDonor] = useState<Donor | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [viewingDonor, setViewingDonor] = useState<Donor | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Donor | null>(null);

  const sym = org.currency_symbol || '$';

  const filtered = donors.filter((d) => {
    if (typeFilter !== 'All' && d.donor_type !== typeFilter) return false;
    if (tierFilter !== 'All' && d.donor_tier !== tierFilter) return false;
    if (statusFilter !== 'All' && d.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hay = [
        d.display_name,
        d.first_name,
        d.last_name,
        d.organization_name,
        d.email,
        d.phone,
        d.city,
        d.state,
        d.tags,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const donorGifts = viewingDonor
    ? donations.filter((dn) => dn.donor_id === viewingDonor.id)
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-600" />
            Donor Directory
          </h1>
          <p className="text-sm text-slate-500">
            Manage personal profiles, contact preferences, lifetime giving, and stewardship history
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onImportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
          >
            <Upload className="w-3.5 h-3.5" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingDonor(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Add Donor
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            className={`${inputCls} pl-9`}
            placeholder="Search name, organization, email, phone, city, tags..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className={inputCls}
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="All">All Donor Types</option>
          <option value="Individual">Individual</option>
          <option value="Household">Household / Couple</option>
          <option value="Business">Business / Corporate</option>
          <option value="Foundation">Foundation</option>
          <option value="Organization">Organization</option>
          <option value="Civic/Religious">Civic / Religious</option>
        </select>
        <select
          className={inputCls}
          value={tierFilter}
          onChange={(e) => setTierFilter(e.target.value)}
        >
          <option value="All">All Stewardship Tiers</option>
          <option value="Standard">Standard</option>
          <option value="Recurring Sustainer">Recurring Sustainer</option>
          <option value="Major Donor">Major Donor</option>
          <option value="Board Member">Board Member</option>
          <option value="Volunteer">Volunteer</option>
          <option value="Legacy Society">Legacy Society</option>
        </select>
        <select
          className={inputCls}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="All">All Statuses</option>
          <option value="Active">Active Only</option>
          <option value="Inactive">Inactive</option>
          <option value="Deceased">Deceased</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Donor / Organization</th>
                <th className="px-4 py-3">Contact &amp; Location</th>
                <th className="px-4 py-3">Tier / Type</th>
                <th className="px-4 py-3 text-right">YTD Giving</th>
                <th className="px-4 py-3 text-right">Lifetime Giving</th>
                <th className="px-4 py-3">Last Gift</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400 text-sm">
                    No donors match the current search filters.
                  </td>
                </tr>
              ) : (
                filtered.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setViewingDonor(d)}
                        className="font-semibold text-slate-900 hover:text-emerald-700 text-left"
                      >
                        {d.display_name}
                      </button>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        {Number(d.pending_thank_you_count) > 0 && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                            {d.pending_thank_you_count} Pending Thank-You
                          </span>
                        )}
                        {d.matching_gift_eligible && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-sky-50 text-sky-700">
                            Match Eligible
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 space-y-0.5">
                      {d.email && <div>{d.email}</div>}
                      {d.phone && <div>{d.phone}</div>}
                      {(d.city || d.state) && (
                        <div className="text-slate-400">
                          {[d.city, d.state].filter(Boolean).join(', ')}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="inline-block font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {d.donor_tier}
                      </span>
                      <div className="text-[11px] text-slate-400 mt-0.5">{d.donor_type}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-700">
                      {formatCurrency(d.ytd_donated, sym)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="font-bold text-slate-900">
                        {formatCurrency(d.total_donated, sym)}
                      </span>
                      <div className="text-[11px] text-slate-400">
                        {d.donation_count || 0} gift{d.donation_count === 1 ? '' : 's'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateDisplay(d.last_donation_date)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenNewDonationForDonor(d.id)}
                          className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
                          title="Record Donation for Donor"
                        >
                          <HeartHandshake className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewingDonor(d)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          title="View Profile & Gift History"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDonor(d);
                            setFormOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          title="Edit Donor"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(d)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete Donor"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Donor Modal */}
      <DonorFormModal
        open={formOpen}
        editingDonor={
          editingDonor
            ? donors.find((x) => x.id === editingDonor.id) || editingDonor
            : null
        }
        donorList={filtered}
        onSelectDonor={(nextDonor) => setEditingDonor(nextDonor)}
        onClose={() => setFormOpen(false)}
        onSave={onSaveDonor}
      />

      {/* Donor Profile & Giving History Modal */}
      <Modal
        open={Boolean(viewingDonor)}
        title={viewingDonor?.display_name || 'Donor Profile'}
        subtitle={`${viewingDonor?.donor_type || ''} • ${viewingDonor?.donor_tier || ''} • Envelope: "${
          viewingDonor?.envelope_name || ''
        }"`}
        maxWidthClass="max-w-4xl"
        onClose={() => setViewingDonor(null)}
      >
        {viewingDonor && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2 text-xs">
                <p className="font-bold uppercase text-slate-500">Contact Details</p>
                {viewingDonor.email && (
                  <div className="flex items-center gap-2 text-slate-700">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    {viewingDonor.email}
                  </div>
                )}
                {viewingDonor.phone && (
                  <div className="flex items-center gap-2 text-slate-700">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    {viewingDonor.phone}
                  </div>
                )}
                {viewingDonor.address_line1 && (
                  <div className="flex items-start gap-2 text-slate-700">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                    <div>
                      <div>{viewingDonor.address_line1}</div>
                      {viewingDonor.address_line2 && <div>{viewingDonor.address_line2}</div>}
                      <div>
                        {[viewingDonor.city, viewingDonor.state, viewingDonor.postal_code]
                          .filter(Boolean)
                          .join(', ')}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-emerald-50/60 rounded-xl p-4 border border-emerald-200 space-y-1">
                <p className="text-xs font-bold uppercase text-emerald-800">Giving Summary</p>
                <p className="text-2xl font-bold text-emerald-950">
                  {formatCurrency(viewingDonor.total_donated, sym)}
                </p>
                <p className="text-xs text-emerald-800">
                  {viewingDonor.donation_count || 0} lifetime gifts • YTD:{' '}
                  {formatCurrency(viewingDonor.ytd_donated, sym)}
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const id = viewingDonor.id;
                      setViewingDonor(null);
                      onOpenNewDonationForDonor(id);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                  >
                    <Plus className="w-3.5 h-3.5" /> Record New Gift
                  </button>
                </div>
              </div>

              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-1.5 text-xs text-slate-600">
                <p className="font-bold uppercase text-slate-500">Preferences &amp; Notes</p>
                <div>Preferred Contact: {viewingDonor.preferred_contact}</div>
                <div>
                  Mail Opt-In: {viewingDonor.opt_in_mail ? 'Yes' : 'No'} • Email Opt-In:{' '}
                  {viewingDonor.opt_in_email ? 'Yes' : 'No'}
                </div>
                {viewingDonor.employer && <div>Employer: {viewingDonor.employer}</div>}
                {viewingDonor.tags && <div>Tags: {viewingDonor.tags}</div>}
                {viewingDonor.notes && (
                  <p className="text-slate-700 italic pt-1 border-t border-slate-200 mt-1">
                    "{viewingDonor.notes}"
                  </p>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-2">
                Complete Donation &amp; Thank-You History ({donorGifts.length})
              </h3>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold uppercase">
                    <tr>
                      <th className="px-3 py-2.5">Receipt #</th>
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">Fund / Campaign</th>
                      <th className="px-3 py-2.5">Method</th>
                      <th className="px-3 py-2.5 text-right">Amount</th>
                      <th className="px-3 py-2.5">Thank-You Letter</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {donorGifts.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-6 text-center text-slate-400">
                          No donations recorded for this donor yet.
                        </td>
                      </tr>
                    ) : (
                      donorGifts.map((g) => (
                        <tr key={g.id}>
                          <td className="px-3 py-2.5 font-mono text-slate-600">
                            {g.receipt_number}
                          </td>
                          <td className="px-3 py-2.5">{formatDateDisplay(g.donation_date)}</td>
                          <td className="px-3 py-2.5">
                            <span className="font-medium text-slate-800">{g.fund_name}</span>
                            {g.campaign_name && (
                              <span className="text-slate-400 block">{g.campaign_name}</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            {g.payment_method}
                            {g.reference_number ? ` (${g.reference_number})` : ''}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                            {formatCurrency(g.amount, sym)}
                          </td>
                          <td className="px-3 py-2.5">
                            <ThankYouBadge
                              status={g.thank_you_status}
                              sentDate={g.thank_you_sent_date}
                            />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Donor Profile"
        message={`Delete "${deleteTarget?.display_name}" and all associated donations? This action cannot be undone.`}
        confirmLabel="Delete Donor"
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeleteDonor(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
