import { useState } from 'react';
import type { FormEvent } from 'react';
import { CheckCircle, KeyRound } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError, completePasswordReset, requestPasswordReset } from '../utils/api';
import type { ResetAccountType } from '../utils/api';

const inputClass = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-50';

export default function EmailAction() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const initialType = params.get('type');
  const [email, setEmail] = useState('');
  const [accountType, setAccountType] = useState<ResetAccountType>(initialType === 'ADMIN_RT_RW' || initialType === 'SUPER_ADMIN' ? initialType : 'WARGA');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [complete, setComplete] = useState(false);

  const sendLink = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const result = await requestPasswordReset(email.trim(), accountType);
      setMessage(result.message);
    } catch (reason) { setError(reason instanceof ApiError ? reason.message : 'Permintaan gagal. Pastikan backend berjalan.'); }
    finally { setBusy(false); }
  };

  const savePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    if (password !== confirmation) { setError('Password dan konfirmasi password tidak sama.'); setBusy(false); return; }
    try { const result = await completePasswordReset(token, password); setMessage(result.message); setComplete(true); }
    catch (reason) { setError(reason instanceof ApiError ? reason.message : 'Password gagal diubah.'); }
    finally { setBusy(false); }
  };

  const hasResetToken = Boolean(token);
  return <main className="grid min-h-screen place-items-center bg-gradient-to-br from-emerald-50 via-white to-slate-50 px-4 py-12">
    <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-xl sm:p-9">
      <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-100 text-emerald-700"><KeyRound /></div>
      <h1 className="text-center text-2xl font-bold text-slate-950">{hasResetToken ? 'Buat password baru' : 'Lupa password?'}</h1>
      <p className="mt-2 text-center text-sm leading-6 text-slate-500">{hasResetToken ? 'Buat password baru untuk akunmu.' : 'Kami akan mengirim tautan pengaturan password jika akun ditemukan.'}</p>
      {!complete && (hasResetToken ? <form onSubmit={savePassword} className="mt-6 space-y-4">
        <label className="block text-sm font-semibold text-slate-700">Password baru<input required minLength={8} maxLength={100} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputClass} mt-2 font-normal`} /></label>
        <label className="block text-sm font-semibold text-slate-700">Ulangi password<input required minLength={8} maxLength={100} type="password" autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} className={`${inputClass} mt-2 font-normal`} /></label>
        <button disabled={busy} className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white disabled:opacity-60">{busy ? 'Menyimpan…' : 'Simpan password baru'}</button>
      </form> : !hasResetToken ? <form onSubmit={sendLink} className="mt-6 space-y-4">
        <label className="block text-sm font-semibold text-slate-700">Jenis akun<select className={`${inputClass} mt-2 font-normal`} value={accountType} onChange={(e) => setAccountType(e.target.value as ResetAccountType)}><option value="WARGA">Warga</option><option value="ADMIN_RT_RW">Admin RT/RW</option><option value="SUPER_ADMIN">Super Admin</option></select></label>
        <label className="block text-sm font-semibold text-slate-700">Email<input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`${inputClass} mt-2 font-normal`} placeholder="nama@email.com" /></label>
        <button disabled={busy} className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white disabled:opacity-60">{busy ? 'Mengirim…' : 'Kirim tautan reset'}</button>
      </form> : null)}
      {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {message && <p role="status" className="mt-4 flex gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle size={17} className="shrink-0" />{message}</p>}
      {complete && !error && <p className="mt-6 text-center text-sm"><Link to="/login" className="font-semibold text-emerald-700 hover:underline">Kembali ke halaman login</Link></p>}
      {!complete && <p className="mt-6 text-center text-sm"><Link to="/login" className="font-semibold text-slate-500 hover:text-slate-800">Kembali ke login</Link></p>}
    </section>
  </main>;
}
