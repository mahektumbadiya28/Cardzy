import React, { useEffect, useState } from 'react';
import {
  Download,
  Edit3,
  Eye,
  Mail,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteContactRecord,
  fetchContacts,
  resendWelcome,
  updateContactRecord,
  type EnrichedContact,
} from '../api';
import { StatusPill } from './SavedSuccess';

export const AdminDashboard: React.FC = () => {
  const [contacts, setContacts] = useState<EnrichedContact[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [viewingCards, setViewingCards] = useState<EnrichedContact | null>(null);
  const [editingContact, setEditingContact] = useState<EnrichedContact | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const load = async (q?: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await fetchContacts(q);
      setContacts(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load contacts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      load(query);
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  const handleDelete = async (c: EnrichedContact) => {
    if (!window.confirm(`Delete ${c.fullName || 'this contact'} permanently?`)) return;
    setBusyId(c.id);
    setErrorMsg(null);
    try {
      await deleteContactRecord(c.id);
      setContacts((prev) => prev.filter((item) => item.id !== c.id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete contact.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResend = async (c: EnrichedContact) => {
    setBusyId(c.id);
    setErrorMsg(null);
    try {
      const res = await resendWelcome(c.id);
      setContacts((prev) =>
        prev.map((item) =>
          item.id === c.id
            ? {
                ...item,
                ...res.contact,
                mailtoLink: res.notifications.mailtoLink ?? item.mailtoLink,
                whatsappLink: res.notifications.whatsappLink ?? item.whatsappLink,
              }
            : item
        )
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to resend notifications.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContact) return;
    setBusyId(editingContact.id);
    setEditError(null);
    try {
      const updated = await updateContactRecord(editingContact.id, editingContact);
      setContacts((prev) =>
        prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
      );
      setEditingContact(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update contact.');
    } finally {
      setBusyId(null);
    }
  };

  const exportUrl = query.trim()
    ? `/api/contacts/export.csv?q=${encodeURIComponent(query.trim())}`
    : '/api/contacts/export.csv';

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, phone, email, company, address..."
            className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 pl-10 pr-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => load(query)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <a
            href={exportUrl}
            download="cardsync-contacts.csv"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 transition"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-950/70 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Name</th>
                <th className="px-4 py-3.5 font-semibold">Phone</th>
                <th className="px-4 py-3.5 font-semibold">Email</th>
                <th className="px-4 py-3.5 font-semibold">Work / Company</th>
                <th className="px-4 py-3.5 font-semibold">Address</th>
                <th className="px-4 py-3.5 font-semibold">Date Added</th>
                <th className="px-4 py-3.5 font-semibold">Notifications</th>
                <th className="px-4 py-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {loading && contacts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                    Loading contacts...
                  </td>
                </tr>
              ) : contacts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                    No contacts found. Scan a card to get started!
                  </td>
                </tr>
              ) : (
                contacts.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-800/35 transition-colors">
                    <td className="px-4 py-3.5 font-medium text-white whitespace-nowrap">
                      <div>{c.fullName || '—'}</div>
                      {c.notes && (
                        <div className="text-[11px] text-slate-400 max-w-[180px] truncate" title={c.notes}>
                          {c.notes}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-300 whitespace-nowrap">
                      {c.phone || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-slate-300 whitespace-nowrap">
                      {c.email || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-slate-300">
                      <div className="font-medium text-slate-200">{c.company || '—'}</div>
                      {c.jobTitle && <div className="text-xs text-slate-400">{c.jobTitle}</div>}
                    </td>
                    <td className="px-4 py-3.5 text-slate-400 max-w-[200px] truncate" title={c.address}>
                      {c.address || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-400 whitespace-nowrap">
                      {new Date(c.createdAt.replace(' ', 'T') + 'Z').toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5 text-indigo-400" />
                          <StatusPill status={c.emailStatus} />
                          {c.emailStatus === 'fallback_ready' && (c.gmailLink || c.mailtoLink) && (
                            <a
                              href={c.gmailLink || c.mailtoLink}
                              target={c.gmailLink ? '_blank' : undefined}
                              rel={c.gmailLink ? 'noreferrer' : undefined}
                              className="text-[11px] text-indigo-300 underline hover:text-indigo-200"
                            >
                              {c.gmailLink ? 'Gmail' : 'Send'}
                            </a>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
                          <StatusPill status={c.whatsappStatus} />
                          {c.whatsappLink && c.whatsappStatus === 'fallback_ready' && (
                            <a
                              href={c.whatsappLink}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] text-emerald-300 underline hover:text-emerald-200"
                            >
                              Send
                            </a>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingCards(c)}
                          title="View Card Images"
                          className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResend(c)}
                          disabled={busyId === c.id}
                          title="Resend Welcome Notifications"
                          className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-emerald-400 transition"
                        >
                          <Send className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingContact(c)}
                          title="Edit Contact"
                          className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-indigo-400 transition"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
                          disabled={busyId === c.id}
                          title="Delete Contact"
                          className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-rose-400 transition"
                        >
                          <Trash2 className="h-4 w-4" />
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

      {/* View Card Images Modal */}
      {viewingCards && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-3xl rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-semibold text-white">
                  {viewingCards.fullName || 'Card Images'}
                </h3>
                <p className="text-xs text-slate-400">
                  {viewingCards.company} {viewingCards.jobTitle ? `• ${viewingCards.jobTitle}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingCards(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Front Side
                </span>
                {viewingCards.frontImageUrl ? (
                  <img
                    src={viewingCards.frontImageUrl}
                    alt="Front card"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 object-contain max-h-72"
                  />
                ) : (
                  <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-800 text-xs text-slate-500">
                    No front image
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Back Side
                </span>
                {viewingCards.backImageUrl ? (
                  <img
                    src={viewingCards.backImageUrl}
                    alt="Back card"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 object-contain max-h-72"
                  />
                ) : (
                  <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-800 text-xs text-slate-500">
                    No back image
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Contact Modal */}
      {editingContact && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-xl rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-semibold text-white">Edit Contact</h3>
              <button
                type="button"
                onClick={() => {
                  setEditError(null);
                  setEditingContact(null);
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {editError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
                {editError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  ['fullName', 'Full Name'],
                  ['phone', 'Phone'],
                  ['email', 'Email'],
                  ['company', 'Company'],
                  ['jobTitle', 'Job Title'],
                  ['website', 'Website'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label className="mb-1 block text-xs font-medium text-slate-300">{label}</label>
                  <input
                    type="text"
                    value={editingContact[key]}
                    onChange={(e) =>
                      setEditingContact({ ...editingContact, [key]: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Address</label>
              <input
                type="text"
                value={editingContact.address}
                onChange={(e) =>
                  setEditingContact({ ...editingContact, address: e.target.value })
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Notes / Extra IDs
              </label>
              <textarea
                rows={2}
                value={editingContact.notes}
                onChange={(e) =>
                  setEditingContact({ ...editingContact, notes: e.target.value })
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingContact(null)}
                className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === editingContact.id}
                className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
