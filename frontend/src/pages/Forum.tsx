import { useEffect, useMemo, useState } from 'react';
import { MapPin, Search, Store } from 'lucide-react';
import { getUmkmListings } from '../utils/api';
import type { UmkmListing } from '../utils/api';

const inputClass = 'w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500';

export default function Forum() {
  const [businesses, setBusinesses] = useState<UmkmListing[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    getUmkmListings(localStorage.getItem('token'))
      .then((result) => setBusinesses(result.items.filter((item) => item.category.trim().toLocaleLowerCase('id-ID') === 'kuliner')))
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Daftar UMKM kuliner gagal dimuat.'));
  }, []);

  const filteredBusinesses = useMemo(() => businesses.filter((item) =>
    `${item.name} ${item.description} ${item.owner} ${item.location} ${item.products.join(' ')}`
      .toLocaleLowerCase('id-ID').includes(search.toLocaleLowerCase('id-ID'))), [businesses, search]);

  return <main className="min-h-screen bg-gradient-to-b from-white to-amber-50 px-4 pb-16 pt-24 md:px-8">
    <div className="mx-auto max-w-7xl">
      <header className="mb-8 rounded-3xl bg-gradient-to-r from-amber-600 to-orange-500 p-7 text-white shadow-lg md:p-10">
        <p className="text-sm font-semibold uppercase tracking-wide text-amber-100">Direktori usaha warga</p>
        <h1 className="mt-2 text-4xl font-extrabold">UMKM Kuliner</h1>
        <p className="mt-3 max-w-2xl text-amber-50">Temukan makanan, minuman, dan camilan dari usaha warga. Ingin mendaftarkan usaha? Hubungi Admin RT/RW di wilayah Anda agar membantu memasukkan usaha ke direktori.</p>
        <div className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm"><Store size={16} />{businesses.length} usaha kuliner</div>
      </header>

      {error && <p role="alert" className="mb-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div><h2 className="text-xl font-bold text-slate-900">Daftar usaha kuliner warga</h2><p className="mt-1 text-sm text-slate-500">Pendaftaran dan perubahan data dibantu oleh Admin RT/RW.</p></div>
        <label className="relative block sm:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
          <input className={`${inputClass} pl-10`} placeholder="Cari nama usaha, menu, atau lokasi" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
      </div>

      {filteredBusinesses.length === 0 ? <div className="rounded-2xl border border-dashed bg-white p-10 text-center">
        <Store className="mx-auto text-amber-500" size={30} />
        <p className="mt-3 font-semibold text-slate-800">{search ? 'UMKM kuliner tidak ditemukan' : 'Belum ada UMKM kuliner'}</p>
        <p className="mt-1 text-sm text-slate-500">{search ? 'Coba kata pencarian lain.' : 'Warga yang ingin mendaftar dapat menghubungi Admin RT/RW.'}</p>
        {!search && <p className="mx-auto mt-4 max-w-lg rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Untuk mendaftarkan usaha kuliner, sampaikan nama usaha, menu, lokasi, dan foto kepada Admin RT/RW di wilayah Anda.</p>}
      </div> : <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {filteredBusinesses.map((item) => <article key={item.id} className="overflow-hidden rounded-2xl border bg-white shadow-sm">
          {item.image && <img src={item.image} alt={`Foto ${item.name}`} className="h-44 w-full object-cover" />}
          <div className="p-5">
            <p className="text-xs font-semibold uppercase text-amber-700">Kuliner</p>
            <h3 className="mt-1 text-xl font-bold">{item.name}</h3>
            <p className="mt-2 text-sm text-slate-600">{item.description}</p>
            <p className="mt-3 inline-flex items-center gap-1 text-sm text-slate-500"><MapPin size={15} />{item.location}</p>
            <p className="mt-2 text-sm"><b>Pemilik:</b> {item.owner}</p>
            <div className="mt-3 flex flex-wrap gap-2">{item.products.map((product) => <span key={product} className="rounded-full bg-amber-50 px-2.5 py-1 text-xs text-amber-800">{product}</span>)}</div>
            <a href={`mailto:${item.email}?subject=${encodeURIComponent(`Tanya tentang ${item.name}`)}`} className="mt-4 block rounded-xl bg-slate-900 px-4 py-2.5 text-center text-sm font-semibold text-white">Hubungi pemilik</a>
          </div>
        </article>)}
      </div>}
    </div>
  </main>;
}
