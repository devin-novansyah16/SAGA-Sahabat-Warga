import { ArrowRight, Building2, Home, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function LoginChoice() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 px-4 py-12">
      <div className="mx-auto flex min-h-[75vh] max-w-5xl flex-col justify-center">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-emerald-100 text-emerald-700">
            <Users size={30} />
          </div>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-emerald-700">Sahabat Warga</p>
          <h1 className="mt-3 text-3xl font-extrabold text-slate-950 sm:text-4xl">Pilih jenis akun untuk masuk</h1>
          <p className="mt-3 text-slate-600">Pilih halaman login yang sesuai. Warga dan Admin RT/RW memiliki menu dan dashboard masing-masing.</p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <Link to="/login/warga" className="group rounded-3xl border border-emerald-100 bg-white p-7 shadow-lg shadow-emerald-900/5 transition hover:-translate-y-1 hover:border-emerald-300 hover:shadow-xl sm:p-9">
            <div className="flex items-start justify-between gap-4">
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-100 text-emerald-700"><Home size={27} /></div>
              <ArrowRight className="mt-2 text-slate-300 transition group-hover:translate-x-1 group-hover:text-emerald-700" />
            </div>
            <h2 className="mt-7 text-2xl font-bold text-slate-900">Login sebagai Warga</h2>
            <p className="mt-2 leading-7 text-slate-600">Masuk untuk memesan fasilitas, bergabung dengan komunitas, dan melihat aktivitas akun warga.</p>
            <span className="mt-6 inline-flex items-center gap-2 font-semibold text-emerald-700">Lanjut ke login warga <ArrowRight size={17} /></span>
          </Link>

          <Link to="/login/admin" className="group rounded-3xl border border-blue-100 bg-white p-7 shadow-lg shadow-blue-900/5 transition hover:-translate-y-1 hover:border-blue-300 hover:shadow-xl sm:p-9">
            <div className="flex items-start justify-between gap-4">
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-blue-100 text-blue-700"><Building2 size={27} /></div>
              <ArrowRight className="mt-2 text-slate-300 transition group-hover:translate-x-1 group-hover:text-blue-700" />
            </div>
            <h2 className="mt-7 text-2xl font-bold text-slate-900">Login sebagai Admin RT/RW</h2>
            <p className="mt-2 leading-7 text-slate-600">Masuk ke dashboard pengelolaan wilayah untuk memeriksa booking, data warga, dan anggota komunitas.</p>
            <span className="mt-6 inline-flex items-center gap-2 font-semibold text-blue-700">Lanjut ke login admin <ShieldCheck size={17} /></span>
          </Link>
        </div>

        <p className="mt-8 text-center text-sm text-slate-500">Belum memiliki akun warga? <Link to="/register" className="font-semibold text-emerald-700 hover:underline">Daftar sebagai warga</Link></p>
      </div>
    </main>
  );
}
