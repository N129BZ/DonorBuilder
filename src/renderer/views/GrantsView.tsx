import React, { useState } from 'react';
import {
  Award,
  Plus,
  Search,
  Download,
  Pencil,
  Trash2,
  Banknote,
  CalendarClock,
} from 'lucide-react';
import type {
  Fund,
  GrantApplication,
  GrantApplicationInput,
  Grantor,
  GrantPayment,
  GrantPaymentInput,
  GrantStatus,
  OrgSettings,
} from '../../shared/types';
import { formatCurrency, formatDateDisplay } from '../../shared/formatters';
import { ConfirmModal, GrantStatusBadge, inputCls, labelCls, Modal } from '../components/ui';

const todayIso = () => new Date().toISOString().slice(0, 10);

export const GrantFormModal: React.FC<{
  open: boolean;
  editingGrant: GrantApplication | null;
  preselectedGrantorId?: number | null;
  grantors: Grantor[];
  funds: Fund[];
  org: OrgSettings;
  onClose: () => void;
  onSave: (input: GrantApplicationInput, id?: number) => Promise<void>;
}> = ({
  open,
  editingGrant,
  preselectedGrantorId,
  grantors,
  funds,
  org,
  onClose,
  onSave,
}) => {
  const makeDefault = (grantorId?: number | null): GrantApplicationInput => ({
    grantor_id: grantorId || grantors[0]?.id || 0,
    fund_id: funds[0]?.id ?? null,
    grant_title: '',
    grant_number: '',
    program_area: '',
    status: 'Drafting',
    loi_due_date: '',
    application_deadline: '',
    submitted_date: '',
    decision_date: '',
    project_start_date: '',
    project_end_date: '',
    next_report_due_date: '',
    amount_requested: 25000,
    amount_awarded: 0,
    match_required: 0,
    lead_writer: org.signatory_name || '',
    restrictions: '',
    reporting_requirements: '',
    acknowledgment_sent: false,
    acknowledgment_date: '',
    notes: '',
  });

  const [form, setForm] = useState<GrantApplicationInput>(() =>
    makeDefault(preselectedGrantorId)
  );

  React.useEffect(() => {
    if (editingGrant) {
      setForm({
        grantor_id: editingGrant.grantor_id,
        fund_id: editingGrant.fund_id,
        grant_title: editingGrant.grant_title,
        grant_number: editingGrant.grant_number,
        program_area: editingGrant.program_area,
        status: editingGrant.status,
        loi_due_date: editingGrant.loi_due_date,
        application_deadline: editingGrant.application_deadline,
        submitted_date: editingGrant.submitted_date,
        decision_date: editingGrant.decision_date,
        project_start_date: editingGrant.project_start_date,
        project_end_date: editingGrant.project_end_date,
        next_report_due_date: editingGrant.next_report_due_date,
        amount_requested: editingGrant.amount_requested,
        amount_awarded: editingGrant.amount_awarded,
        match_required: editingGrant.match_required,
        lead_writer: editingGrant.lead_writer,
        restrictions: editingGrant.restrictions,
        reporting_requirements: editingGrant.reporting_requirements,
        acknowledgment_sent: editingGrant.acknowledgment_sent,
        acknowledgment_date: editingGrant.acknowledgment_date,
        notes: editingGrant.notes,
      });
    } else {
      setForm(makeDefault(preselectedGrantorId));
    }
  }, [editingGrant, preselectedGrantorId, open, grantors, funds]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.grantor_id || !form.grant_title.trim()) return;
    await onSave(form, editingGrant?.id);
    onClose();
  };

  return (
    <Modal
      open={open}
      title={editingGrant ? 'Edit Grant Application / Award' : 'New Grant Application'}
      subtitle="Track proposals from initial prospect & LOI through award, compliance reporting, and disbursement"
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      {grantors.length === 0 ? (
        <div className="p-6 text-center text-sm text-slate-600">
          Please add at least one Grantor Organization first.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className={labelCls}>Grantor / Funder *</label>
              <select
                required
                className={inputCls}
                value={form.grantor_id}
                onChange={(e) => setForm({ ...form, grantor_id: Number(e.target.value) })}
              >
                {grantors.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.organization_name} ({g.grantor_type})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Pipeline / Award Status</label>
              <select
                className={inputCls}
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as GrantStatus })
                }
              >
                <option value="Researching">Researching</option>
                <option value="LOI Submitted">LOI Submitted</option>
                <option value="Drafting">Drafting Proposal</option>
                <option value="Submitted">Submitted</option>
                <option value="Under Review">Under Review</option>
                <option value="Awarded">Awarded</option>
                <option value="Active">Active / In Progress</option>
                <option value="Reporting Due">Reporting Due</option>
                <option value="Completed">Completed / Closed</option>
                <option value="Declined">Declined</option>
                <option value="Withdrawn">Withdrawn</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className={labelCls}>Grant / Proposal Title *</label>
              <input
                required
                className={inputCls}
                value={form.grant_title}
                onChange={(e) => setForm({ ...form, grant_title: e.target.value })}
                placeholder="e.g., 2027 Youth STEM & Reading Expansion"
              />
            </div>
            <div>
              <label className={labelCls}>Funder Grant / Ref #</label>
              <input
                className={inputCls}
                value={form.grant_number}
                onChange={(e) => setForm({ ...form, grant_number: e.target.value })}
                placeholder="GLFF-2027-01"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Target Fund</label>
              <select
                className={inputCls}
                value={form.fund_id ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    fund_id: e.target.value ? Number(e.target.value) : null,
                  })
                }
              >
                <option value="">General Operating</option>
                {funds.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Program Area</label>
              <input
                className={inputCls}
                value={form.program_area}
                onChange={(e) => setForm({ ...form, program_area: e.target.value })}
                placeholder="Education, Nutrition, Capital..."
              />
            </div>
            <div>
              <label className={labelCls}>Lead Grant Writer</label>
              <input
                className={inputCls}
                value={form.lead_writer}
                onChange={(e) => setForm({ ...form, lead_writer: e.target.value })}
              />
            </div>
          </div>

          {/* Financials */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-indigo-50/50 p-3.5 rounded-xl border border-indigo-200">
            <div>
              <label className={labelCls}>Amount Requested ($)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className={inputCls}
                value={form.amount_requested}
                onChange={(e) =>
                  setForm({ ...form, amount_requested: Number(e.target.value) })
                }
              />
            </div>
            <div>
              <label className={labelCls}>Amount Awarded ($)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className={inputCls}
                value={form.amount_awarded}
                onChange={(e) =>
                  setForm({ ...form, amount_awarded: Number(e.target.value) })
                }
              />
            </div>
            <div>
              <label className={labelCls}>Matching Funds Required ($)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className={inputCls}
                value={form.match_required}
                onChange={(e) =>
                  setForm({ ...form, match_required: Number(e.target.value) })
                }
              />
            </div>
          </div>

          {/* Key Dates */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className={labelCls}>LOI Due Date</label>
              <input
                type="date"
                className={inputCls}
                value={form.loi_due_date}
                onChange={(e) => setForm({ ...form, loi_due_date: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Proposal Deadline</label>
              <input
                type="date"
                className={inputCls}
                value={form.application_deadline}
                onChange={(e) => setForm({ ...form, application_deadline: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Date Submitted</label>
              <input
                type="date"
                className={inputCls}
                value={form.submitted_date}
                onChange={(e) => setForm({ ...form, submitted_date: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Decision / Award Date</label>
              <input
                type="date"
                className={inputCls}
                value={form.decision_date}
                onChange={(e) => setForm({ ...form, decision_date: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Grant Period Start</label>
              <input
                type="date"
                className={inputCls}
                value={form.project_start_date}
                onChange={(e) => setForm({ ...form, project_start_date: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Grant Period End</label>
              <input
                type="date"
                className={inputCls}
                value={form.project_end_date}
                onChange={(e) => setForm({ ...form, project_end_date: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Next Compliance Report Due</label>
              <input
                type="date"
                className={inputCls}
                value={form.next_report_due_date}
                onChange={(e) => setForm({ ...form, next_report_due_date: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Grant Restrictions &amp; Budget Terms</label>
              <textarea
                rows={2}
                className={inputCls}
                value={form.restrictions}
                onChange={(e) => setForm({ ...form, restrictions: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Deliverables &amp; Reporting Requirements</label>
              <textarea
                rows={2}
                className={inputCls}
                value={form.reporting_requirements}
                onChange={(e) =>
                  setForm({ ...form, reporting_requirements: e.target.value })
                }
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.acknowledgment_sent}
                onChange={(e) =>
                  setForm({
                    ...form,
                    acknowledgment_sent: e.target.checked,
                    acknowledgment_date:
                      e.target.checked && !form.acknowledgment_date
                        ? todayIso()
                        : form.acknowledgment_date,
                  })
                }
                className="rounded border-slate-300 text-indigo-600"
              />
              Signed Grant Agreement / Award Thank-You Sent
            </label>
            {form.acknowledgment_sent && (
              <input
                type="date"
                className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                value={form.acknowledgment_date}
                onChange={(e) => setForm({ ...form, acknowledgment_date: e.target.value })}
              />
            )}
          </div>

          <div>
            <label className={labelCls}>Notes</label>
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
              {editingGrant ? 'Save Grant Changes' : 'Save Grant Application'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export const GrantsView: React.FC<{
  grants: GrantApplication[];
  grantPayments: GrantPayment[];
  grantors: Grantor[];
  funds: Fund[];
  org: OrgSettings;
  onSaveGrant: (input: GrantApplicationInput, id?: number) => Promise<void>;
  onDeleteGrant: (id: number) => Promise<void>;
  onCreateGrantPayment: (input: GrantPaymentInput) => Promise<void>;
  onDeleteGrantPayment: (id: number) => Promise<void>;
  onExportCsv: () => Promise<void>;
}> = ({
  grants,
  grantPayments,
  grantors,
  funds,
  org,
  onSaveGrant,
  onDeleteGrant,
  onCreateGrantPayment,
  onDeleteGrantPayment,
  onExportCsv,
}) => {
  const [tab, setTab] = useState<'all' | 'pipeline' | 'awarded' | 'payments'>('all');
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingGrant, setEditingGrant] = useState<GrantApplication | null>(null);
  const [managingPaymentsGrant, setManagingPaymentsGrant] =
    useState<GrantApplication | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GrantApplication | null>(null);

  // Payment form inside Grant Disbursements modal
  const [payDate, setPayDate] = useState(todayIso());
  const [payAmount, setPayAmount] = useState(10000);
  const [payMethod, setPayMethod] = useState('ACH / Wire Transfer');
  const [payRef, setPayRef] = useState('');
  const [payThankYou, setPayThankYou] = useState(true);
  const [payNotes, setPayNotes] = useState('');

  const sym = org.currency_symbol || '$';

  const pipelineStatuses = new Set([
    'Researching',
    'LOI Submitted',
    'Drafting',
    'Submitted',
    'Under Review',
  ]);
  const awardedStatuses = new Set(['Awarded', 'Active', 'Reporting Due', 'Completed']);

  const filteredGrants = grants.filter((g) => {
    if (tab === 'pipeline' && !pipelineStatuses.has(g.status)) return false;
    if (tab === 'awarded' && !awardedStatuses.has(g.status)) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hay = [
        g.grant_title,
        g.grantor_name,
        g.grant_number,
        g.program_area,
        g.lead_writer,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const totalPipelineReq = grants
    .filter((g) => pipelineStatuses.has(g.status))
    .reduce((acc, g) => acc + g.amount_requested, 0);
  const totalAwarded = grants
    .filter((g) => awardedStatuses.has(g.status))
    .reduce((acc, g) => acc + g.amount_awarded, 0);
  const totalReceived = grantPayments.reduce((acc, p) => acc + p.amount, 0);
  const receivableBalance = Math.max(0, totalAwarded - totalReceived);

  const activeGrantForModal = managingPaymentsGrant
    ? grants.find((g) => g.id === managingPaymentsGrant.id) || managingPaymentsGrant
    : null;
  const activeModalPayments = activeGrantForModal
    ? grantPayments.filter((p) => p.grant_id === activeGrantForModal.id)
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Award className="w-5 h-5 text-indigo-600" />
            Grant Applications &amp; Grants Received
          </h1>
          <p className="text-sm text-slate-500">
            Manage grant proposals, award agreements, installment disbursements received, and compliance deadlines
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export Grants CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingGrant(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-xs"
          >
            <Plus className="w-4 h-4" />
            New Grant Application
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <span className="text-xs font-semibold uppercase text-slate-500">
            Pending Pipeline Requested
          </span>
          <p className="text-xl font-bold text-slate-900 mt-1">
            {formatCurrency(totalPipelineReq, sym)}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <span className="text-xs font-semibold uppercase text-indigo-600">
            Total Grants Awarded
          </span>
          <p className="text-xl font-bold text-indigo-950 mt-1">
            {formatCurrency(totalAwarded, sym)}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <span className="text-xs font-semibold uppercase text-emerald-700">
            Grant Funds Received
          </span>
          <p className="text-xl font-bold text-emerald-800 mt-1">
            {formatCurrency(totalReceived, sym)}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <span className="text-xs font-semibold uppercase text-amber-700">
            Scheduled Award Balance
          </span>
          <p className="text-xl font-bold text-amber-800 mt-1">
            {formatCurrency(receivableBalance, sym)}
          </p>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          {[
            { id: 'all', label: `All Applications (${grants.length})` },
            {
              id: 'pipeline',
              label: `Active Proposals (${
                grants.filter((g) => pipelineStatuses.has(g.status)).length
              })`,
            },
            {
              id: 'awarded',
              label: `Grants Awarded (${
                grants.filter((g) => awardedStatuses.has(g.status)).length
              })`,
            },
            {
              id: 'payments',
              label: `Grants Received Ledger (${grantPayments.length})`,
            },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                tab === t.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab !== 'payments' && (
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className={`${inputCls} pl-9 py-1.5 text-xs`}
              placeholder="Search grant title, grantor, ref #..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        )}
      </div>

      {tab === 'payments' ? (
        /* Disbursements Received Ledger */
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Date Received</th>
                <th className="px-4 py-3">Grantor &amp; Grant Title</th>
                <th className="px-4 py-3">Method / Reference</th>
                <th className="px-4 py-3 text-right">Disbursement Amount</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {grantPayments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    No grant payment disbursements recorded yet.
                  </td>
                </tr>
              ) : (
                grantPayments.map((gp) => (
                  <tr key={gp.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-xs font-medium text-slate-800 whitespace-nowrap">
                      {formatDateDisplay(gp.payment_date)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 text-sm">
                        {gp.grantor_name}
                      </div>
                      <div className="text-xs text-slate-500">{gp.grant_title}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>{gp.payment_method}</div>
                      {gp.reference_number && (
                        <div className="font-mono text-[11px] text-slate-400">
                          {gp.reference_number}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-700">
                      {formatCurrency(gp.amount, sym)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{gp.notes || '—'}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteGrantPayment(gp.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Delete Disbursement"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* Grant Applications & Awards Table */
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Grant Title &amp; Grantor</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Key Dates</th>
                  <th className="px-4 py-3 text-right">Requested</th>
                  <th className="px-4 py-3 text-right">Awarded</th>
                  <th className="px-4 py-3 text-right">Received</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredGrants.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                      No grant applications match the selected filter.
                    </td>
                  </tr>
                ) : (
                  filteredGrants.map((g) => (
                    <tr key={g.id} className="hover:bg-slate-50/80 transition">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{g.grant_title}</div>
                        <div className="text-xs text-slate-500">
                          {g.grantor_name}
                          {g.grant_number ? ` • #${g.grant_number}` : ''}
                          {g.fund_name ? ` • ${g.fund_name}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <GrantStatusBadge status={g.status} />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {g.application_deadline && (
                          <div>Due: {formatDateDisplay(g.application_deadline)}</div>
                        )}
                        {g.next_report_due_date && (
                          <div className="text-amber-700 font-medium flex items-center gap-1">
                            <CalendarClock className="w-3 h-3" />
                            Report: {formatDateDisplay(g.next_report_due_date)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700 whitespace-nowrap">
                        {formatCurrency(g.amount_requested, sym)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-indigo-900 whitespace-nowrap">
                        {g.amount_awarded > 0 ? formatCurrency(g.amount_awarded, sym) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span className="font-bold text-emerald-700">
                          {formatCurrency(g.amount_received, sym)}
                        </span>
                        {Number(g.balance_remaining) > 0 && (
                          <div className="text-[10px] text-amber-700">
                            Bal: {formatCurrency(g.balance_remaining, sym)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setManagingPaymentsGrant(g);
                              setPayAmount(
                                Number(g.balance_remaining) > 0
                                  ? Number(g.balance_remaining)
                                  : g.amount_awarded || g.amount_requested
                              );
                            }}
                            className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
                            title="Record / View Grant Disbursements Received"
                          >
                            <Banknote className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingGrant(g);
                              setFormOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                            title="Edit Grant Application"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(g)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            title="Delete Grant"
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
      )}

      <GrantFormModal
        open={formOpen}
        editingGrant={editingGrant}
        grantors={grantors}
        funds={funds}
        org={org}
        onClose={() => setFormOpen(false)}
        onSave={onSaveGrant}
      />

      {/* Manage Grant Payments / Installments Received Modal */}
      <Modal
        open={Boolean(activeGrantForModal)}
        title={`Grant Funds Received — ${activeGrantForModal?.grant_title || ''}`}
        subtitle={`${activeGrantForModal?.grantor_name || ''} • Awarded: ${formatCurrency(
          activeGrantForModal?.amount_awarded,
          sym
        )} • Received: ${formatCurrency(activeGrantForModal?.amount_received, sym)}`}
        maxWidthClass="max-w-3xl"
        onClose={() => setManagingPaymentsGrant(null)}
      >
        {activeGrantForModal && (
          <div className="space-y-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await onCreateGrantPayment({
                  grant_id: activeGrantForModal.id,
                  payment_date: payDate,
                  amount: payAmount,
                  payment_method: payMethod,
                  reference_number: payRef,
                  thank_you_sent: payThankYou,
                  thank_you_date: payThankYou ? payDate : '',
                  notes: payNotes,
                });
                setPayRef('');
                setPayNotes('');
              }}
              className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4 space-y-3"
            >
              <p className="text-xs font-bold uppercase text-emerald-900">
                Record New Grant Check / Wire Disbursement
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className={labelCls}>Date Received</label>
                  <input
                    type="date"
                    required
                    className={inputCls}
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelCls}>Amount ({sym})</label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    className={inputCls}
                    value={payAmount}
                    onChange={(e) => setPayAmount(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className={labelCls}>Method</label>
                  <input
                    className={inputCls}
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelCls}>Check / Wire Ref #</label>
                  <input
                    className={inputCls}
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="WIRE-001"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <input
                  className={`${inputCls} sm:w-80`}
                  placeholder="Installment notes (e.g., Installment 2 of 2)..."
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                />
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={payThankYou}
                    onChange={(e) => setPayThankYou(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  Acknowledgment Sent
                </label>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  + Record Disbursement
                </button>
              </div>
            </form>

            <div>
              <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">
                Disbursement History ({activeModalPayments.length})
              </h4>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold uppercase">
                    <tr>
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">Method / Ref</th>
                      <th className="px-3 py-2.5 text-right">Amount</th>
                      <th className="px-3 py-2.5">Notes</th>
                      <th className="px-3 py-2.5 text-right">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeModalPayments.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-5 text-center text-slate-400">
                          No disbursements recorded for this grant yet.
                        </td>
                      </tr>
                    ) : (
                      activeModalPayments.map((p) => (
                        <tr key={p.id}>
                          <td className="px-3 py-2.5">{formatDateDisplay(p.payment_date)}</td>
                          <td className="px-3 py-2.5">
                            {p.payment_method} {p.reference_number ? `(${p.reference_number})` : ''}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold text-emerald-700">
                            {formatCurrency(p.amount, sym)}
                          </td>
                          <td className="px-3 py-2.5 text-slate-500">{p.notes || '—'}</td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => onDeleteGrantPayment(p.id)}
                              className="text-rose-600 hover:underline"
                            >
                              Remove
                            </button>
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
        title="Delete Grant Application"
        message={`Delete "${deleteTarget?.grant_title}" and any recorded disbursement payments?`}
        confirmLabel="Delete Grant"
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeleteGrant(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
