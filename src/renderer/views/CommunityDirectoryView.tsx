import React, { useMemo, useState } from 'react';
import {
  Building2,
  Plus,
  Minus,
  Search,
  Mail,
  Phone,
  MapPin,
  Copy,
  Download,
  Pencil,
  Trash2,
  UserPlus,
  CheckCircle2,
} from 'lucide-react';
import type {
  CommunityCategory,
  CommunityContact,
  CommunityContactInput,
  CommunityStatus,
} from '../../shared/types';
import { toCsvString } from '../../shared/formatters';
import { api } from '../api';
import { ConfirmModal, inputCls, labelCls, Modal } from '../components/ui';

export const COMMUNITY_CATEGORIES: CommunityCategory[] = [
  'Chamber Member',
  'Business Partner',
  'Civic / Government',
  'Media / Press',
  'Newsletter Subscriber',
  'Volunteer / Supporter',
  'Other',
];

export const emptyCommunityContactInput: CommunityContactInput = {
  organization_name: '',
  first_name: '',
  last_name: '',
  title: '',
  email: '',
  phone: '',
  address_line1: '',
  address_line2: '',
  city: '',
  state: '',
  postal_code: '',
  country: 'USA',
  category: 'Chamber Member',
  opt_in_email: true,
  opt_in_mail: true,
  status: 'Active',
  tags: '',
  notes: '',
};

export const CommunityContactFormModal: React.FC<{
  open: boolean;
  editingContact: CommunityContact | null;
  contactList?: CommunityContact[];
  onSelectContact?: (contact: CommunityContact) => void;
  onClose: () => void;
  onSave: (input: CommunityContactInput, id?: number) => Promise<void>;
}> = ({ open, editingContact, contactList = [], onSelectContact, onClose, onSave }) => {
  const [form, setForm] = useState<CommunityContactInput>(emptyCommunityContactInput);
  const [isDirty, setIsDirty] = useState(false);

  const currentIndex = React.useMemo(() => {
    if (!editingContact || contactList.length === 0) return -1;
    return contactList.findIndex((c) => c.id === editingContact.id);
  }, [editingContact, contactList]);

  const canNavigate = Boolean(
    editingContact && onSelectContact && contactList.length > 1 && currentIndex >= 0
  );

  const goToIndex = (targetIdx: number) => {
    if (!onSelectContact || targetIdx < 0 || targetIdx >= contactList.length) return;
    onSelectContact(contactList[targetIdx]);
  };

  React.useEffect(() => {
    if (editingContact) {
      setForm({
        organization_name: editingContact.organization_name,
        first_name: editingContact.first_name,
        last_name: editingContact.last_name,
        title: editingContact.title,
        email: editingContact.email,
        phone: editingContact.phone,
        address_line1: editingContact.address_line1,
        address_line2: editingContact.address_line2,
        city: editingContact.city,
        state: editingContact.state,
        postal_code: editingContact.postal_code,
        country: editingContact.country || 'USA',
        category: editingContact.category,
        opt_in_email: editingContact.opt_in_email,
        opt_in_mail: editingContact.opt_in_mail,
        status: editingContact.status,
        tags: editingContact.tags,
        notes: editingContact.notes,
      });
      setIsDirty(false);
    } else {
      setForm(emptyCommunityContactInput);
      setIsDirty(false);
    }
  }, [editingContact, open]);

  const updateForm = (patch: Partial<CommunityContactInput>) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setIsDirty(true);
  };

  const isValid = Boolean(
    form.organization_name.trim() ||
      form.first_name.trim() ||
      form.last_name.trim() ||
      form.email.trim()
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    await onSave(form, editingContact?.id);
    setIsDirty(false);
    if (!editingContact) {
      onClose();
    }
  };

  const handleSaveAndClose = async () => {
    if (!isValid) return;
    await onSave(form, editingContact?.id);
    setIsDirty(false);
    onClose();
  };

  return (
    <Modal
      open={open}
      title={editingContact ? 'Edit Community Contact' : 'Add Community Contact'}
      subtitle="Chamber of Commerce members, business/civic partners, and newsletter recipients"
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Horizontal Contact Paging Scrollbar ([ - ] [ === Scroll Area === ] [ + ]) */}
        {canNavigate && editingContact && (
          <div
            data-testid="community-edit-pager"
            className="bg-slate-100/90 border border-slate-200 rounded-xl px-3.5 py-2.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800 truncate">
                Contact {currentIndex + 1} of {contactList.length}:{' '}
                <span className="text-emerald-800">{editingContact.display_name}</span>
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
                aria-label="Previous contact"
                disabled={currentIndex <= 0}
                onClick={() => goToIndex(currentIndex - 1)}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs shrink-0"
                title="Previous Contact (-)"
              >
                <Minus className="w-4 h-4" />
              </button>

              <div className="flex-1 flex items-center bg-white border border-slate-300 rounded-lg px-3 h-8 shadow-inner">
                <input
                  type="range"
                  aria-label="Scroll through community contacts"
                  min={0}
                  max={contactList.length - 1}
                  step={1}
                  value={currentIndex}
                  onChange={(e) => goToIndex(Number(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                />
              </div>

              <button
                type="button"
                aria-label="Next contact"
                disabled={currentIndex >= contactList.length - 1}
                onClick={() => goToIndex(currentIndex + 1)}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs shrink-0"
                title="Next Contact (+)"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className={labelCls}>Entity / Organization / Company Name</label>
            <input
              className={inputCls}
              placeholder="e.g. Springfield Chamber of Commerce or Acme Hardware"
              value={form.organization_name}
              onChange={(e) => updateForm({ organization_name: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Contact First Name</label>
            <input
              className={inputCls}
              value={form.first_name}
              onChange={(e) => updateForm({ first_name: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Contact Last Name</label>
            <input
              className={inputCls}
              value={form.last_name}
              onChange={(e) => updateForm({ last_name: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Title / Role</label>
            <input
              className={inputCls}
              placeholder="e.g. Executive Director, Owner"
              value={form.title}
              onChange={(e) => updateForm({ title: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Category</label>
            <select
              className={inputCls}
              value={form.category}
              onChange={(e) =>
                updateForm({ category: e.target.value as CommunityCategory })
              }
            >
              {COMMUNITY_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Email Address</label>
            <input
              type="email"
              className={inputCls}
              placeholder="contact@organization.org"
              value={form.email}
              onChange={(e) => updateForm({ email: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Phone</label>
            <input
              className={inputCls}
              value={form.phone}
              onChange={(e) => updateForm({ phone: e.target.value })}
            />
          </div>
        </div>

        <div className="border-t border-slate-100 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className={labelCls}>Street Address</label>
            <input
              className={inputCls}
              value={form.address_line1}
              onChange={(e) => updateForm({ address_line1: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Address Line 2 (Suite / Unit)</label>
            <input
              className={inputCls}
              value={form.address_line2}
              onChange={(e) => updateForm({ address_line2: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>City</label>
            <input
              className={inputCls}
              value={form.city}
              onChange={(e) => updateForm({ city: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>State</label>
              <input
                className={inputCls}
                value={form.state}
                onChange={(e) => updateForm({ state: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>ZIP / Postal</label>
              <input
                className={inputCls}
                value={form.postal_code}
                onChange={(e) => updateForm({ postal_code: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
          <div>
            <label className={labelCls}>Status</label>
            <select
              className={inputCls}
              value={form.status}
              onChange={(e) =>
                updateForm({ status: e.target.value as CommunityStatus })
              }
            >
              <option value="Active">Active</option>
              <option value="Unsubscribed">Unsubscribed</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div className="sm:col-span-2 flex flex-wrap gap-5 pt-4">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.opt_in_email}
                onChange={(e) => updateForm({ opt_in_email: e.target.checked })}
                className="rounded border-slate-300 text-emerald-600"
              />
              Opt-In for Newsletter / Periodical Emails
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.opt_in_mail}
                onChange={(e) => updateForm({ opt_in_mail: e.target.checked })}
                className="rounded border-slate-300 text-emerald-600"
              />
              Opt-In for Postal Mailings
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Tags (comma-separated)</label>
            <input
              className={inputCls}
              placeholder="e.g. Q1 Newsletter, Downtown, Ribbon Cutting"
              value={form.tags}
              onChange={(e) => updateForm({ tags: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Notes</label>
            <input
              className={inputCls}
              value={form.notes}
              onChange={(e) => updateForm({ notes: e.target.value })}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {editingContact ? 'Close' : 'Cancel'}
          </button>
          <div className="flex items-center gap-2">
            {editingContact ? (
              <>
                <button
                  type="submit"
                  disabled={!isValid}
                  className="px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 disabled:opacity-40"
                >
                  Save Changes
                </button>
                <button
                  type="button"
                  disabled={!isValid}
                  onClick={handleSaveAndClose}
                  className="px-5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-40"
                >
                  Save &amp; Close
                </button>
              </>
            ) : (
              <button
                type="submit"
                disabled={!isValid}
                className="px-5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-40"
              >
                Add Contact
              </button>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
};

export const CommunityDirectoryView: React.FC<{
  contacts: CommunityContact[];
  onSaveContact: (input: CommunityContactInput, id?: number) => Promise<void>;
  onDeleteContact: (id: number) => Promise<void>;
  onPromoteToDonor: (id: number) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}> = ({ contacts, onSaveContact, onDeleteContact, onPromoteToDonor, onNotify }) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('Active');
  const [emailOptInOnly, setEmailOptInOnly] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<CommunityContact | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CommunityContact | null>(null);
  const [promoteTarget, setPromoteTarget] = useState<CommunityContact | null>(null);

  const filtered = useMemo(() => {
    return contacts.filter((c) => {
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (emailOptInOnly && (!c.opt_in_email || !c.email.trim())) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = [
          c.display_name,
          c.organization_name,
          c.first_name,
          c.last_name,
          c.email,
          c.phone,
          c.city,
          c.state,
          c.category,
          c.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [contacts, categoryFilter, statusFilter, emailOptInOnly, search]);

  const newsletterRecipients = useMemo(
    () =>
      filtered.filter(
        (c) => c.status === 'Active' && c.opt_in_email && c.email.trim().length > 0
      ),
    [filtered]
  );

  const handleCopyNewsletterEmails = async () => {
    if (newsletterRecipients.length === 0) {
      onNotify('info', 'No active, email-opted-in contacts match the current filter.');
      return;
    }
    const emails = Array.from(
      new Set(newsletterRecipients.map((c) => c.email.trim()))
    ).join('; ');
    try {
      await navigator.clipboard.writeText(emails);
      onNotify(
        'success',
        `Copied ${newsletterRecipients.length} newsletter email address(es) to clipboard.`
      );
    } catch {
      onNotify('error', 'Unable to copy to clipboard. Use Export Newsletter Emails instead.');
    }
  };

  const handleExportNewsletterEmailsCsv = async () => {
    if (newsletterRecipients.length === 0) {
      onNotify('info', 'No active, email-opted-in contacts match the current filter.');
      return;
    }
    const csv = toCsvString(
      ['Email', 'First Name', 'Last Name', 'Organization', 'Title', 'Category', 'Tags'],
      newsletterRecipients.map((c) => [
        c.email,
        c.first_name,
        c.last_name,
        c.organization_name,
        c.title,
        c.category,
        c.tags,
      ])
    );
    const res = await api.saveCsvFile('Habitat-Track-Newsletter-Emails.csv', csv);
    if (!res.canceled) {
      onNotify(
        'success',
        `Exported ${newsletterRecipients.length} newsletter email(s) to ${res.filePath}`
      );
    }
  };

  const activeEmailReadyCount = contacts.filter(
    (c) => c.status === 'Active' && c.opt_in_email && c.email.trim()
  ).length;
  const chamberCount = contacts.filter((c) => c.category === 'Chamber Member').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-emerald-600" />
            Community Directory
          </h1>
          <p className="text-sm text-slate-500">
            Chamber of Commerce members, local business &amp; civic partners, and periodical newsletter recipients
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyNewsletterEmails}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
          >
            <Copy className="w-3.5 h-3.5 text-emerald-600" />
            Copy Newsletter Emails ({newsletterRecipients.length})
          </button>
          <button
            type="button"
            onClick={handleExportNewsletterEmailsCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            Export Newsletter Emails
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingContact(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Add Contact
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Total Community Contacts
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{contacts.length}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Newsletter Email Ready
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            {activeEmailReadyCount}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Chamber Members
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{chamberCount}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            className={`${inputCls} pl-9`}
            placeholder="Search organization, contact, email, city, or tags..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className={`${inputCls} w-auto min-w-[180px]`}
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="All">All Categories</option>
          {COMMUNITY_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          className={`${inputCls} w-auto min-w-[140px]`}
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="All">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Unsubscribed">Unsubscribed</option>
          <option value="Inactive">Inactive</option>
        </select>
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer px-2">
          <input
            type="checkbox"
            checked={emailOptInOnly}
            onChange={(e) => setEmailOptInOnly(e.target.checked)}
            className="rounded border-slate-300 text-emerald-600"
          />
          Email Opt-In Only
        </label>
      </div>

      {/* Directory Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Organization / Contact</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Email &amp; Phone</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Opt-In</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No community contacts match your current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const personName = [c.first_name, c.last_name].filter(Boolean).join(' ');
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {c.organization_name || personName || `Contact #${c.id}`}
                        </div>
                        {c.organization_name && personName && (
                          <div className="text-xs text-slate-500">
                            {personName}
                            {c.title ? ` • ${c.title}` : ''}
                          </div>
                        )}
                        {!c.organization_name && c.title && (
                          <div className="text-xs text-slate-500">{c.title}</div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                          {c.category}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 space-y-0.5">
                        {c.email && (
                          <div className="flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-slate-400" />
                            <span>{c.email}</span>
                          </div>
                        )}
                        {c.phone && (
                          <div className="flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            <span>{c.phone}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {(c.city || c.state) && (
                          <div className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>
                              {[c.city, c.state].filter(Boolean).join(', ')}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="flex flex-wrap gap-1">
                          {c.opt_in_email && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium">
                              <CheckCircle2 className="w-3 h-3" />
                              Email
                            </span>
                          )}
                          {c.opt_in_mail && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 font-medium">
                              Mail
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${
                            c.status === 'Active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : c.status === 'Unsubscribed'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Edit Contact"
                            aria-label={`Edit ${c.display_name}`}
                            onClick={() => {
                              setEditingContact(c);
                              setFormOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            title="Promote to Donor"
                            aria-label={`Promote ${c.display_name} to Donor`}
                            onClick={() => setPromoteTarget(c)}
                            className="p-1.5 rounded-lg text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50"
                          >
                            <UserPlus className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            title="Delete Contact"
                            aria-label={`Delete ${c.display_name}`}
                            onClick={() => setDeleteTarget(c)}
                            className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CommunityContactFormModal
        open={formOpen}
        editingContact={editingContact}
        contactList={filtered}
        onSelectContact={(c) => setEditingContact(c)}
        onClose={() => {
          setFormOpen(false);
          setEditingContact(null);
        }}
        onSave={onSaveContact}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Community Contact"
        message={`Are you sure you want to remove "${deleteTarget?.display_name}" from the Community Directory?`}
        confirmLabel="Delete Contact"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeleteContact(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />

      <ConfirmModal
        open={Boolean(promoteTarget)}
        title="Promote to Donor"
        message={`Create a Donor profile in the Donors Directory using "${promoteTarget?.display_name}"? The contact will also remain in the Community Directory.`}
        confirmLabel="Create Donor Profile"
        onCancel={() => setPromoteTarget(null)}
        onConfirm={async () => {
          if (promoteTarget) {
            await onPromoteToDonor(promoteTarget.id);
            setPromoteTarget(null);
          }
        }}
      />
    </div>
  );
};
