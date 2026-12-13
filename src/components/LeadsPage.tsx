import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAppStore } from '@/lib/store';
import { LeadSchema } from '@/lib/validation';
import type { LeadStatus } from '@/lib/types';
import {
  Search, Filter, ArrowUpDown, Phone, Mail, X, Plus, RefreshCw, Inbox, Trash2,
} from 'lucide-react';
import { LoadingSkeleton } from './LoadingSkeleton';

type Lead = {
  id: string;
  name: string;
  phone: string;
  email: string;
  service: string;
  source: string;
  status: LeadStatus;
  value: number;
  notes: string;
  next_follow_up: string | null;
  created_at: string;
};

const toFollowUpDateInput = (value: string | null) =>
  value ? new Date(value).toISOString().slice(0, 10) : '';

const formatFollowUpDate = (value: string | null) =>
  value
    ? new Date(value).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      })
    : 'Not scheduled';

const statusFilters: (LeadStatus | 'all')[] = ['all', 'new', 'contacted', 'qualified', 'won', 'lost'];
const PAGE_SIZE = 25;

const statusStyles: Record<LeadStatus, string> = {
  new: 'bg-teal-100 text-teal-700',
  contacted: 'bg-blue-100 text-blue-700',
  qualified: 'bg-green-100 text-green-700',
  won: 'bg-green-600 text-white',
  lost: 'bg-slate-100 text-slate-500',
};

export default function LeadsPage() {
  const { user } = useAppStore();
  const userId = user?.id;
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<LeadStatus | 'all'>('all');
  const [sortBy, setSortBy] = useState<'value' | 'date'>('date');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<Lead | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (!userId) {
        setError('Please sign in to load your leads.');
        setLoading(false);
        return;
      }

      const { data: membership, error: membershipError } = await supabase
        .from('user_businesses')
        .select('business_id')
        .eq('user_id', userId)
        .maybeSingle();

      if (membershipError || !membership) {
        console.error('Business lookup error:', membershipError);
        setError('Unable to load your business. Please try again.');
        setLoading(false);
        return;
      }

      let query = supabase
        .from('leads')
        .select('*', { count: 'exact' })
        .eq('business_id', membership.business_id);

      if (statusFilter !== 'all') query = query.eq('status', statusFilter);

      const term = debouncedSearch.replace(/[%*_\\,()".]/g, ' ').trim();
      if (term) {
        query = query.or(`name.ilike.*${term}*,service.ilike.*${term}*,email.ilike.*${term}*`);
      }

      query = sortBy === 'value'
        ? query.order('value', { ascending: false }).order('id')
        : query.order('created_at', { ascending: false }).order('id');

      const from = (page - 1) * PAGE_SIZE;
      const { data, count, error: fetchError } = await query.range(from, from + PAGE_SIZE - 1);

      if (fetchError) {
        console.error('Fetch error:', fetchError);
        setError('Unable to load leads. Please try again.');
      } else if ((data?.length ?? 0) === 0 && page > 1 && (count ?? 0) > 0) {
        setPage(Math.ceil((count ?? 0) / PAGE_SIZE));
      } else {
        setLeads((data || []) as Lead[]);
        setTotal(count ?? 0);
      }
    } catch (err) {
      console.error('Fetch leads error:', err);
      setError('Unable to load leads. Please try again.');
    }
    setLoading(false);
  }, [userId, statusFilter, debouncedSearch, sortBy, page]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const hasFilters = statusFilter !== 'all' || debouncedSearch !== '';
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const updateStatus = async (id: string, status: LeadStatus) => {
    const { error: updateError } = await supabase
      .from('leads')
      .update({ status })
      .eq('id', id);
    if (!updateError) {
      setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
      setSelected((prev) => (prev?.id === id ? { ...prev, status } : prev));
    }
  };

  const updateFollowUp = async (id: string, date: string | null) => {
    const nextFollowUp = date ? `${date}T12:00:00.000Z` : null;
    try {
      const { data, error: updateError } = await supabase
        .from('leads')
        .update({ next_follow_up: nextFollowUp })
        .eq('id', id)
        .select('id, next_follow_up')
        .maybeSingle();

      if (updateError || !data) {
        console.error('Follow-up update error:', updateError ?? 'No lead returned after update.');
        return false;
      }

      setLeads((prev) => prev.map((lead) =>
        lead.id === id ? { ...lead, next_follow_up: data.next_follow_up } : lead
      ));
      setSelected((prev) =>
        prev?.id === id ? { ...prev, next_follow_up: data.next_follow_up } : prev
      );
      return true;
    } catch (err) {
      console.error('Follow-up update failed:', err);
      return false;
    }
  };

  const deleteLead = async (id: string) => {
    const { error: deleteError } = await supabase.from('leads').delete().eq('id', id);
    if (!deleteError) {
      setSelected(null);
      await fetchLeads();
    }
  };

  const addLead = async (lead: Omit<Lead, 'id' | 'created_at' | 'user_id' | 'next_follow_up'>) => {
    setError(null);
    try {
      if (!user?.id) {
        setError('Please sign in to add a lead.');
        return;
      }

      const { data: userBiz, error: businessError } = await supabase
        .from('user_businesses')
        .select('business_id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (businessError || !userBiz) {
        console.error('Business lookup error:', businessError);
        setError('Unable to load your business. Please try again.');
        return;
      }

      const { data: duplicate, error: duplicateError } = await supabase
        .from('leads')
        .select('id')
        .eq('business_id', userBiz.business_id)
        .ilike('email', String(lead.email).trim().replace(/[\\%_]/g, '\\$&'))
        .limit(1);
      if (duplicateError) {
        console.error('Duplicate check error:', duplicateError);
        setError('Unable to add lead. Please try again.');
        return;
      }
      if (duplicate && duplicate.length > 0) {
        setError('A lead with this email already exists.');
        return;
      }

      const { data, error: insertError } = await supabase
        .from('leads')
        .insert({
          ...lead,
          business_id: userBiz.business_id,
          created_by: user.id,
          value: Number(lead.value),
        })
        .select('*')
        .single();
      if (insertError || !data) {
        console.error('Insert error:', insertError ?? 'No lead returned after insert.');
        setError('Unable to add lead. Please try again.');
        return;
      }

      setShowAddForm(false);
      if (page === 1) await fetchLeads();
      else setPage(1);
    } catch (err) {
      console.error('Add lead error:', err);
      setError('Unable to add lead. Please try again.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Leads</h1>
          <p className="mt-1 text-sm text-slate-500">Every customer your AI employees capture, in one place.</p>
        </div>
        <button onClick={() => setShowAddForm(true)} className="btn-primary text-sm">
          <Plus className="h-4 w-4" />
          Add Lead
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={() => void fetchLeads()} className="font-medium underline">Retry</button>
        </div>
      )}

      {/* Toolbar */}
      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search leads..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <Filter className="h-4 w-4 text-slate-400" />
            <select
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-500 focus:outline-none"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value as LeadStatus | 'all'); setPage(1); }}
            >
              {statusFilters.map((s) => (
                <option key={s} value={s}>{s === 'all' ? 'All statuses' : s.charAt(0).toUpperCase() + s.slice(1)}</option>
              ))}
            </select>
          </div>
          <button
            onClick={() => { setSortBy(sortBy === 'value' ? 'date' : 'value'); setPage(1); }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            <ArrowUpDown className="h-4 w-4" />
            {sortBy === 'value' ? 'Value' : 'Date'}
          </button>
          <button onClick={fetchLeads} disabled={loading} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <LoadingSkeleton label="Loading leads" />
      ) : leads.length === 0 ? (
        <div className="card flex flex-col items-center justify-center py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Inbox className="h-7 w-7" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-900">
            {!hasFilters ? 'No leads yet' : 'No matches found'}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {!hasFilters
              ? 'When your AI Receptionist captures a lead, or you add one manually, it will appear here.'
              : 'Try a different search or filter.'}
          </p>
          {!hasFilters && (
            <button onClick={() => setShowAddForm(true)} className="btn-primary mt-4 text-sm">
              <Plus className="h-4 w-4" />
              Add your first lead
            </button>
          )}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Customer</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Service</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Source</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Value</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Status</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Follow-up</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leads.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => setSelected(lead)}
                    className="cursor-pointer hover:bg-slate-50"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                          {lead.name.split(' ').map((n) => n[0]).join('')}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-slate-900">{lead.name}</p>
                          <p className="text-xs text-slate-500">{lead.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-sm text-slate-700">{lead.service}</td>
                    <td className="px-5 py-3 text-sm text-slate-500">{lead.source}</td>
                    <td className="px-5 py-3 text-sm font-semibold text-slate-900">${Number(lead.value).toLocaleString()}</td>
                    <td className="px-5 py-3">
                      <span className={`badge ${statusStyles[lead.status]}`}>{lead.status}</span>
                    </td>
                    <td className="px-5 py-3 text-sm text-slate-500">
                      {lead.next_follow_up ? formatFollowUpDate(lead.next_follow_up) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-sm text-slate-500">
            <span>
              {(page - 1) * PAGE_SIZE + 1}–{(page - 1) * PAGE_SIZE + leads.length} of {total.toLocaleString()}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Previous
              </button>
              <span>Page {page} of {totalPages}</span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail drawer */}
      {selected && (
        <LeadDrawer
          key={selected.id}
          lead={selected}
          onClose={() => setSelected(null)}
          onUpdateStatus={(s) => updateStatus(selected.id, s)}
          onUpdateFollowUp={(date) => updateFollowUp(selected.id, date)}
          onDelete={() => deleteLead(selected.id)}
        />
      )}

      {/* Add lead form */}
      {showAddForm && (
        <AddLeadForm onClose={() => setShowAddForm(false)} onAdd={addLead} existingEmails={leads.map((l) => l.email)} />
      )}
    </div>
  );
}

function LeadDrawer({ lead, onClose, onUpdateStatus, onUpdateFollowUp, onDelete }: {
  lead: Lead;
  onClose: () => void;
  onUpdateStatus: (s: LeadStatus) => void;
  onUpdateFollowUp: (date: string | null) => Promise<boolean>;
  onDelete: () => void;
}) {
  const [followUpDate, setFollowUpDate] = useState(toFollowUpDateInput(lead.next_follow_up));
  const [savedFollowUpDate, setSavedFollowUpDate] = useState(toFollowUpDateInput(lead.next_follow_up));
  const [savingFollowUp, setSavingFollowUp] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  const saveFollowUp = async (date: string | null) => {
    setSavingFollowUp(true);
    setFollowUpError(null);
    try {
      const updated = await onUpdateFollowUp(date);
      if (!updated) {
        setFollowUpError('Unable to save the follow-up date. Please try again.');
        return;
      }
      const nextDate = date ?? '';
      setFollowUpDate(nextDate);
      setSavedFollowUpDate(nextDate);
    } finally {
      setSavingFollowUp(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div className="relative h-full w-full max-w-md overflow-y-auto bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Lead details</h2>
          <button onClick={onClose} aria-label="Close lead details" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-5 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-lg font-semibold text-teal-700">
              {lead.name.split(' ').map((n) => n[0]).join('')}
            </div>
            <div>
              <p className="text-lg font-semibold text-slate-900">{lead.name}</p>
              <span className={`badge ${statusStyles[lead.status]}`}>{lead.status}</span>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-3 text-sm">
              <Phone className="h-4 w-4 text-slate-400" />
              {lead.phone ? <a href={`tel:${lead.phone}`} className="text-teal-600 hover:underline">{lead.phone}</a> : <span className="text-slate-400">No phone</span>}
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Mail className="h-4 w-4 text-slate-400" />
              {lead.email ? <a href={`mailto:${lead.email}`} className="text-teal-600 hover:underline">{lead.email}</a> : <span className="text-slate-400">No email</span>}
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <Detail label="Service" value={lead.service || 'Not specified'} />
            <Detail label="Source" value={lead.source} />
            <Detail label="Estimated value" value={`$${Number(lead.value).toLocaleString()}`} />
            <Detail label="Next follow-up" value={formatFollowUpDate(lead.next_follow_up)} />
            <Detail label="Created" value={new Date(lead.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} />
          </div>

          <div className="border-t border-slate-100 pt-4">
            <label htmlFor="lead-follow-up-date" className="mb-2 block text-sm font-medium text-slate-700">
              Schedule a team follow-up
            </label>
            <p className="mb-3 text-xs text-slate-500">
              This is a manual reminder for your team. It will not contact the customer.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="lead-follow-up-date"
                aria-label="Next follow-up date"
                className="input w-auto"
                type="date"
                value={followUpDate}
                onChange={(event) => setFollowUpDate(event.target.value)}
              />
              <button
                onClick={() => saveFollowUp(followUpDate)}
                disabled={!followUpDate || followUpDate === savedFollowUpDate || savingFollowUp}
                className="btn-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingFollowUp ? 'Saving…' : 'Save date'}
              </button>
              {savedFollowUpDate && (
                <button
                  onClick={() => saveFollowUp(null)}
                  disabled={savingFollowUp}
                  className="btn-secondary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Clear date
                </button>
              )}
            </div>
            {followUpError && (
              <p role="alert" className="mt-2 text-sm text-red-600">{followUpError}</p>
            )}
          </div>

          {lead.notes && (
            <div className="border-t border-slate-100 pt-4">
              <p className="mb-1.5 text-sm font-medium text-slate-700">Notes</p>
              <p className="text-sm text-slate-600">{lead.notes}</p>
            </div>
          )}

          <div className="border-t border-slate-100 pt-4">
            <p className="mb-2 text-sm font-medium text-slate-700">Update status</p>
            <div className="flex flex-wrap gap-2">
              {(['new', 'contacted', 'qualified', 'won', 'lost'] as LeadStatus[]).map((s) => (
                <button
                  key={s}
                  onClick={() => onUpdateStatus(s)}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
                    lead.status === s
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <button
              onClick={onDelete}
              className="inline-flex items-center gap-2 text-sm font-medium text-red-600 hover:text-red-700"
            >
              <Trash2 className="h-4 w-4" />
              Delete lead
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function AddLeadForm({ onClose, onAdd, existingEmails }: {
  onClose: () => void;
  existingEmails: (string | null)[];
  onAdd: (lead: Omit<Lead, 'id' | 'created_at' | 'user_id' | 'next_follow_up'>) => void;
}) {
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    service: '',
    source: 'Manual entry',
    status: 'new' as LeadStatus,
    value: '',
    notes: '',
  });

  const [formError, setFormError] = useState<string | null>(null);

  const update = (key: string, value: string) => {
    setFormError(null);
    setForm((p) => ({ ...p, [key]: value }));
  };

  const handleSubmit = () => {
    if (!form.name.trim() || !form.phone.trim() || !form.email.trim() || !form.service.trim() || !form.source.trim()) return;

    const phone = form.phone.trim();
    const email = form.email.trim();
    const phoneCheck = LeadSchema.shape.phone.safeParse(phone);
    if (!phoneCheck.success) {
      setFormError(phoneCheck.error.issues[0].message);
      return;
    }
    const emailCheck = LeadSchema.shape.email.safeParse(email);
    if (!emailCheck.success) {
      setFormError(emailCheck.error.issues[0].message);
      return;
    }
    if (existingEmails.some((e) => e?.trim().toLowerCase() === email.toLowerCase())) {
      setFormError('A lead with this email already exists.');
      return;
    }

    onAdd({ ...form, name: form.name.trim(), phone, email, value: Number(form.value) || 0 });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Add new lead</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-5 space-y-4">
          <div>
            <label className="label">Name <span className="text-red-500">*</span></label>
            <input className="input" value={form.name} onChange={(e) => update('name', e.target.value)} placeholder="John Smith" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Phone</label>
              <input className="input" value={form.phone} onChange={(e) => update('phone', e.target.value)} placeholder="(555) 123-4567" />
            </div>
            <div>
              <label className="label">Email</label>
              <input className="input" type="email" value={form.email} onChange={(e) => update('email', e.target.value)} placeholder="john@email.com" />
            </div>
          </div>
          <div>
            <label className="label">Service</label>
            <input className="input" value={form.service} onChange={(e) => update('service', e.target.value)} placeholder="Emergency leak repair" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Source</label>
              <input className="input" value={form.source} onChange={(e) => update('source', e.target.value)} placeholder="Manual entry" />
            </div>
            <div>
              <label className="label">Estimated value ($)</label>
              <input className="input" type="number" min="0" value={form.value} onChange={(e) => update('value', e.target.value)} placeholder="450" />
            </div>
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea className="input min-h-[80px] resize-y" value={form.notes} onChange={(e) => update('notes', e.target.value)} placeholder="Any details about this lead..." />
          </div>
        </div>
        {formError && <p role="alert" className="mt-4 text-sm text-red-600">{formError}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={handleSubmit} disabled={!form.name.trim() || !form.phone.trim() || !form.email.trim() || !form.service.trim() || !form.source.trim()} className="btn-primary disabled:cursor-not-allowed disabled:opacity-50">
            <Plus className="h-4 w-4" />
            Add Lead
          </button>
        </div>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium text-slate-900">{value}</span>
    </div>
  );
}
