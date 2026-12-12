import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { completeSuperAdminPasswordReset, requestSuperAdminPasswordReset } from '../utils/api';

export default function PasswordReset() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setMessage(''); setError('');
    try {
      if (!token) {
        const result = await requestSuperAdminPasswordReset(email.trim()); setMessage(result.message);
      } else {
        if (password !== confirmation) throw new Error('Password dan konfirmasi password tidak sama.');
        const result = await completeSuperAdminPasswordReset(token, password); setMessage(result.message); setComplete(true);
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Permintaan reset password gagal.'); }
    finally { setBusy(false); }
  };

  const inputClass = 'mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-violet-500';
  return <main className="grid min-h-screen place-items-center bg-slate-50 px-4 py-10"><section className="w-full max-w-md rounded-3xl border bg-white p-8 shadow-xl">
    <h1 className="text-2xl font-bold text-slate-950">{token ? 'Buat password baru' : 'Lupa password Super Admin?'}</h1>
    <p className="mt-2 text-sm leading-6 text-slate-500">Tautan reset dikirim ke email akun dan berlaku selama 30 menit.</p>
    <form onSubmit={submit} className="mt-6 space-y-4">
      {!token ? <label className="block text-sm font-semibold">Email akun<input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} /></label> : <><label className="block text-sm font-semibold">Password baru<input required minLength={8} maxLength={100} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} /></label><label className="block text-sm font-semibold">Ulangi password<input required minLength={8} maxLength={100} type="password" autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} className={inputClass} /></label></>}
      <button disabled={busy} className="w-full rounded-xl bg-violet-700 px-4 py-3 font-semibold text-white disabled:opacity-60">{busy ? 'Memproses…' : token ? 'Simpan password baru' : 'Kirim tautan reset'}</button>
    </form>
    {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}{message && <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
    {(complete || !token) && <p className="mt-5 text-center text-sm"><Link to="/" className="font-semibold text-violet-700 hover:underline">Kembali ke login</Link></p>}
  </section></main>;
}
