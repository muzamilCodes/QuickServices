'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2, Loader2, Reply, CheckCircle2 } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { getApiBaseUrl } from '@/lib/apiBase';

interface ContactItem {
  _id: string;
  name: string;
  topic: string;
  email: string;
  phone: string;
  message: string;
  status?: string;
  adminNote?: string;
  createdAt: string;
}

export default function AdminContactsPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [message, setMessage] = useState('');

  // Reply state
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replySending, setReplySending] = useState(false);

  const API_URL = getApiBaseUrl();

  const getHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem('token')}`,
    'Content-Type': 'application/json',
  });

  const fetchContacts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/admin/contacts?limit=100`, { headers: getHeaders() });
      const data = await res.json();
      if (data.success) setContacts(data.contacts || []);
    } catch (err) {
      console.error(err);
      setMessage('Unable to load contacts.');
    } finally {
      setLoading(false);
    }
  }, []);

  const deleteContact = async (id: string) => {
    if (!confirm('Delete this message?')) return;
    try {
      const res = await fetch(`${API_URL}/admin/contacts/${id}`, { method: 'DELETE', headers: getHeaders() });
      const data = await res.json();
      if (data.success) {
        setMessage('Contact deleted');
        await fetchContacts();
      } else setMessage(data.message || 'Delete failed');
    } catch (err) {
      console.error(err);
      setMessage('Delete failed');
    }
  };

  const openReply = (id: string, existingNote?: string) => {
    setReplyingId(id);
    setReplyText(existingNote || '');
    setMessage('');
  };

  const sendReply = async (id: string) => {
    const body = replyText.trim();
    if (!body) {
      setMessage('Type a reply before sending.');
      return;
    }
    setReplySending(true);
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/admin/contacts/${id}/reply`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ message: body }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage('Reply sent to the customer by email.');
        setReplyingId(null);
        setReplyText('');
        await fetchContacts();
      } else {
        setMessage(data.message || 'Could not send reply.');
      }
    } catch (err) {
      console.error(err);
      setMessage('Network error sending reply.');
    } finally {
      setReplySending(false);
    }
  };

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
      return;
    }
    if (!isAuthenticated) return;
    const timer = setTimeout(() => {
      void fetchContacts();
    }, 0);
    return () => clearTimeout(timer);
  }, [isAuthenticated, isLoading, fetchContacts, router]);

  if (loading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>;

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex items-center gap-4">
          <button onClick={() => router.push('/admin')} className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200">←</button>
          <div>
            <h1 className="text-3xl font-semibold text-slate-950 mb-2">Contacts</h1>
            <p className="text-slate-600">View and manage messages sent via the public contact form.</p>
          </div>
        </div>

        {message && <div className="mb-6 rounded-2xl bg-amber-50 p-4 text-amber-800">{message}</div>}

        <div className="space-y-4">
          {contacts.length === 0 ? (
            <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">No messages found.</p>
          ) : (
            contacts.map((c) => (
              <div key={c._id} className="rounded-2xl border border-slate-200 bg-white/90 p-6 shadow">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-900">{c.name} · {c.topic}</h3>
                      {c.status === 'replied' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Replied
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-600">{c.email} · {c.phone}</p>
                    <p className="mt-3 text-sm text-slate-700">{c.message}</p>
                    {c.adminNote && (
                      <div className="mt-3 rounded-xl border-l-4 border-blue-500 bg-blue-50 p-3 text-sm text-slate-700">
                        <span className="font-semibold text-blue-700">Your reply: </span>{c.adminNote}
                      </div>
                    )}
                    <p className="mt-3 text-xs text-slate-500">{new Date(c.createdAt).toLocaleString()}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => (replyingId === c._id ? setReplyingId(null) : openReply(c._id, c.adminNote))}
                      className="p-2 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition"
                      title="Reply by email"
                    >
                      <Reply className="h-5 w-5" />
                    </button>
                    <button onClick={() => deleteContact(c._id)} className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition" title="Delete">
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                {replyingId === c._id && (
                  <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Reply to {c.email}
                    </label>
                    <textarea
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      rows={4}
                      placeholder="Write your reply. It will be emailed to the customer."
                      className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                    />
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        onClick={() => sendReply(c._id)}
                        disabled={replySending}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700 transition disabled:opacity-60"
                      >
                        {replySending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        {replySending ? 'Sending...' : 'Send Reply'}
                      </button>
                      <button
                        onClick={() => setReplyingId(null)}
                        disabled={replySending}
                        className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-white transition disabled:opacity-60"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
