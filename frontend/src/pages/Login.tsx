import { useState } from 'react';
import type { FormEvent } from 'react';
import { CheckCircle, Eye, EyeOff, Home, Lock, Mail, Users } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, getWargaProfile, loginWarga } from '../utils/api';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      const response = await loginWarga(form.email.trim(), form.password);
      localStorage.setItem('token', response.token);
      localStorage.setItem('role', response.role);
      localStorage.setItem('isLogin', 'true');
      localStorage.setItem('userEmail', form.email.trim());
      try {
        const profile = await getWargaProfile(response.token);
        localStorage.setItem('userName', profile.namaLengkap);
      } catch {
        localStorage.setItem('userName', form.email.split('@')[0] || 'Warga');
      }
      localStorage.setItem(
        'userAvatar',
        `https://ui-avatars.com/api/?name=${encodeURIComponent(localStorage.getItem('userName') || 'Warga')}&background=10B981&color=fff`,
      );
      window.dispatchEvent(new Event('authChange'));
            navigate('/');
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'Server tidak terhubung. Pastikan backend sedang berjalan.');
    } finally {
      setLoading(false);
    }
  };

  const benefits = ['Booking fasilitas publik', 'Forum komunitas warga', 'Riwayat aktivitas tersimpan', 'Layanan warga dalam satu tempat'];

  return (
    <div className="min-h-screen pt-24 flex items-center justify-center bg-gradient-to-br from-green-50 via-white to-emerald-50 px-4 pb-12">
      <div className="w-full max-w-6xl grid md:grid-cols-2 gap-8 items-center">
        <div className="hidden md:block">
          <div className="bg-gradient-to-br from-green-700 to-emerald-500 text-white rounded-3xl p-10 shadow-2xl">
            <div className="inline-flex items-center gap-2 mb-6 px-4 py-2 bg-white/15 rounded-full text-sm">
              <span className="w-2 h-2 bg-emerald-200 rounded-full" /> Platform Digital Lingkungan
            </div>
            <h1 className="text-4xl font-bold mb-4">Ruang bersama untuk warga</h1>
            <p className="text-green-50 text-lg mb-8">Masuk untuk memesan fasilitas dan terhubung dengan komunitas di lingkunganmu.</p>
            <div className="space-y-4">
              {benefits.map((benefit) => (
                <div key={benefit} className="flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-emerald-100" />
                  <span className="text-green-50">{benefit}</span>
                </div>
              ))}
            </div>
            <div className="mt-10 flex items-center gap-4 rounded-2xl bg-white/10 p-5">
              <div className="grid h-12 w-12 place-items-center rounded-xl bg-white/15"><Users size={24} /></div>
              <div><p className="font-bold">Sahabat Warga</p><p className="text-sm text-green-100">Komunitas yang tumbuh bersama</p></div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl shadow-xl border border-slate-100 p-8 md:p-10">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-green-50 rounded-2xl mb-4">
              <div className="w-10 h-10 bg-gradient-to-r from-green-600 to-emerald-500 rounded-xl flex items-center justify-center"><Home className="w-5 h-5 text-white" /></div>
            </div>
            <h2 className="text-3xl font-bold text-slate-900 mb-2">Selamat datang kembali</h2>
            <p className="text-slate-500">Masuk ke akun Sahabat Warga</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-700">Email</span>
              <span className="relative block">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={19} />
                <input type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="nama@email.com" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3.5 pl-12 pr-4 outline-none focus:border-green-500 focus:bg-white focus:ring-4 focus:ring-green-50" />
              </span>
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-700">Password</span>
              <span className="relative block">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={19} />
                <input type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Masukkan password" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3.5 pl-12 pr-12 outline-none focus:border-green-500 focus:bg-white focus:ring-4 focus:ring-green-50" />
                <button type="button" aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'} onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700">{showPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button>
              </span>
            </label>

            <button type="submit" disabled={loading} className="w-full rounded-xl bg-gradient-to-r from-green-600 to-emerald-500 py-3.5 font-semibold text-white shadow-lg shadow-green-600/15 transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-70">
              {loading ? 'Memeriksa akun…' : 'Masuk'}
            </button>
            {message && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-center text-sm text-rose-700">{message}</p>}
            <div className="text-right text-sm"><Link to="/reset-password?type=WARGA" className="font-semibold text-green-700 hover:underline">Lupa password?</Link></div>
          </form>

          <p className="mt-7 border-t border-slate-100 pt-6 text-center text-sm text-slate-600">
            Belum punya akun? <Link to="/register" className="font-semibold text-green-700 hover:text-green-800">Daftar di sini</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
