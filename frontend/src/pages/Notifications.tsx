import { useEffect, useState } from 'react';
import { Bell, CalendarDays } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, getWargaNotifications, markWargaNotificationsRead } from '../utils/api';
import type { WargaNotification } from '../utils/api';

export default function Notifications() {
  const navigate = useNavigate();
  const [items, setItems] = useState<WargaNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token || localStorage.getItem('role') !== 'WARGA') {
      navigate('/login', { replace: true });
      return;
    }
    let active = true;
    void getWargaNotifications(token)
      .then(async (result) => {
        if (!active) return;
        setItems(result.items);
        if (result.unread > 0) {
          await markWargaNotificationsRead(token);
          if (active) setItems((current) => current.map((item) => ({ ...item, isRead: true })));
          window.dispatchEvent(new Event('authChange'));
        }
      })
      .catch((reason: unknown) => {
        if (reason instanceof ApiError && reason.status === 401) {
          localStorage.removeItem('token'); localStorage.removeItem('isLogin'); navigate('/login', { replace: true });
        } else setError(reason instanceof Error ? reason.message : 'Notifikasi gagal dimuat.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [navigate]);

  return <main className="min-h-screen bg-slate-50 px-4 pb-12 pt-24 md:px-8"><div className="mx-auto max-w-3xl">
    <header className="mb-6 flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-700"><Bell /></div><div><h1 className="text-2xl font-bold text-slate-950">Notifikasi</h1><p className="text-sm text-slate-500">Pembaruan status booking dan aktivitas akunmu.</p></div></header>
    {error && <p role="alert" className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {loading ? <p className="p-8 text-center text-sm text-slate-500">Memuat notifikasi…</p> : items.length ? <ul className="divide-y divide-slate-100">{items.map((item) => <li key={item.id} className={`flex gap-4 p-5 ${item.isRead ? '' : 'bg-emerald-50/60'}`}><div className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-emerald-700 shadow-sm"><CalendarDays size={18} /></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold text-slate-900">{item.title}</h2><time className="text-xs text-slate-400">{new Date(item.createdAt).toLocaleString('id-ID')}</time></div><p className="mt-1 text-sm leading-6 text-slate-600">{item.message}</p><Link to="/profile" className="mt-3 inline-block text-xs font-semibold text-emerald-700 hover:underline">Lihat riwayat booking</Link></div></li>)}</ul> : <div className="p-10 text-center"><Bell className="mx-auto text-slate-300" size={28} /><p className="mt-3 font-semibold text-slate-700">Belum ada notifikasi</p><p className="mt-1 text-sm text-slate-500">Pembaruan booking akan muncul di sini.</p></div>}
    </section>
  </div></main>;
}
