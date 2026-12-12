import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp, Clock3, MapPin, Phone, Search, Store, Utensils } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { getCulinaryShop, getCulinaryShops } from '../utils/api';
import type { CulinaryShopCatalog } from '../utils/api';

const currency = (amount: number) => `Rp${amount.toLocaleString('id-ID')}`;

const getDummyShopDetails = (shopId: number) => ({
  contact: `08xx-xxxx-${String(shopId).padStart(4, '0')}`,
  address: `Jl. Contoh No. ${shopId}, Kelurahan Simulasi, Kota Bandar Lampung`,
  openingHours: 'Setiap hari, 09.00–21.00 WIB',
});

export default function UmkmCatalog() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const requestedMenuId = Number(searchParams.get('menu'));
  const [shops, setShops] = useState<CulinaryShopCatalog[]>([]);
  const [shop, setShop] = useState<CulinaryShopCatalog | null>(null);
  const [search, setSearch] = useState('');
  const [showOtherMenus, setShowOtherMenus] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true); setError(''); setShop(null); setShowOtherMenus(false);
    const load = id ? getCulinaryShop(Number(id)).then((result) => { if (active) setShop(result.item); })
      : getCulinaryShops().then((result) => { if (active) setShops(result.items); });
    load.catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Katalog UMKM gagal dimuat.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    setShowOtherMenus(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [id, requestedMenuId]);

  const selectedMenu = shop?.menus.find((menu) => menu.id === requestedMenuId);
  const otherMenus = selectedMenu ? shop?.menus.filter((menu) => menu.id !== selectedMenu.id) ?? [] : [];
  const shopDetails = shop ? (() => {
    const simulated = getDummyShopDetails(shop.id);
    const isSimulated = shop.source !== 'RT_RW' || !shop.orderContact?.trim() || !shop.location?.trim() || !shop.openingHours?.trim();
    return {
      contact: shop.orderContact?.trim() || simulated.contact,
      address: shop.location?.trim() || simulated.address,
      openingHours: shop.openingHours?.trim() || simulated.openingHours,
      isSimulated,
    };
  })() : null;

  const filteredShops = useMemo(() => shops.filter((item) =>
    item.name.toLocaleLowerCase('id-ID').includes(search.toLocaleLowerCase('id-ID'))), [shops, search]);

  if (id) return <main className="min-h-screen bg-gradient-to-b from-white to-amber-50 px-4 py-8 md:px-8">
    <div className="mx-auto max-w-5xl">
      <Link to="/umkm" className="inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"><ArrowLeft size={17} />Kembali ke katalog UMKM</Link>
      {loading && <p className="mt-6 rounded-2xl border bg-white p-8 text-center text-slate-500">Memuat katalog toko…</p>}
      {error && <p role="alert" className="mt-6 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
      {!loading && !error && shop && <>
        <header className="mt-5 rounded-3xl bg-gradient-to-r from-emerald-700 to-teal-600 p-7 text-white shadow-lg md:p-9">
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-100">Katalog UMKM Kuliner</p>
          <h1 className="mt-2 text-3xl font-extrabold md:text-4xl">{shop.name}</h1>
          <p className="mt-3 text-sm text-emerald-50">{shop.source === 'RT_RW' ? 'Usaha didaftarkan melalui Admin RT/RW.' : shop.verified ? 'Toko terverifikasi' : 'Data katalog dari dataset, belum diverifikasi oleh pengelola UMKM.'}</p>
          {shop.description && <p className="mt-3 max-w-3xl text-sm leading-6 text-emerald-50">{shop.description}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm"><Utensils size={16} />{shop.menus.length} menu dalam katalog</div>
            {selectedMenu && otherMenus.length > 0 && <button type="button" onClick={() => setShowOtherMenus((visible) => !visible)} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-emerald-800 shadow-sm transition hover:bg-emerald-50">
              {showOtherMenus ? 'Sembunyikan menu lainnya' : 'Lihat pilihan menu lainnya'}{showOtherMenus ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>}
          </div>
        </header>
        <section aria-label="Informasi toko" className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900">Informasi toko</h2>
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">{shopDetails?.isSimulated ? 'Data simulasi' : 'Informasi dari Admin RT/RW'}</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex items-start gap-3 rounded-xl border border-emerald-100 bg-white p-4">
              <Phone className="mt-0.5 shrink-0 text-emerald-700" size={18} />
              <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Kontak pemesanan</p><p className="mt-1 font-semibold text-slate-900">{shopDetails?.contact}</p></div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-emerald-100 bg-white p-4">
              <MapPin className="mt-0.5 shrink-0 text-emerald-700" size={18} />
              <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Alamat toko</p><p className="mt-1 text-sm font-semibold leading-5 text-slate-900">{shopDetails?.address}</p></div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-emerald-100 bg-white p-4">
              <Clock3 className="mt-0.5 shrink-0 text-emerald-700" size={18} />
              <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Jam operasional</p><p className="mt-1 text-sm font-semibold leading-5 text-slate-900">{shopDetails?.openingHours}</p></div>
            </div>
          </div>
          <p className="mt-3 text-xs leading-5 text-emerald-900">{shopDetails?.isSimulated ? 'Informasi kontak, alamat, atau jam operasional yang tidak diisi merupakan data simulasi untuk prototipe.' : 'Informasi toko ini dimasukkan oleh Admin RT/RW. Hubungi pemilik usaha untuk memastikan ketersediaan menu dan jam operasional.'}</p>
        </section>
        {selectedMenu ? <>
          <section className="mt-7" aria-labelledby="recommended-menu-heading">
            <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">Menu yang kamu pilih dari rekomendasi</p>
            <article className="mt-3 rounded-2xl border-2 border-emerald-500 bg-white p-6 shadow-md ring-4 ring-emerald-100/70">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">Rekomendasi pilihanmu</span><h2 id="recommended-menu-heading" className="mt-3 text-2xl font-extrabold text-slate-900">{selectedMenu.name}</h2><p className="mt-1 text-sm font-medium text-slate-500">{selectedMenu.category}</p></div><span className="rounded-full bg-emerald-50 px-4 py-2 text-lg font-extrabold text-emerald-800">{currency(selectedMenu.price)}</span></div>
              {selectedMenu.description && <p className="mt-4 text-sm leading-6 text-slate-600">{selectedMenu.description}</p>}
            </article>
          </section>
          {showOtherMenus && <section className="mt-8" aria-labelledby="other-menus-heading">
            <h2 id="other-menus-heading" className="mb-4 text-xl font-bold">Pilihan menu lainnya di {shop.name}</h2>
            <div className="grid gap-4 md:grid-cols-2">{otherMenus.map((menu) => <article key={menu.id} className="rounded-2xl border bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3"><div><span className="text-xs font-semibold uppercase text-amber-700">{menu.category}</span><h3 className="mt-1 text-lg font-bold text-slate-900">{menu.name}</h3></div><span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-extrabold text-emerald-800">{currency(menu.price)}</span></div>
            {menu.description && <p className="mt-3 text-sm leading-6 text-slate-600">{menu.description}</p>}
            </article>)}</div>
          </section>}
        </> : <section className="mt-7">
          <h2 className="mb-4 text-xl font-bold">Menu yang tersedia</h2>
          {shop.menus.length === 0 ? <p className="rounded-2xl border border-dashed bg-white p-8 text-center text-sm text-slate-500">Belum ada menu untuk toko ini.</p> : <div className="grid gap-4 md:grid-cols-2">{shop.menus.map((menu) => <article key={menu.id} className="rounded-2xl border bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3"><div><span className="text-xs font-semibold uppercase text-amber-700">{menu.category}</span><h3 className="mt-1 text-lg font-bold text-slate-900">{menu.name}</h3></div><span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-extrabold text-emerald-800">{currency(menu.price)}</span></div>
            {menu.description && <p className="mt-3 text-sm leading-6 text-slate-600">{menu.description}</p>}
          </article>)}</div>}
        </section>}
      </>}
    </div>
  </main>;

  return <main className="min-h-screen bg-gradient-to-b from-white to-amber-50 px-4 pb-16 pt-24 md:px-8">
    <div className="mx-auto max-w-7xl">
      <header className="mb-7 rounded-3xl bg-gradient-to-r from-emerald-700 to-teal-600 p-7 text-white shadow-lg md:p-9">
        <h1 className="mt-2 text-3xl font-extrabold md:text-4xl">Katalog UMKM Kuliner</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-emerald-50">Pemilik usaha kuliner yang ingin mendaftarkan usahanya ke katalog dapat menghubungi pengurus RT/RW setempat.</p>
      </header>
      <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-slate-600">{shops.length} toko dalam database</p>
        <label className="relative block sm:w-96"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama toko" className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-emerald-600" /></label>
      </div>
      {loading && <p className="rounded-2xl border bg-white p-8 text-center text-slate-500">Memuat daftar toko…</p>}
      {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
      {!loading && !error && filteredShops.length === 0 && <div className="rounded-2xl border border-dashed bg-white p-10 text-center"><Store className="mx-auto text-emerald-600" size={30} /><p className="mt-3 font-semibold text-slate-800">{search ? 'Toko tidak ditemukan' : 'Belum ada toko di katalog'}</p><p className="mt-1 text-sm text-slate-500">{search ? 'Coba nama toko yang lain.' : 'Belum ada data toko kuliner di katalog.'}</p></div>}
      {!loading && !error && filteredShops.length > 0 && <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{filteredShops.map((item) => <Link key={item.id} to={`/umkm/${item.id}`} className="group rounded-2xl border bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md">
        <div className="flex items-start gap-3">{item.image ? <img src={item.image} alt={`Foto ${item.name}`} className="h-11 w-11 shrink-0 rounded-xl object-cover" /> : <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><Store size={21} /></span>}<div className="min-w-0 flex-1"><h2 className="line-clamp-2 font-bold text-slate-900 group-hover:text-emerald-800">{item.name}</h2><p className="mt-1 text-xs text-slate-500">{item.source === 'RT_RW' ? 'Didaftarkan Admin RT/RW' : item.verified ? 'Terverifikasi' : 'Data dataset · belum diverifikasi'}</p>{item.location && <p className="mt-1 truncate text-xs text-slate-500">{item.location}</p>}</div></div>
        <div className="mt-4 flex flex-wrap gap-2">{item.menus.slice(0, 4).map((menu) => <span key={menu.id} className="rounded-full bg-amber-50 px-2.5 py-1 text-xs text-amber-900">{menu.name}</span>)}{item.menuCount > item.menus.length && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">+{item.menuCount - item.menus.length} menu</span>}</div>
        <p className="mt-4 text-sm font-semibold text-emerald-700">Lihat {item.menuCount} menu →</p>
      </Link>)}</div>}
    </div>
  </main>;
}
