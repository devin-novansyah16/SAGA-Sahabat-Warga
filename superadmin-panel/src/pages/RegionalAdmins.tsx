import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ApiError, createRegionalAdmin, getAccounts } from '../utils/api';
import type { Account } from '../utils/api';
import { RT_RW_AREAS, RW_AREA } from '../utils/regions';

const initialForm = { namaLengkap: '', nik: '', umur: '', nomorHP: '', alamat: '', email: '', password: '', jabatan: 'RT' as 'RT' | 'RW', wilayahRT: '' };

export default function RegionalAdmins() {
  const navigate = useNavigate();
  const token = localStorage.getItem('token') || '';
  const [form, setForm] = useState(initialForm);
  const [admins, setAdmins] = useState<Account[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!token) { navigate('/', { replace: true }); return; }
    try { const result = await getAccounts(token, 'admin', '', 1, 50); setAdmins(result.items); }
    catch (reason) { if (reason instanceof ApiError && [401, 403].includes(reason.status)) { localStorage.removeItem('token'); navigate('/', { replace: true }); } else setError(reason instanceof Error ? reason.message : 'Daftar admin gagal dimuat.'); }
  }, [token, navigate]);
  useEffect(() => { void load(); }, [load]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    try {
      await createRegionalAdmin(token, { ...form, umur: Number(form.umur), namaLengkap: form.namaLengkap.trim(), nik: form.nik, nomorHP: form.nomorHP.trim(), alamat: form.alamat.trim(), email: form.email.trim(), wilayahRT: form.wilayahRT.trim() });
      setForm(initialForm); setMessage('Akun Admin RT/RW berhasil dibuat. Admin dapat login melalui /admin di aplikasi warga.'); await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Akun admin gagal dibuat.'); }
    finally { setSaving(false); }
  };

  const inputClass = 'w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500';
  return <main className="min-h-screen bg-slate-50 px-4 py-8 md:px-8"><div className="mx-auto max-w-5xl">
    <button onClick={() => navigate('/dashboard')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-600"><ArrowLeft size={16} /> Kembali ke dashboard</button>
    <h1 className="text-2xl font-bold">Kelola Admin RT/RW</h1><p className="mt-1 text-sm text-slate-500">Buat akun admin wilayah dan lihat wilayah yang sudah terdaftar.</p>
    {(error || message) && <p role="status" className={`mt-5 rounded-xl p-3 text-sm ${error ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>{error || message}</p>}
    <form onSubmit={submit} className="mt-6 rounded-2xl border bg-white p-5 shadow-sm"><h2 className="mb-4 flex items-center gap-2 font-bold"><UserPlus size={18} /> Buat akun admin wilayah</h2><div className="grid gap-3 md:grid-cols-2">
      <input required minLength={2} maxLength={120} className={inputClass} placeholder="Nama lengkap" value={form.namaLengkap} onChange={(e) => setForm({ ...form, namaLengkap: e.target.value })} />
      <input required inputMode="numeric" minLength={8} maxLength={24} className={inputClass} placeholder="NIK" value={form.nik} onChange={(e) => setForm({ ...form, nik: e.target.value.replace(/\D/g, '') })} />
      <input required type="number" min={18} max={100} className={inputClass} placeholder="Umur" value={form.umur} onChange={(e) => setForm({ ...form, umur: e.target.value })} />
      <input required type="tel" className={inputClass} placeholder="Nomor HP" value={form.nomorHP} onChange={(e) => setForm({ ...form, nomorHP: e.target.value })} />
      <input required type="email" className={inputClass} placeholder="Email login" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <input required type="password" minLength={8} className={inputClass} placeholder="Password sementara (min. 8 karakter)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
      <select className={inputClass} value={form.jabatan} onChange={(e) => setForm({ ...form, jabatan: e.target.value as 'RT' | 'RW', wilayahRT: '' })}><option value="RT">Admin RT</option><option value="RW">Admin RW</option></select>
      <select required className={inputClass} value={form.wilayahRT} onChange={(e) => setForm({ ...form, wilayahRT: e.target.value })}>
        <option value="" disabled>{form.jabatan === 'RT' ? 'Pilih wilayah RT' : 'Pilih wilayah RW'}</option>
        {form.jabatan === 'RT' ? RT_RW_AREAS.map((area) => <option key={area} value={area}>{area}</option>) : <option value={RW_AREA}>{RW_AREA} · mencakup RT 01–RT 05</option>}
      </select>
      <textarea required maxLength={300} className={`${inputClass} md:col-span-2`} placeholder="Alamat" value={form.alamat} onChange={(e) => setForm({ ...form, alamat: e.target.value })} />
    </div><button disabled={saving} className="mt-4 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Membuat akun…' : 'Buat akun admin'}</button></form>
    <section className="mt-6 overflow-hidden rounded-2xl border bg-white"><h2 className="border-b p-5 font-bold">Admin yang terdaftar</h2><div className="divide-y">{admins.length ? admins.map((admin) => <div key={admin.id} className="flex flex-wrap justify-between gap-2 p-4"><span className="font-semibold">{admin.name}</span><span className="text-sm text-slate-500">{admin.type} · {admin.detail} · {admin.email}</span></div>) : <p className="p-5 text-sm text-slate-500">Belum ada Admin RT/RW terdaftar.</p>}</div></section>
  </div></main>;
}
