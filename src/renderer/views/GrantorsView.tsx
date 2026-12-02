import React, { useState } from 'react';
import {
  Landmark,
  Plus,
  Search,
  Pencil,
  Trash2,
  Eye,
  Award,
  Globe,
  Mail,
  Phone,
} from 'lucide-react';
import type {
  GrantApplication,
  Grantor,
  GrantorInput,
  GrantorRelationship,
  GrantorType,
  OrgSettings,
} from '../../shared/types';
import { formatCurrency, formatDateDisplay } from '../../shared/formatters';
import { ConfirmModal, GrantStatusBadge, inputCls, labelCls, Modal } from '../components/ui';

const emptyGrantor: GrantorInput = {
  organization_name: '',
  grantor_type: 'Private Foundation',
  contact_name: '',
  contact_title: '',
  email: '',
  phone: '',
  website: '',
  portal_url: '',
  ein: '',
  address_line1: '',
  address_line2: '',
  city: '',
  state: '',
  postal_code: '',
  country: 'USA',
  typical_grant_min: 5000,
  typical_grant_max: 50000,
  focus_areas: '',
  application_guidelines: '',
  relationship_status: 'Prospect',
  notes: '',
};

export const GrantorFormModal: React.FC<{
  open: boolean;
  editingGrantor: Grantor | null;
  onClose: () => void;
  onSave: (input: GrantorInput, id?: number) => Promise<void>;
}> = ({ open, editingGrantor, onClose, onSave }) => {
  const [form, setForm] = useState<GrantorInput>(emptyGrantor);

  React.useEffect(() => {
    if (editingGrantor) {
      setForm({
        organization_name: editingGrantor.organization_name,
        grantor_type: editingGrantor.grantor_type,
        contact_name: editingGrantor.contact_name,
        contact_title: editingGrantor.contact_title,
        email: editingGrantor.email,
        phone: editingGrantor.phone,
        website: editingGrantor.website,
        portal_url: editingGrantor.portal_url,
        ein: editingGrantor.ein,
        address_line1: editingGrantor.address_line1,
        address_line2: editingGrantor.address_line2,
        city: editingGrantor.city,
        state: editingGrantor.state,
        postal_code: editingGrantor.postal_code,
        country: editingGrantor.country || 'USA',
        typical_grant_min: editingGrantor.typical_grant_min,
        typical_grant_max: editingGrantor.typical_grant_max,
        focus_areas: editingGrantor.focus_areas,
        application_guidelines: editingGrantor.application_guidelines,
        relationship_status: editingGrantor.relationship_status,
        notes: editingGrantor.notes,
      });
    } else {
      setForm(emptyGrantor);
    }
  }, [editingGrantor, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.organization_name.trim()) return;
    await onSave(form, editingGrantor?.id);
    onClose();
  };

  return (
    <Modal
      open={open}
      title={editingGrantor ? 'Edit Grantor Organization' : 'Add New Grantor'}
      subtitle="Track foundations, corporate giving programs, government agencies, and funding guidelines"
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className={labelCls}>Grantor / Foundation Name *</label>
            <input
              required
              className={inputCls}
              value={form.organization_name}
              onChange={(e) => setForm({ ...form, organization_name: e.target.value })}
              placeholder="e.g., Great Lakes Family Foundation"
            />
          </div>
          <div>
            <label className={labelCls}>Grantor Type</label>
            <select
              className={inputCls}
              value={form.grantor_type}
              onChange={(e) =>
                setForm({ ...form, grantor_type: e.target.value as GrantorType })
              }
            >
              <option value="Private Foundation">Private Foundation</option>
              <option value="Community Foundation">Community Foundation</option>
              <option value="Corporate Giving">Corporate Giving</option>
              <option value="State / Local Government">State / Local Government</option>
              <option value="Federal Government">Federal Government</option>
              <option value="Charitable Trust">Charitable Trust</option>
              <option value="Service Club / Other">Service Club / Other</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className={labelCls}>Relationship Status</label>
            <select
              className={inputCls}
              value={form.relationship_status}
              onChange={(e) =>
                setForm({
                  ...form,
                  relationship_status: e.target.value as GrantorRelationship,
                })
              }
            >
              <option value="Prospect">Prospect</option>
              <option value="Active Partner">Active Partner</option>
              <option value="Past Funder">Past Funder</option>
              <option value="Invitation Only">Invitation Only</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>EIN / Tax ID</label>
            <input
              className={inputCls}
              value={form.ein}
              onChange={(e) => setForm({ ...form, ein: e.target.value })}
              placeholder="36-XXXXXXX"
            />
          </div>
          <div>
            <label className={labelCls}>Typical Min Grant ($)</label>
            <input
              type="number"
              min="0"
              className={inputCls}
              value={form.typical_grant_min}
              onChange={(e) => setForm({ ...form, typical_grant_min: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className={labelCls}>Typical Max Grant ($)</label>
            <input
              type="number"
              min="0"
              className={inputCls}
              value={form.typical_grant_max}
              onChange={(e) => setForm({ ...form, typical_grant_max: Number(e.target.value) })}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className={labelCls}>Program Officer / Contact</label>
            <input
              className={inputCls}
              value={form.contact_name}
              onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
              placeholder="Barbara Henderson"
            />
          </div>
          <div>
            <label className={labelCls}>Contact Title</label>
            <input
              className={inputCls}
              value={form.contact_title}
              onChange={(e) => setForm({ ...form, contact_title: e.target.value })}
              placeholder="Senior Program Officer"
            />
          </div>
          <div>
            <label className={labelCls}>Email</label>
            <input
              type="email"
              className={inputCls}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Phone</label>
            <input
              className={inputCls}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Website URL</label>
            <input
              className={inputCls}
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              placeholder="https://..."
            />
          </div>
          <div>
            <label className={labelCls}>Online Grant Portal URL</label>
            <input
              className={inputCls}
              value={form.portal_url}
              onChange={(e) => setForm({ ...form, portal_url: e.target.value })}
              placeholder="https://grants..."
            />
          </div>
        </div>

        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Grantor Mailing Address
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              className={inputCls}
              value={form.address_line1}
              onChange={(e) => setForm({ ...form, address_line1: e.target.value })}
              placeholder="Address Line 1"
            />
            <input
              className={inputCls}
              value={form.address_line2}
              onChange={(e) => setForm({ ...form, address_line2: e.target.value })}
              placeholder="Suite / Floor / Line 2"
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <input
              className={inputCls}
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              placeholder="City"
            />
            <input
              className={inputCls}
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              placeholder="State"
            />
            <input
              className={inputCls}
              value={form.postal_code}
              onChange={(e) => setForm({ ...form, postal_code: e.target.value })}
              placeholder="ZIP / Postal"
            />
            <input
              className={inputCls}
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              placeholder="Country"
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Funding Priorities &amp; Focus Areas</label>
          <input
            className={inputCls}
            value={form.focus_areas}
            onChange={(e) => setForm({ ...form, focus_areas: e.target.value })}
            placeholder="e.g., Youth Literacy, Food Security, Capital Grants"
          />
        </div>

        <div>
          <label className={labelCls}>Application Cycles &amp; Guidelines</label>
          <textarea
            rows={2}
            className={inputCls}
            value={form.application_guidelines}
            onChange={(e) => setForm({ ...form, application_guidelines: e.target.value })}
            placeholder="Cycle deadlines, LOI instructions, required attachments..."
          />
        </div>

        <div>
          <label className={labelCls}>Stewardship Notes</label>
          <textarea
            rows={2}
            className={inputCls}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
          >
            {editingGrantor ? 'Save Grantor' : 'Create Grantor'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export const GrantorsView: React.FC<{
  grantors: Grantor[];
  grants: GrantApplication[];
  org: OrgSettings;
  onSaveGrantor: (input: GrantorInput, id?: number) => Promise<void>;
  onDeleteGrantor: (id: number) => Promise<void>;
  onOpenNewGrantForGrantor: (grantorId: number) => void;
}> = ({
  grantors,
  grants,
  org,
  onSaveGrantor,
  onDeleteGrantor,
  onOpenNewGrantForGrantor,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [relFilter, setRelFilter] = useState('All');
  const [formOpen, setFormOpen] = useState(false);
  const [editingGrantor, setEditingGrantor] = useState<Grantor | null>(null);
  const [viewingGrantor, setViewingGrantor] = useState<Grantor | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Grantor | null>(null);

  const sym = org.currency_symbol || '$';

  const filtered = grantors.filter((g) => {
    if (typeFilter !== 'All' && g.grantor_type !== typeFilter) return false;
    if (relFilter !== 'All' && g.relationship_status !== relFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hay = [
        g.organization_name,
        g.contact_name,
        g.focus_areas,
        g.city,
        g.state,
        g.ein,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const grantorApps = viewingGrantor
    ? grants.filter((ga) => ga.grantor_id === viewingGrantor.id)
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Landmark className="w-5 h-5 text-indigo-600" />
            Grantors &amp; Institutional Funders
          </h1>
          <p className="text-sm text-slate-500">
            Manage foundations, corporate philanthropy programs, government agencies, and funding guidelines
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingGrantor(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-xs"
        >
          <Plus className="w-4 h-4" />
          Add Grantor Organization
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            className={`${inputCls} pl-9`}
            placeholder="Search foundation, officer, focus areas, city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className={inputCls}
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="All">All Grantor Types</option>
          <option value="Private Foundation">Private Foundation</option>
          <option value="Community Foundation">Community Foundation</option>
          <option value="Corporate Giving">Corporate Giving</option>
          <option value="State / Local Government">State / Local Government</option>
          <option value="Federal Government">Federal Government</option>
          <option value="Charitable Trust">Charitable Trust</option>
        </select>
        <select
          className={inputCls}
          value={relFilter}
          onChange={(e) => setRelFilter(e.target.value)}
        >
          <option value="All">All Relationships</option>
          <option value="Active Partner">Active Partner</option>
          <option value="Prospect">Prospect</option>
          <option value="Past Funder">Past Funder</option>
          <option value="Invitation Only">Invitation Only</option>
          <option value="Inactive">Inactive</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Grantor Organization</th>
                <th className="px-4 py-3">Program Contact</th>
                <th className="px-4 py-3">Typical Range</th>
                <th className="px-4 py-3 text-center">Applications</th>
                <th className="px-4 py-3 text-right">Total Awarded</th>
                <th className="px-4 py-3 text-right">Funds Received</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    No grantors match your current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((gr) => (
                  <tr key={gr.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setViewingGrantor(gr)}
                        className="font-semibold text-slate-900 hover:text-indigo-700 text-left"
                      >
                        {gr.organization_name}
                      </button>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-slate-500">
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-medium">
                          {gr.grantor_type}
                        </span>
                        <span>• {gr.relationship_status}</span>
                      </div>
                      {gr.focus_areas && (
                        <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                          Focus: {gr.focus_areas}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {gr.contact_name && (
                        <div className="font-medium text-slate-800">{gr.contact_name}</div>
                      )}
                      {gr.email && <div>{gr.email}</div>}
                      {gr.phone && <div className="text-slate-400">{gr.phone}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {gr.typical_grant_max > 0
                        ? `${formatCurrency(gr.typical_grant_min, sym).replace(
                            '.00',
                            ''
                          )} – ${formatCurrency(gr.typical_grant_max, sym).replace('.00', '')}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-center text-xs">
                      <span className="font-bold text-slate-800">
                        {gr.applications_count || 0}
                      </span>
                      {Number(gr.awarded_count) > 0 && (
                        <span className="text-emerald-700 block text-[11px]">
                          {gr.awarded_count} won
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatCurrency(gr.total_awarded, sym)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-700">
                      {formatCurrency(gr.total_received, sym)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenNewGrantForGrantor(gr.id)}
                          className="p-1.5 rounded-lg text-indigo-700 hover:bg-indigo-50"
                          title="New Grant Application for Grantor"
                        >
                          <Award className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewingGrantor(gr)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          title="View Grantor Details & Grants"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingGrantor(gr);
                            setFormOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          title="Edit Grantor"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(gr)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete Grantor"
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

      <GrantorFormModal
        open={formOpen}
        editingGrantor={editingGrantor}
        onClose={() => setFormOpen(false)}
        onSave={onSaveGrantor}
      />

      {/* Grantor Detail Modal */}
      <Modal
        open={Boolean(viewingGrantor)}
        title={viewingGrantor?.organization_name || 'Grantor Profile'}
        subtitle={`${viewingGrantor?.grantor_type || ''} • ${
          viewingGrantor?.relationship_status || ''
        }`}
        maxWidthClass="max-w-4xl"
        onClose={() => setViewingGrantor(null)}
      >
        {viewingGrantor && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-1.5">
                <p className="font-bold uppercase text-slate-500">Contact &amp; Portal</p>
                {viewingGrantor.contact_name && (
                  <div className="font-semibold text-slate-900">
                    {viewingGrantor.contact_name}
                    {viewingGrantor.contact_title ? ` — ${viewingGrantor.contact_title}` : ''}
                  </div>
                )}
                {viewingGrantor.email && (
                  <div className="flex items-center gap-1.5 text-slate-700">
                    <Mail className="w-3.5 h-3.5 text-slate-400" /> {viewingGrantor.email}
                  </div>
                )}
                {viewingGrantor.phone && (
                  <div className="flex items-center gap-1.5 text-slate-700">
                    <Phone className="w-3.5 h-3.5 text-slate-400" /> {viewingGrantor.phone}
                  </div>
                )}
                {viewingGrantor.website && (
                  <div className="flex items-center gap-1.5 text-indigo-700">
                    <Globe className="w-3.5 h-3.5" /> {viewingGrantor.website}
                  </div>
                )}
                {viewingGrantor.ein && <div>EIN: {viewingGrantor.ein}</div>}
              </div>

              <div className="bg-indigo-50/50 rounded-xl p-4 border border-indigo-200 space-y-1.5">
                <p className="font-bold uppercase text-indigo-900">Guidelines &amp; Priorities</p>
                {viewingGrantor.focus_areas && (
                  <div>
                    <strong>Focus Areas:</strong> {viewingGrantor.focus_areas}
                  </div>
                )}
                {viewingGrantor.application_guidelines && (
                  <div className="text-slate-700">{viewingGrantor.application_guidelines}</div>
                )}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const gId = viewingGrantor.id;
                      setViewingGrantor(null);
                      onOpenNewGrantForGrantor(gId);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700"
                  >
                    <Plus className="w-3.5 h-3.5" /> Track New Grant Application
                  </button>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-2">
                Grant Applications &amp; Awards ({grantorApps.length})
              </h3>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold uppercase">
                    <tr>
                      <th className="px-3 py-2.5">Proposal Title</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Deadline</th>
                      <th className="px-3 py-2.5 text-right">Requested</th>
                      <th className="px-3 py-2.5 text-right">Awarded</th>
                      <th className="px-3 py-2.5 text-right">Received</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {grantorApps.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-6 text-center text-slate-400">
                          No grant applications recorded for this grantor yet.
                        </td>
                      </tr>
                    ) : (
                      grantorApps.map((ga) => (
                        <tr key={ga.id}>
                          <td className="px-3 py-2.5 font-semibold text-slate-900">
                            {ga.grant_title}
                          </td>
                          <td className="px-3 py-2.5">
                            <GrantStatusBadge status={ga.status} />
                          </td>
                          <td className="px-3 py-2.5">
                            {formatDateDisplay(ga.application_deadline)}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {formatCurrency(ga.amount_requested, sym)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold">
                            {formatCurrency(ga.amount_awarded, sym)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold text-emerald-700">
                            {formatCurrency(ga.amount_received, sym)}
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
        title="Delete Grantor Organization"
        message={`Delete "${deleteTarget?.organization_name}" and all linked grant applications and disbursement records?`}
        confirmLabel="Delete Grantor"
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeleteGrantor(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
