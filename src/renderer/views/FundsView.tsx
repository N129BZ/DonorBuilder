import React, { useState } from 'react';
import { Plus, Pencil, Trash2, FolderKanban, Lock, Unlock, Star } from 'lucide-react';
import type { Fund, FundInput, OrgSettings } from '../../shared/types';
import { formatCurrency } from '../../shared/formatters';
import { ConfirmModal, inputCls, labelCls, Modal } from '../components/ui';

const emptyFund: FundInput = {
  name: '',
  code: '',
  description: '',
  goal_amount: 0,
  is_restricted: false,
  is_active: true,
};

export const FundsView: React.FC<{
  funds: Fund[];
  org: OrgSettings;
  openCreateModalExternal?: boolean;
  onConsumeExternalModal?: () => void;
  onSaveFund: (input: FundInput, id?: number) => Promise<void>;
  onDeleteFund: (id: number) => Promise<void>;
  onSetDefaultFund: (fundId: number | null) => Promise<void>;
}> = ({
  funds,
  org,
  openCreateModalExternal,
  onConsumeExternalModal,
  onSaveFund,
  onDeleteFund,
  onSetDefaultFund,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFund, setEditingFund] = useState<Fund | null>(null);
  const [form, setForm] = useState<FundInput>(emptyFund);
  const [deleteTarget, setDeleteTarget] = useState<Fund | null>(null);

  React.useEffect(() => {
    if (openCreateModalExternal) {
      setEditingFund(null);
      setForm(emptyFund);
      setModalOpen(true);
      onConsumeExternalModal?.();
    }
  }, [openCreateModalExternal, onConsumeExternalModal]);

  const sym = org.currency_symbol || '$';

  const openNew = () => {
    setEditingFund(null);
    setForm(emptyFund);
    setModalOpen(true);
  };

  const openEdit = (f: Fund) => {
    setEditingFund(f);
    setForm({
      name: f.name,
      code: f.code,
      description: f.description,
      goal_amount: f.goal_amount,
      is_restricted: f.is_restricted,
      is_active: f.is_active,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    await onSaveFund(form, editingFund?.id);
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <FolderKanban className="w-5 h-5 text-emerald-600" />
            Funds &amp; Designated Campaigns
          </h1>
          <p className="text-sm text-slate-500">
            Track restricted and unrestricted funds across both donations and grant awards
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-xs"
        >
          <Plus className="w-4 h-4" />
          New Fund / Campaign
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {funds.map((f) => {
          const raised = Number(f.total_raised || 0);
          const grants = Number(f.grants_awarded || 0);
          const combined = raised + grants;
          const pct = f.goal_amount > 0 ? Math.min(100, Math.round((combined / f.goal_amount) * 100)) : 0;

          return (
            <div
              key={f.id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-slate-900 text-base">{f.name}</h3>
                      {f.code && (
                        <span className="px-2 py-0.5 text-[11px] font-mono bg-slate-100 text-slate-600 rounded-md">
                          {f.code}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1.5">
                      {f.is_restricted ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                          <Lock className="w-3 h-3" /> Restricted Purpose
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <Unlock className="w-3 h-3" /> Unrestricted
                        </span>
                      )}
                      {!f.is_active && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                          Archived
                        </span>
                      )}
                      {org.default_donation_fund_id === f.id && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                          <Star className="w-3 h-3 fill-indigo-600 text-indigo-600" /> Default for Donations
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {f.is_active && org.default_donation_fund_id !== f.id && (
                      <button
                        type="button"
                        onClick={() => onSetDefaultFund(f.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg border border-slate-200"
                        title="Set as default Fund when recording donations"
                      >
                        <Star className="w-3 h-3" /> Set Default
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(f)}
                      className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
                      title="Edit Fund"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    {f.name !== 'General Operating Fund' && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(f)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                        title="Delete Fund"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {f.description && (
                  <p className="text-xs text-slate-600 mt-3 leading-relaxed">{f.description}</p>
                )}
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 space-y-2.5">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-slate-50 rounded-lg p-2.5">
                    <span className="text-slate-500 block">Donor Gifts ({f.donation_count || 0})</span>
                    <span className="font-bold text-slate-900 text-sm">
                      {formatCurrency(raised, sym)}
                    </span>
                  </div>
                  <div className="bg-indigo-50/50 rounded-lg p-2.5">
                    <span className="text-slate-500 block">Awarded Grants</span>
                    <span className="font-bold text-indigo-900 text-sm">
                      {formatCurrency(grants, sym)}
                    </span>
                  </div>
                </div>

                {f.goal_amount > 0 && (
                  <div>
                    <div className="flex justify-between text-xs text-slate-600 mb-1">
                      <span>Goal: {formatCurrency(f.goal_amount, sym)}</span>
                      <span className="font-semibold text-emerald-700">{pct}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        title={editingFund ? 'Edit Fund / Campaign' : 'Create Fund / Campaign'}
        subtitle="Configure fund code, fundraising goal, and restriction classification"
        maxWidthClass="max-w-lg"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className={labelCls}>Fund / Campaign Name *</label>
              <input
                required
                className={inputCls}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Youth Scholarship Fund"
              />
            </div>
            <div>
              <label className={labelCls}>Accounting Code</label>
              <input
                className={inputCls}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="SCH-01"
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>Description</label>
            <textarea
              rows={2}
              className={inputCls}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Purpose and allowable expenditures for this fund..."
            />
          </div>

          <div>
            <label className={labelCls}>Fundraising Goal Amount ({sym})</label>
            <input
              type="number"
              min="0"
              step="0.01"
              className={inputCls}
              value={form.goal_amount}
              onChange={(e) => setForm({ ...form, goal_amount: Number(e.target.value) })}
            />
          </div>

          <div className="flex items-center gap-6 pt-1">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_restricted}
                onChange={(e) => setForm({ ...form, is_restricted: e.target.checked })}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              Donor/Grantor Restricted Fund
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              Active Fund
            </label>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700"
            >
              {editingFund ? 'Save Changes' : 'Create Fund'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Fund"
        message={`Delete "${deleteTarget?.name}"? Existing donations or grants linked to this fund will remain intact and fall back to Unassigned / General Operating.`}
        confirmLabel="Delete Fund"
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeleteFund(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
