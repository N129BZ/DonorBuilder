import React, { useState } from 'react';
import {
  HeartHandshake,
  Plus,
  Search,
  Download,
  Pencil,
  Trash2,
  FileCheck2,
  MailCheck,
  Printer,
  FileDown,
} from 'lucide-react';
import type {
  Donation,
  DonationInput,
  DonationType,
  Donor,
  Fund,
  OrgSettings,
  PaymentMethod,
  ThankYouMethod,
  ThankYouStatus,
} from '../../shared/types';
import {
  formatCurrency,
  formatDateDisplay,
  renderThankYouLetterBody,
} from '../../shared/formatters';
import { ConfirmModal, inputCls, labelCls, Modal, ThankYouBadge } from '../components/ui';

const todayIso = () => new Date().toISOString().slice(0, 10);

export const DonationFormModal: React.FC<{
  open: boolean;
  editingDonation: Donation | null;
  preselectedDonorId?: number | null;
  donors: Donor[];
  funds: Fund[];
  org: OrgSettings;
  onClose: () => void;
  onSave: (input: DonationInput, id?: number) => Promise<void>;
}> = ({
  open,
  editingDonation,
  preselectedDonorId,
  donors,
  funds,
  org,
  onClose,
  onSave,
}) => {
  const defaultFundId = funds[0]?.id ?? null;

  const makeDefault = (donorId?: number | null): DonationInput => ({
    donor_id: donorId || donors[0]?.id || 0,
    fund_id: defaultFundId,
    donation_date: todayIso(),
    amount: 100,
    tax_deductible_amount: 100,
    payment_method: 'Check',
    reference_number: '',
    donation_type: 'One-Time',
    campaign_name: '',
    is_anonymous: false,
    goods_services_provided: false,
    goods_services_description: '',
    goods_services_value: 0,
    in_kind_description: '',
    tribute_type: '',
    tribute_name: '',
    thank_you_status: 'Pending',
    thank_you_sent_date: '',
    thank_you_method: '',
    thank_you_sent_by: org.signatory_name || '',
    receipt_number: '',
    notes: '',
  });

  const [form, setForm] = useState<DonationInput>(() => makeDefault(preselectedDonorId));

  React.useEffect(() => {
    if (editingDonation) {
      setForm({
        donor_id: editingDonation.donor_id,
        fund_id: editingDonation.fund_id,
        donation_date: editingDonation.donation_date,
        amount: editingDonation.amount,
        tax_deductible_amount: editingDonation.tax_deductible_amount,
        payment_method: editingDonation.payment_method,
        reference_number: editingDonation.reference_number,
        donation_type: editingDonation.donation_type,
        campaign_name: editingDonation.campaign_name,
        is_anonymous: editingDonation.is_anonymous,
        goods_services_provided: editingDonation.goods_services_provided,
        goods_services_description: editingDonation.goods_services_description,
        goods_services_value: editingDonation.goods_services_value,
        in_kind_description: editingDonation.in_kind_description,
        tribute_type: editingDonation.tribute_type,
        tribute_name: editingDonation.tribute_name,
        thank_you_status: editingDonation.thank_you_status,
        thank_you_sent_date: editingDonation.thank_you_sent_date,
        thank_you_method: editingDonation.thank_you_method,
        thank_you_sent_by: editingDonation.thank_you_sent_by || org.signatory_name,
        receipt_number: editingDonation.receipt_number,
        notes: editingDonation.notes,
      });
    } else {
      setForm(makeDefault(preselectedDonorId));
    }
  }, [editingDonation, preselectedDonorId, open, donors, funds]);

  const sym = org.currency_symbol || '$';

  const handleAmountOrBenefitChange = (
    nextAmount: number,
    goodsProvided: boolean,
    goodsValue: number
  ) => {
    const deductible = Math.max(0, nextAmount - (goodsProvided ? goodsValue : 0));
    setForm((prev) => ({
      ...prev,
      amount: nextAmount,
      goods_services_provided: goodsProvided,
      goods_services_value: goodsValue,
      tax_deductible_amount: deductible,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.donor_id) return;
    await onSave(form, editingDonation?.id);
    onClose();
  };

  return (
    <Modal
      open={open}
      title={editingDonation ? 'Edit Donation Record' : 'Record New Donation'}
      subtitle="Log contribution details, fund designation, tax deductibility, and thank-you acknowledgment status"
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      {donors.length === 0 ? (
        <div className="p-6 text-center text-sm text-slate-600">
          Please add at least one Donor before recording a donation.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Donor *</label>
              <select
                required
                className={inputCls}
                value={form.donor_id}
                onChange={(e) => setForm({ ...form, donor_id: Number(e.target.value) })}
              >
                {donors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.display_name} {d.city ? `(${d.city}, ${d.state})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Designated Fund</label>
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
                <option value="">General / Unassigned</option>
                {funds.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} {f.is_restricted ? '(Restricted)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className={labelCls}>Donation Date *</label>
              <input
                type="date"
                required
                className={inputCls}
                value={form.donation_date}
                onChange={(e) => setForm({ ...form, donation_date: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Gift Amount ({sym}) *</label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                className={inputCls}
                value={form.amount}
                onChange={(e) =>
                  handleAmountOrBenefitChange(
                    Number(e.target.value),
                    form.goods_services_provided,
                    form.goods_services_value
                  )
                }
              />
            </div>
            <div>
              <label className={labelCls}>Payment Method</label>
              <select
                className={inputCls}
                value={form.payment_method}
                onChange={(e) =>
                  setForm({ ...form, payment_method: e.target.value as PaymentMethod })
                }
              >
                <option value="Check">Check</option>
                <option value="Credit/Debit Card">Credit/Debit Card</option>
                <option value="ACH / Bank Transfer">ACH / Bank Transfer</option>
                <option value="Cash">Cash</option>
                <option value="Online Portal">Online Portal</option>
                <option value="Donor-Advised Fund">Donor-Advised Fund</option>
                <option value="Stock / Securities">Stock / Securities</option>
                <option value="In-Kind">In-Kind Gift</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Check / Ref #</label>
              <input
                className={inputCls}
                value={form.reference_number}
                onChange={(e) => setForm({ ...form, reference_number: e.target.value })}
                placeholder="CHK-1042"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Gift Type</label>
              <select
                className={inputCls}
                value={form.donation_type}
                onChange={(e) =>
                  setForm({ ...form, donation_type: e.target.value as DonationType })
                }
              >
                <option value="One-Time">One-Time</option>
                <option value="Recurring">Recurring / Monthly</option>
                <option value="Pledge Payment">Pledge Payment</option>
                <option value="Matching Gift">Employer Matching Gift</option>
                <option value="Event / Sponsorship">Event / Sponsorship</option>
                <option value="In-Kind">In-Kind Goods/Services</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Appeal / Campaign Name</label>
              <input
                className={inputCls}
                value={form.campaign_name}
                onChange={(e) => setForm({ ...form, campaign_name: e.target.value })}
                placeholder="e.g., Year-End Appeal 2026"
              />
            </div>
            <div>
              <label className={labelCls}>Receipt # (auto if blank)</label>
              <input
                className={inputCls}
                value={form.receipt_number}
                onChange={(e) => setForm({ ...form, receipt_number: e.target.value })}
                placeholder="Auto-generated"
              />
            </div>
          </div>

          {/* Tribute & Quid Pro Quo */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Tribute / Memorial</label>
              <select
                className={inputCls}
                value={form.tribute_type}
                onChange={(e) =>
                  setForm({
                    ...form,
                    tribute_type: e.target.value as DonationInput['tribute_type'],
                  })
                }
              >
                <option value="">None</option>
                <option value="In Honor Of">In Honor Of</option>
                <option value="In Memory Of">In Memory Of</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Honoree Name</label>
              <input
                className={inputCls}
                disabled={!form.tribute_type}
                value={form.tribute_name}
                onChange={(e) => setForm({ ...form, tribute_name: e.target.value })}
                placeholder={form.tribute_type ? 'Enter honoree full name' : 'Select tribute type first'}
              />
            </div>
          </div>

          <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.goods_services_provided}
                  onChange={(e) =>
                    handleAmountOrBenefitChange(
                      form.amount,
                      e.target.checked,
                      form.goods_services_value
                    )
                  }
                  className="rounded border-slate-300 text-emerald-600"
                />
                Goods or services were provided in exchange (e.g., Gala dinner tickets)
              </label>
              <span className="text-xs font-semibold text-emerald-800">
                Tax-Deductible Portion: {formatCurrency(form.tax_deductible_amount, sym)}
              </span>
            </div>
            {form.goods_services_provided && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className={labelCls}>Description of Benefit Provided</label>
                  <input
                    className={inputCls}
                    value={form.goods_services_description}
                    onChange={(e) =>
                      setForm({ ...form, goods_services_description: e.target.value })
                    }
                    placeholder="e.g., 2 Gala Dinner Seats"
                  />
                </div>
                <div>
                  <label className={labelCls}>Fair Market Value ({sym})</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className={inputCls}
                    value={form.goods_services_value}
                    onChange={(e) =>
                      handleAmountOrBenefitChange(
                        form.amount,
                        true,
                        Number(e.target.value)
                      )
                    }
                  />
                </div>
              </div>
            )}
          </div>

          {/* Thank-You Letter Tracking */}
          <div className="bg-amber-50/60 rounded-xl p-3.5 border border-amber-200 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-900">
              Thank-You Letter &amp; Receipt Tracking
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className={labelCls}>Thank-You Status</label>
                <select
                  className={inputCls}
                  value={form.thank_you_status}
                  onChange={(e) => {
                    const nextStatus = e.target.value as ThankYouStatus;
                    setForm({
                      ...form,
                      thank_you_status: nextStatus,
                      thank_you_sent_date:
                        nextStatus === 'Sent' && !form.thank_you_sent_date
                          ? todayIso()
                          : form.thank_you_sent_date,
                      thank_you_method:
                        nextStatus === 'Sent' && !form.thank_you_method
                          ? 'Mail / Printed Letter'
                          : form.thank_you_method,
                    });
                  }}
                >
                  <option value="Pending">Pending Letter</option>
                  <option value="Sent">Sent</option>
                  <option value="Not Required">Not Required</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Date Sent</label>
                <input
                  type="date"
                  className={inputCls}
                  disabled={form.thank_you_status !== 'Sent'}
                  value={form.thank_you_sent_date}
                  onChange={(e) => setForm({ ...form, thank_you_sent_date: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Delivery Method</label>
                <select
                  className={inputCls}
                  disabled={form.thank_you_status !== 'Sent'}
                  value={form.thank_you_method}
                  onChange={(e) =>
                    setForm({ ...form, thank_you_method: e.target.value as ThankYouMethod })
                  }
                >
                  <option value="">Select...</option>
                  <option value="Mail / Printed Letter">Mail / Printed Letter</option>
                  <option value="Email">Email</option>
                  <option value="Hand-Delivered">Hand-Delivered</option>
                  <option value="Phone Call">Phone Call</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Signed / Sent By</label>
                <input
                  className={inputCls}
                  disabled={form.thank_you_status !== 'Sent'}
                  value={form.thank_you_sent_by}
                  onChange={(e) => setForm({ ...form, thank_you_sent_by: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div>
            <label className={labelCls}>Internal Gift Notes</label>
            <textarea
              rows={2}
              className={inputCls}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional check memo, stock transfer details, or special instructions..."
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
              className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700"
            >
              {editingDonation ? 'Update Donation' : 'Save Donation'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export const DonationsView: React.FC<{
  donations: Donation[];
  donors: Donor[];
  funds: Fund[];
  org: OrgSettings;
  onSaveDonation: (input: DonationInput, id?: number) => Promise<void>;
  onDeleteDonation: (id: number) => Promise<void>;
  onMarkThankYouSent: (
    ids: number[],
    sentDate: string,
    method: ThankYouMethod,
    sentBy: string
  ) => Promise<void>;
  onExportCsv: () => Promise<void>;
  onExportPdf: (filename: string) => Promise<void>;
  onPrint: () => Promise<void>;
}> = ({
  donations,
  donors,
  funds,
  org,
  onSaveDonation,
  onDeleteDonation,
  onMarkThankYouSent,
  onExportCsv,
  onExportPdf,
  onPrint,
}) => {
  const [search, setSearch] = useState('');
  const [fundFilter, setFundFilter] = useState('All');
  const [tyFilter, setTyFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingDonation, setEditingDonation] = useState<Donation | null>(null);
  const [letterDonation, setLetterDonation] = useState<Donation | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Donation | null>(null);

  const sym = org.currency_symbol || '$';

  const filtered = donations.filter((dn) => {
    if (fundFilter !== 'All' && String(dn.fund_id || '') !== fundFilter) return false;
    if (tyFilter !== 'All' && dn.thank_you_status !== tyFilter) return false;
    if (startDate && dn.donation_date < startDate) return false;
    if (endDate && dn.donation_date > endDate) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hay = [
        dn.donor_display_name,
        dn.fund_name,
        dn.receipt_number,
        dn.reference_number,
        dn.campaign_name,
        dn.payment_method,
        dn.tribute_name,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const totalAmount = filtered.reduce((acc, d) => acc + d.amount, 0);
  const pendingCount = filtered.filter((d) => d.thank_you_status === 'Pending').length;

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <HeartHandshake className="w-5 h-5 text-emerald-600" />
            Donations Ledger &amp; Receipts
          </h1>
          <p className="text-sm text-slate-500">
            Track every contribution, payment method, tax-deductible receipt, and thank-you letter status
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
              setEditingDonation(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Record Donation
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print bg-white rounded-xl border border-slate-200 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            className={`${inputCls} pl-9`}
            placeholder="Search donor, receipt #, check #, campaign..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className={inputCls}
          value={fundFilter}
          onChange={(e) => setFundFilter(e.target.value)}
        >
          <option value="All">All Funds</option>
          {funds.map((f) => (
            <option key={f.id} value={String(f.id)}>
              {f.name}
            </option>
          ))}
        </select>
        <select
          className={inputCls}
          value={tyFilter}
          onChange={(e) => setTyFilter(e.target.value)}
        >
          <option value="All">All Thank-You Statuses</option>
          <option value="Pending">Pending Thank-You</option>
          <option value="Sent">Thank-You Sent</option>
          <option value="Not Required">Not Required</option>
        </select>
        <input
          type="date"
          className={inputCls}
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          title="From Date"
        />
        <input
          type="date"
          className={inputCls}
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          title="Through Date"
        />
      </div>

      {/* Summary Strip */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 bg-emerald-950 text-white rounded-xl px-5 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-6">
          <span>
            Showing <strong>{filtered.length}</strong> donation{filtered.length === 1 ? '' : 's'}
          </span>
          <span>
            Total Amount: <strong className="text-emerald-300 text-sm">{formatCurrency(totalAmount, sym)}</strong>
          </span>
          <span>
            Pending Thank-You Letters: <strong className="text-amber-300">{pendingCount}</strong>
          </span>
        </div>
        {(search || fundFilter !== 'All' || tyFilter !== 'All' || startDate || endDate) && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setFundFilter('All');
              setTyFilter('All');
              setStartDate('');
              setEndDate('');
            }}
            className="text-emerald-300 hover:underline font-medium"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className="no-print bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Date / Receipt</th>
                <th className="px-4 py-3">Donor</th>
                <th className="px-4 py-3">Fund &amp; Campaign</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Thank-You Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    No donations match your current filter criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((dn) => (
                  <tr key={dn.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-medium text-slate-900 text-xs">
                        {formatDateDisplay(dn.donation_date)}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {dn.receipt_number}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 text-sm">
                        {dn.donor_display_name}
                      </div>
                      {dn.tribute_type && dn.tribute_name && (
                        <span className="inline-block text-[11px] text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded mt-0.5">
                          {dn.tribute_type} {dn.tribute_name}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-slate-800">{dn.fund_name}</div>
                      {dn.campaign_name && (
                        <div className="text-slate-400">{dn.campaign_name}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>{dn.payment_method}</div>
                      {dn.reference_number && (
                        <div className="text-[11px] text-slate-400 font-mono">
                          {dn.reference_number}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="font-bold text-slate-900">
                        {formatCurrency(dn.amount, sym)}
                      </div>
                      {dn.goods_services_provided && (
                        <div className="text-[10px] text-slate-400">
                          Ded: {formatCurrency(dn.tax_deductible_amount, sym)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <ThankYouBadge
                        status={dn.thank_you_status}
                        sentDate={dn.thank_you_sent_date}
                      />
                      {dn.thank_you_method && (
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          via {dn.thank_you_method}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setLetterDonation(dn)}
                          className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
                          title="Generate / Print Thank-You Letter & Tax Receipt"
                        >
                          <FileCheck2 className="w-4 h-4" />
                        </button>
                        {dn.thank_you_status === 'Pending' && (
                          <button
                            type="button"
                            onClick={() =>
                              onMarkThankYouSent(
                                [dn.id],
                                todayIso(),
                                'Mail / Printed Letter',
                                org.signatory_name
                              )
                            }
                            className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50"
                            title="Quick Mark Thank-You Sent Today"
                          >
                            <MailCheck className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDonation(dn);
                            setFormOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          title="Edit Donation"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(dn)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete Donation"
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

      {/* Printable Single Letter Overlay when open */}
      {letterDonation && (
        <div className="bg-white rounded-xl border border-slate-300 shadow-lg p-8 max-w-3xl mx-auto">
          <div className="no-print flex flex-wrap items-center justify-between gap-2 pb-5 mb-6 border-b border-slate-200">
            <div>
              <span className="text-xs font-bold uppercase text-emerald-700">
                Official Thank-You Letter &amp; Tax Receipt Preview
              </span>
              <p className="text-xs text-slate-500">
                Receipt {letterDonation.receipt_number} • {letterDonation.donor_display_name}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {letterDonation.thank_you_status !== 'Sent' && (
                <button
                  type="button"
                  onClick={async () => {
                    await onMarkThankYouSent(
                      [letterDonation.id],
                      todayIso(),
                      'Mail / Printed Letter',
                      org.signatory_name
                    );
                    setLetterDonation({
                      ...letterDonation,
                      thank_you_status: 'Sent',
                      thank_you_sent_date: todayIso(),
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
                >
                  <MailCheck className="w-3.5 h-3.5" />
                  Mark Letter Sent
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onExportPdf(`ThankYou-${letterDonation.receipt_number || letterDonation.id}.pdf`)
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                <FileDown className="w-3.5 h-3.5" />
                Save PDF
              </button>
              <button
                type="button"
                onClick={onPrint}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>
              <button
                type="button"
                onClick={() => setLetterDonation(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Close Preview
              </button>
            </div>
          </div>

          {/* Printable Letterhead Content */}
          <div className="space-y-6 text-slate-900">
            <div className="border-b-2 border-emerald-700 pb-4 flex justify-between items-start">
              <div>
                <h2 className="text-xl font-bold text-emerald-900">{org.org_name}</h2>
                {org.tagline && <p className="text-xs text-slate-600">{org.tagline}</p>}
              </div>
              <div className="text-right text-xs text-slate-600">
                <div>{org.address_line1}</div>
                <div>
                  {[org.city, org.state, org.postal_code].filter(Boolean).join(', ')}
                </div>
                {org.phone && <div>{org.phone}</div>}
                {org.ein && <div className="font-semibold">EIN: {org.ein}</div>}
              </div>
            </div>

            <div className="flex justify-between text-sm">
              <div className="space-y-0.5">
                <div className="font-semibold">{letterDonation.donor_envelope_name}</div>
                {letterDonation.donor_address_line1 && (
                  <div>{letterDonation.donor_address_line1}</div>
                )}
                {letterDonation.donor_address_line2 && (
                  <div>{letterDonation.donor_address_line2}</div>
                )}
                {(letterDonation.donor_city || letterDonation.donor_state) && (
                  <div>
                    {[
                      letterDonation.donor_city,
                      letterDonation.donor_state,
                      letterDonation.donor_postal_code,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </div>
                )}
              </div>
              <div className="text-right text-xs text-slate-600">
                <div>Date: {formatDateDisplay(todayIso())}</div>
                <div className="font-mono mt-0.5">Receipt #: {letterDonation.receipt_number}</div>
              </div>
            </div>

            <div className="whitespace-pre-line text-sm leading-relaxed">
              {renderThankYouLetterBody(letterDonation, org)}
            </div>

            <div className="mt-6 pt-4 border-t border-dashed border-slate-300 bg-slate-50 rounded-lg p-4 text-xs">
              <div className="font-bold uppercase text-slate-700 mb-2">
                Official Tax Contribution Receipt Summary
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <span className="text-slate-500 block">Receipt Number</span>
                  <span className="font-mono font-semibold">{letterDonation.receipt_number}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Gift Date</span>
                  <span className="font-semibold">
                    {formatDateDisplay(letterDonation.donation_date)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Total Contribution</span>
                  <span className="font-semibold">
                    {formatCurrency(letterDonation.amount, sym)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Tax-Deductible Amount</span>
                  <span className="font-bold text-emerald-800">
                    {formatCurrency(letterDonation.tax_deductible_amount, sym)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <DonationFormModal
        open={formOpen}
        editingDonation={editingDonation}
        donors={donors}
        funds={funds}
        org={org}
        onClose={() => setFormOpen(false)}
        onSave={onSaveDonation}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Donation Record"
        message={`Delete donation ${deleteTarget?.receipt_number} (${formatCurrency(
          deleteTarget?.amount,
          sym
        )}) from ${deleteTarget?.donor_display_name}?`}
        confirmLabel="Delete Donation"
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeleteDonation(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
