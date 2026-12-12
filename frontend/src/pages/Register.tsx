import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, CheckCircle, Home, UserPlus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, registerWarga } from '../utils/api';
import { RT_RW_AREAS } from '../utils/regions';

const initialForm = {
  namaLengkap: '',
  nik: '',
  umur: '',
  nomorHP: '',
  alamat: '',
  wilayahRT: '',
  email: '',
  password: '',
};

export default function Register() {
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setMessage('');
    try {
      const result = await registerWarga({
        namaLengkap: form.namaLengkap.trim(),
        nik: form.nik.trim(),
        umur: Number(form.umur),
        nomorHP: form.nomorHP.trim(),
        alamat: form.alamat.trim(),
        wilayahRT: form.wilayahRT.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      setSuccess(true);
      setMessage(result.message);
      window.setTimeout(() => navigate('/login'), 1800);
    } catch (error) {
      setSuccess(false);
      setMessage(error instanceof ApiError ? error.message : 'Server tidak terhubung. Pastikan backend sedang berjalan.');
    } finally {
      setLoading(false);
    }
  };

  const fieldClass = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-green-500 focus:bg-white focus:ring-4 focus:ring-green-50';

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 px-4 pb-12 pt-28">
      <div className="mx-auto grid w-full max-w-6xl items-start gap-8 md:grid-cols-[1.05fr_0.95fr]">
        <div className="rounded-3xl bg-gradient-to-br from-green-700 to-emerald-500 p-8 text-white shadow-xl md:sticky md:top-28 md:p-10">
          <div className="mb-8 grid h-14 w-14 place-items-center rounded-2xl bg-white/15"><UserPlus size={26} /></div>
          <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-emerald-100">Mulai di sini</p>
          <h1 className="text-3xl font-bold leading-tight md:text-4xl">Bergabung dengan Sahabat Warga</h1>
          <p className="mt-4 leading-7 text-green-50">Buat akun warga agar booking fasilitas dan keanggotaan komunitas tercatat atas namamu.</p>
          <div className="mt-8 space-y-4">
            {['Data akun tersimpan di database', 'Booking bisa dilihat kembali', 'Keanggotaan komunitas tercatat'].map((text) => (
              <div key={text} className="flex items-center gap-3 text-sm text-green-50"><CheckCircle size={18} className="shrink-0 text-emerald-100" />{text}</div>
            ))}
          </div>
          <div className="mt-10 flex items-center gap-3 border-t border-white/20 pt-6 text-sm text-emerald-50">
            <Home size={18} /> Satu akun untuk layanan lingkunganmu
          </div>
        </div>

        <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-xl md:p-9">
          <div className="mb-7">
            <h2 className="text-2xl font-bold text-slate-900">Buat akun warga</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">Isi data dengan benar. Email dan NIK harus belum pernah terdaftar.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-slate-700">Nama lengkap</span>
              <input className={fieldClass} required maxLength={120} autoComplete="name" value={form.namaLengkap} onChange={(event) => setForm({ ...form, namaLengkap: event.target.value })} placeholder="Nama sesuai identitas" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-slate-700">NIK</span>
                <input className={fieldClass} required minLength={8} maxLength={24} inputMode="numeric" autoComplete="off" value={form.nik} onChange={(event) => setForm({ ...form, nik: event.target.value.replace(/\D/g, '') })} placeholder="Nomor identitas" />
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-slate-700">Umur</span>
                <input className={fieldClass} required type="number" min={1} max={120} value={form.umur} onChange={(event) => setForm({ ...form, umur: event.target.value })} placeholder="Contoh: 25" />
              </label>
            </div>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-slate-700">Nomor HP</span>
              <input className={fieldClass} required type="tel" autoComplete="tel" value={form.nomorHP} onChange={(event) => setForm({ ...form, nomorHP: event.target.value })} placeholder="08xxxxxxxxxx" />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-slate-700">Alamat</span>
              <textarea className={`${fieldClass} min-h-20 resize-y`} required maxLength={300} autoComplete="street-address" value={form.alamat} onChange={(event) => setForm({ ...form, alamat: event.target.value })} placeholder="Alamat tempat tinggal" />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-slate-700">Wilayah RT/RW</span>
              <select className={fieldClass} required value={form.wilayahRT} onChange={(event) => setForm({ ...form, wilayahRT: event.target.value })}>
                <option value="" disabled>Pilih RT tempat tinggal</option>
                {RT_RW_AREAS.map((area) => <option key={area} value={area}>{area}</option>)}
              </select>
              <span className="text-xs text-slate-500">Pilih wilayah sesuai RT tempat tinggal agar booking terlihat oleh admin wilayah yang tepat.</span>
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-slate-700">Email</span>
              <input className={fieldClass} required type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="nama@email.com" />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-slate-700">Password</span>
              <input className={fieldClass} required type="password" minLength={8} autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Minimal 8 karakter" />
            </label>

            {message && <p role="status" className={`rounded-xl border p-3 text-sm ${success ? 'border-green-200 bg-green-50 text-green-800' : 'border-rose-200 bg-rose-50 text-rose-700'}`}>{message}</p>}
            <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-green-600 to-emerald-500 py-3.5 font-semibold text-white shadow-lg shadow-green-600/15 transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-70">
              {loading ? 'Menyimpan akun…' : <>Daftar sekarang <ArrowRight size={18} /></>}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">Sudah punya akun? <Link to="/login" className="font-semibold text-green-700 hover:text-green-800">Masuk</Link></p>
        </div>
      </div>
    </div>
  );
}
