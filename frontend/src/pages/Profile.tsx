import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { CalendarDays, Edit, LogOut, Save, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, cancelWargaBooking, getWargaBookings, getWargaProfile, updateWargaProfile } from '../utils/api';
import type { WargaBooking, WargaProfile } from '../utils/api';
import { canonicalRegion, formatWargaRegion, RT_RW_AREAS } from '../utils/regions';

export default function Profile() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<WargaProfile | null>(null);
  const [bookings, setBookings] = useState<WargaBooking[]>([]);
  const [form, setForm] = useState({ namaLengkap: '', umur: '', nomorHp: '', alamat: '', wilayahRt: '' });
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token || token === 'dummy_token_12345') { navigate('/login', { replace: true }); return; }
    let active = true;
    Promise.all([getWargaProfile(token), getWargaBookings(token)])
      .then(([data, bookingData]) => {
        if (!active) return;
        setProfile(data);
        setForm({ namaLengkap: data.namaLengkap, umur: String(data.umur), nomorHp: data.nomorHp, alamat: data.alamat, wilayahRt: canonicalRegion(data.wilayahRt) });
        setBookings(bookingData.items);
      })
      .catch((reason: unknown) => {
        if (reason instanceof ApiError && reason.status === 401) { localStorage.removeItem('token'); localStorage.removeItem('isLogin'); navigate('/login', { replace: true }); }
        else setError(reason instanceof Error ? reason.message : 'Profil gagal dimuat.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [navigate]);

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const token = localStorage.getItem('token');
    if (!token) { navigate('/login'); return; }
    setSaving(true); setError(''); setNotice('');
    try {
      const result = await updateWargaProfile(token, { ...form, umur: Number(form.umur) });
      setProfile(result.user); setEditing(false); setNotice(result.message);
      localStorage.setItem('userName', result.user.namaLengkap);
      window.dispatchEvent(new Event('authChange'));
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Profil gagal diperbarui.'); }
    finally { setSaving(false); }
  };

  const cancelBooking = async (id: number) => {
    const token = localStorage.getItem('token');
    if (!token || !window.confirm('Batalkan pengajuan booking ini? Slot waktunya akan tersedia kembali.')) return;
    setCancellingId(id); setError(''); setNotice('');
    try {
      const result = await cancelWargaBooking(token, id);
      setBookings((items) => items.map((item) => item.id === id ? { ...item, status: 'DIBATALKAN' } : item));
      setNotice(result.message);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Booking gagal dibatalkan.'); }
    finally { setCancellingId(null); }
  };

  const logout = () => {
    ['token', 'isLogin', 'userName', 'userEmail', 'userAvatar', 'role'].forEach((key) => localStorage.removeItem(key));
    window.dispatchEvent(new Event('authChange'));
    navigate('/');
  };

  if (loading) return <main className="grid min-h-screen place-items-center pt-16 text-slate-500">Memuat profil dari database…</main>;
  if (!profile) return <main className="mx-auto min-h-screen max-w-3xl px-4 pt-28"><p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-700">{error || 'Profil tidak tersedia.'}</p><Link to="/login" className="mt-4 inline-block font-semibold text-emerald-700">Masuk kembali</Link></main>;

  const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-emerald-500';
  return <main className="min-h-screen bg-slate-50 px-4 pb-16 pt-24 md:px-8"><div className="mx-auto max-w-5xl">
    <header className="mb-7 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-emerald-700 to-green-500 p-7 text-white shadow-lg"><div className="flex items-center gap-4"><div className="grid h-16 w-16 place-items-center rounded-2xl bg-white/15 text-2xl font-bold">{profile.namaLengkap.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div><div><p className="text-sm text-emerald-100">Profil warga</p><h1 className="text-2xl font-bold">{profile.namaLengkap}</h1><p className="mt-1 text-sm font-semibold text-emerald-100">{formatWargaRegion(profile.wilayahRt)}</p><p className="mt-1 text-sm text-emerald-100">{profile.email}</p></div></div><button onClick={logout} className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold hover:bg-white/25"><LogOut size={16} /> Keluar</button></header>
    {(error || notice) && <p role="status" className={`mb-5 rounded-xl p-3 text-sm ${error ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>{error || notice}</p>}
    <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <section className="rounded-2xl border bg-white p-6 shadow-sm"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-xl font-bold">Informasi akun</h2><p className="mt-1 text-sm text-slate-500">Data diambil langsung dari akun Anda.</p></div><button onClick={() => setEditing((value) => !value)} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold text-emerald-700">{editing ? <X size={16} /> : <Edit size={16} />}{editing ? 'Batal' : 'Edit'}</button></div>
        {editing ? <form onSubmit={saveProfile} className="space-y-3">
          <label className="block text-xs font-semibold text-slate-500">Nama lengkap<input required minLength={2} maxLength={120} className={`${inputClass} mt-1`} value={form.namaLengkap} onChange={(e) => setForm({ ...form, namaLengkap: e.target.value })} /></label>
          <label className="block text-xs font-semibold text-slate-500">Umur<input required type="number" min={1} max={120} className={`${inputClass} mt-1`} value={form.umur} onChange={(e) => setForm({ ...form, umur: e.target.value })} /></label>
          <label className="block text-xs font-semibold text-slate-500">Nomor HP<input required minLength={8} className={`${inputClass} mt-1`} value={form.nomorHp} onChange={(e) => setForm({ ...form, nomorHp: e.target.value })} /></label>
          <label className="block text-xs font-semibold text-slate-500">Alamat<textarea required minLength={5} maxLength={300} className={`${inputClass} mt-1`} value={form.alamat} onChange={(e) => setForm({ ...form, alamat: e.target.value })} /></label>
          <label className="block text-xs font-semibold text-slate-500">Wilayah RT/RW<select required className={`${inputClass} mt-1`} value={form.wilayahRt} onChange={(e) => setForm({ ...form, wilayahRt: e.target.value })}><option value="" disabled>Pilih RT tempat tinggal</option>{RT_RW_AREAS.map((area) => <option key={area} value={area}>{area}</option>)}</select></label>
          <button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"><Save size={16} />{saving ? 'Menyimpan…' : 'Simpan perubahan'}</button>
        </form> : <dl className="space-y-4 text-sm">
          <div><dt className="text-slate-500">Nama lengkap</dt><dd className="mt-1 font-semibold">{profile.namaLengkap}</dd></div><div><dt className="text-slate-500">Email</dt><dd className="mt-1 font-semibold">{profile.email}</dd></div><div><dt className="text-slate-500">NIK</dt><dd className="mt-1 font-semibold">{profile.nik}</dd></div><div><dt className="text-slate-500">Umur</dt><dd className="mt-1 font-semibold">{profile.umur} tahun</dd></div><div><dt className="text-slate-500">Nomor HP</dt><dd className="mt-1 font-semibold">{profile.nomorHp}</dd></div><div><dt className="text-slate-500">Alamat</dt><dd className="mt-1 font-semibold">{profile.alamat}</dd></div><div><dt className="text-slate-500">Wilayah RT/RW</dt><dd className="mt-1 font-semibold">{profile.wilayahRt || 'Belum diisi'}</dd></div>
        </dl>}
      </section>
      <section className="rounded-2xl border bg-white p-6 shadow-sm"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-xl font-bold">Riwayat booking</h2><p className="mt-1 text-sm text-slate-500">{bookings.length} pengajuan tersimpan</p></div><Link to="/fasilitas" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">Booking fasilitas</Link></div>
        {bookings.length === 0 ? <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-slate-500">Belum ada booking.</div> : <div className="space-y-3">{bookings.map((booking) => <article key={booking.id} className="rounded-xl border p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-bold">{booking.facilityName}</h3><p className="mt-1 inline-flex items-center gap-1 text-sm text-slate-500"><CalendarDays size={14} />{new Date(`${booking.bookingDate.slice(0, 10)}T12:00:00`).toLocaleDateString('id-ID')} · {booking.timeSlot.replace('-', '–')}</p></div><div className="flex items-center gap-2"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${booking.status === 'MENUNGGU' ? 'bg-amber-50 text-amber-700' : booking.status === 'DIKONFIRMASI' ? 'bg-emerald-50 text-emerald-700' : booking.status === 'DITOLAK' ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>{booking.status === 'MENUNGGU' ? 'Menunggu konfirmasi' : booking.status === 'DIKONFIRMASI' ? 'Dikonfirmasi' : booking.status === 'DITOLAK' ? 'Ditolak' : 'Dibatalkan'}</span>{booking.status === 'MENUNGGU' && <button disabled={cancellingId !== null} onClick={() => void cancelBooking(booking.id)} className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-700 disabled:opacity-50">{cancellingId === booking.id ? 'Membatalkan…' : 'Batalkan'}</button>}</div></div></article>)}</div>}
      </section>
    </div>
  </div></main>;
}
