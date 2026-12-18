import { useCallback, useEffect, useState } from 'react';
import { Building2, CalendarDays, Check, LogOut, MapPin, Plus, RefreshCw, Trash2, Users, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, deleteRegionalUmkm, getRegionalBookings, getRegionalMemberships, getRegionalOverview, getRegionalResidents, getRegionalUmkm, loginRegionalAdmin, saveRegionalUmkm, updateRegionalBooking, uploadImage } from '../utils/api';

type Tab = 'bookings' | 'residents' | 'memberships' | 'umkm';
type MenuCategory = 'Makanan' | 'Minuman' | 'Camilan' | '';
type UmkmMenuForm = { id?: number; name: string; category: MenuCategory; description: string; price: string };
type UmkmForm = { userId: string; name: string; description: string; location: string; orderContact: string; openingHours: string; menus: UmkmMenuForm[]; image: string };
const blankMenu = (): UmkmMenuForm => ({ name: '', category: '', description: '', price: '' });
const blankUmkmForm = (): UmkmForm => ({ userId: '', name: '', description: '', location: '', orderContact: '', openingHours: '', menus: [blankMenu()], image: '' });

export default function RegionalAdmin() {
  const [token, setToken] = useState(localStorage.getItem('regionalToken') || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<Tab>('bookings');
  const [overview, setOverview] = useState<Awaited<ReturnType<typeof getRegionalOverview>> | null>(null);
  const [rows, setRows] = useState<Record<Tab, unknown[]>>({ bookings: [], residents: [], memberships: [], umkm: [] });
  const [showUmkmForm, setShowUmkmForm] = useState(false);
  const [umkmForm, setUmkmForm] = useState<UmkmForm>(blankUmkmForm());
  const [umkmImageFile, setUmkmImageFile] = useState<File | null>(null);
  const [refresh, setRefresh] = useState(0);
  const navigate = useNavigate();

  const load = useCallback(async (activeToken: string) => {
    setLoading(true); setError('');
    try {
      const [summary, bookings, residents, memberships, umkm] = await Promise.all([
        getRegionalOverview(activeToken), getRegionalBookings(activeToken), getRegionalResidents(activeToken), getRegionalMemberships(activeToken), getRegionalUmkm(activeToken),
      ]);
      setOverview(summary);
      setRows({ bookings: bookings.items, residents: residents.items, memberships: memberships.items, umkm: umkm.items });
    } catch (reason) {
      if (reason instanceof ApiError && [401, 403].includes(reason.status)) { localStorage.removeItem('regionalToken'); setToken(''); }
      setError(reason instanceof Error ? reason.message : 'Data wilayah gagal dimuat.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { if (token) void load(token); }, [token, refresh, load]);

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setLoading(true); setError('');
    try {
      const result = await loginRegionalAdmin(email.trim(), password);
      localStorage.setItem('regionalToken', result.token); setToken(result.token); setPassword(''); navigate('/admin');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Login gagal.'); }
    finally { setLoading(false); }
  };

  const decide = async (id: number, status: 'DIKONFIRMASI' | 'DITOLAK') => {
    if (!token || !window.confirm(status === 'DIKONFIRMASI' ? 'Konfirmasi booking ini?' : 'Tolak booking ini?')) return;
    try { await updateRegionalBooking(token, id, status); setRefresh((value) => value + 1); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Status booking gagal diubah.'); }
  };

  const removeUmkm = async (item: Awaited<ReturnType<typeof getRegionalUmkm>>['items'][number]) => {
    if (!token || !window.confirm(`Hapus toko katalog "${item.name}" beserta seluruh menunya? Tindakan ini tidak dapat dibatalkan.`)) return;
    setLoading(true); setError('');
    try { await deleteRegionalUmkm(token, item.userId); setRefresh((value) => value + 1); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Toko katalog gagal dihapus.'); }
    finally { setLoading(false); }
  };

  const openUmkmForm = (item?: Awaited<ReturnType<typeof getRegionalUmkm>>['items'][number]) => {
    setUmkmForm(item ? {
      userId: String(item.userId), name: item.name, description: item.description, location: item.location, orderContact: item.orderContact, openingHours: item.openingHours, image: item.image,
      menus: item.menus.length ? item.menus.map((menu) => ({
        ...(menu.id ? { id: menu.id } : {}), name: menu.name,
        category: ['Makanan', 'Minuman', 'Camilan'].includes(menu.category) ? menu.category as MenuCategory : '',
        description: menu.description, price: menu.price === null ? '' : String(menu.price),
      })) : [blankMenu()],
    } : blankUmkmForm());
    setUmkmImageFile(null);
    setShowUmkmForm(true);
  };

  function updateUmkmMenu<K extends 'name' | 'category' | 'description' | 'price'>(index: number, field: K, value: UmkmMenuForm[K]) {
    setUmkmForm((current) => ({ ...current, menus: current.menus.map((menu, menuIndex) => menuIndex === index ? { ...menu, [field]: value } : menu) }));
  }

  const submitUmkm = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || !umkmForm.userId) return;
    setLoading(true); setError('');
    try {
      const image = umkmImageFile ? await uploadImage(token, umkmImageFile) : umkmForm.image;
      await saveRegionalUmkm(token, Number(umkmForm.userId), {
        name: umkmForm.name, description: umkmForm.description, location: umkmForm.location, orderContact: umkmForm.orderContact, openingHours: umkmForm.openingHours, image,
        menus: umkmForm.menus.map((menu) => ({
          ...(menu.id ? { id: menu.id } : {}), name: menu.name.trim(), category: menu.category,
          description: menu.description.trim(), price: Number(menu.price),
        })),
      });
      setShowUmkmForm(false); setUmkmForm(blankUmkmForm()); setUmkmImageFile(null); setRefresh((value) => value + 1);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Profil UMKM gagal disimpan.'); }
    finally { setLoading(false); }
  };

  const logout = () => { localStorage.removeItem('regionalToken'); setToken(''); setOverview(null); };

  if (!token) return (
    <div className="min-h-screen bg-slate-50 px-4 pt-12 pb-16">
      <form onSubmit={handleLogin} className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl">
        <div className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-700"><Building2 /></div>
        <h1 className="text-2xl font-bold text-slate-900">Login Admin RT/RW</h1>
        <p className="mt-2 text-sm text-slate-500">Masuk untuk melihat warga, booking, dan anggota komunitas di wilayah yang terdaftar.</p>
        <label className="mt-6 block text-sm font-semibold text-slate-700">Email<input required type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal" /></label>
        <label className="mt-4 block text-sm font-semibold text-slate-700">Password<input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal" /></label>
        {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        <button disabled={loading} className="mt-6 w-full rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white disabled:opacity-60">{loading ? 'Memeriksa…' : 'Masuk'}</button>
        <p className="mt-5 text-center text-sm text-slate-500"><Link to="/reset-password?type=ADMIN_RT_RW" className="font-semibold text-emerald-700 hover:underline">Lupa password?</Link></p>
        <p className="mt-3 text-center text-sm text-slate-500">Salah memilih jenis akun? <Link to="/login" className="font-semibold text-emerald-700 hover:underline">Pilih jenis login</Link></p>
      </form>
    </div>
  );

  const tabs: { id: Tab; label: string }[] = [{ id: 'bookings', label: 'Booking' }, { id: 'residents', label: 'Warga' }, { id: 'memberships', label: 'Anggota komunitas' }, { id: 'umkm', label: 'UMKM Kuliner' }];
  return (
    <main className="min-h-screen bg-slate-50 px-4 pt-10 pb-12 md:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div><p className="text-sm font-semibold text-emerald-700">Admin {overview?.admin.role} · {overview?.admin.region}</p><h1 className="mt-1 text-3xl font-bold text-slate-950">Halo, {overview?.admin.name}</h1><p className="mt-2 text-sm text-slate-500">Booking dapat diputuskan lintas RT dalam RW yang sama. Data warga dan UMKM tetap mengikuti wilayah akun Anda.</p></div>
          <div className="flex gap-2"><button onClick={() => setRefresh((value) => value + 1)} className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-semibold"><RefreshCw size={16} /> Muat ulang</button><button onClick={logout} className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-semibold"><LogOut size={16} /> Keluar</button></div>
        </header>
        {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        <section className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ['Warga wilayah', overview?.residents, Users], ['Semua booking', overview?.bookings, CalendarDays], ['Menunggu keputusan', overview?.pendingBookings, CalendarDays], ['Anggota komunitas', overview?.memberships, Users],
          ].map(([label, value, Icon]) => { const CardIcon = Icon as typeof Users; return <article key={String(label)} className="rounded-2xl border bg-white p-5"><CardIcon className="text-emerald-700" size={20} /><p className="mt-4 text-3xl font-bold">{loading && value === undefined ? '…' : String(value ?? 0)}</p><p className="mt-1 text-sm text-slate-500">{String(label)}</p></article>; })}
        </section>
        <section className="mt-7 overflow-hidden rounded-2xl border bg-white">
          <div className="flex gap-1 overflow-x-auto border-b px-4">{tabs.map((item) => <button key={item.id} onClick={() => setTab(item.id)} className={`shrink-0 border-b-2 px-4 py-4 text-sm font-semibold ${tab === item.id ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-slate-500'}`}>{item.label}</button>)}</div>
          {tab === 'umkm' ? <div className="p-4 md:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">UMKM Kuliner Wilayah</h2><p className="mt-1 text-sm text-slate-500">Daftarkan atau perbarui usaha kuliner warga di wilayah yang Anda kelola.</p></div><button onClick={() => openUmkmForm()} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white"><Plus size={16} />Daftarkan UMKM</button></div>
            {showUmkmForm && <form onSubmit={submitUmkm} className="mb-6 grid gap-3 rounded-2xl border bg-slate-50 p-4 md:grid-cols-2">
              <label className="text-sm font-semibold text-slate-700 md:col-span-2">Pemilik usaha (warga wilayah Anda)<select required className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal" value={umkmForm.userId} onChange={(event) => setUmkmForm({ ...umkmForm, userId: event.target.value })}><option value="">Pilih warga</option>{(rows.residents as Awaited<ReturnType<typeof getRegionalResidents>>['items']).map((resident) => <option key={resident.id} value={resident.id}>{resident.namaLengkap} · {resident.wilayahRt}</option>)}</select></label>
              <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800 md:col-span-2">Pilih kategori dan masukkan harga untuk setiap menu agar menu dapat dicari serta direkomendasikan oleh chatbot.</div>
              <input required minLength={2} maxLength={120} className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="Nama usaha / nama toko" value={umkmForm.name} onChange={(event) => setUmkmForm({ ...umkmForm, name: event.target.value })} />
              <input required minLength={3} className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="Alamat usaha (contoh: Jl. Melati No. 10, RT 01/RW 04)" value={umkmForm.location} onChange={(event) => setUmkmForm({ ...umkmForm, location: event.target.value })} />
              <input required minLength={6} maxLength={60} type="tel" className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="Kontak pemesanan (contoh: 081234567890)" value={umkmForm.orderContact} onChange={(event) => setUmkmForm({ ...umkmForm, orderContact: event.target.value })} />
              <input required minLength={3} maxLength={160} className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="Jam operasional (contoh: Setiap hari, 09.00–21.00 WIB)" value={umkmForm.openingHours} onChange={(event) => setUmkmForm({ ...umkmForm, openingHours: event.target.value })} />
              <input className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="URL gambar (opsional)" value={umkmForm.image} onChange={(event) => setUmkmForm({ ...umkmForm, image: event.target.value })} />
              <label className="text-sm text-slate-600">Atau unggah gambar (maks. 4 MB)<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="mt-2 block w-full text-sm" onChange={(event) => setUmkmImageFile(event.target.files?.[0] || null)} /></label>
              <div className="space-y-3 md:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-slate-800">Menu dan harga</h3><button type="button" onClick={() => setUmkmForm((current) => ({ ...current, menus: [...current.menus, blankMenu()] }))} className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm font-semibold text-emerald-700"><Plus size={15} />Tambah menu</button></div>
                {umkmForm.menus.map((menu, index) => <div key={menu.id ?? `new-${index}`} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3 md:grid-cols-2">
                  <div className="flex items-center justify-between md:col-span-2"><p className="text-sm font-semibold text-slate-700">Menu {index + 1}</p>{umkmForm.menus.length > 1 && <button type="button" aria-label={`Hapus menu ${index + 1}`} onClick={() => setUmkmForm((current) => ({ ...current, menus: current.menus.filter((_, menuIndex) => menuIndex !== index) }))} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><Trash2 size={16} /></button>}</div>
                  <input required minLength={2} maxLength={180} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm" placeholder="Nama menu" value={menu.name} onChange={(event) => updateUmkmMenu(index, 'name', event.target.value)} />
                  <select required className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm" value={menu.category} onChange={(event) => updateUmkmMenu(index, 'category', event.target.value as MenuCategory)}><option value="">Pilih kategori</option><option value="Makanan">Makanan</option><option value="Minuman">Minuman</option><option value="Camilan">Camilan</option></select>
                  <input required type="number" min="1" step="1" className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm" placeholder="Harga (Rp)" value={menu.price} onChange={(event) => updateUmkmMenu(index, 'price', event.target.value)} />
                  <textarea maxLength={3000} rows={2} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm md:col-span-2" placeholder="Deskripsi menu (opsional)" value={menu.description} onChange={(event) => updateUmkmMenu(index, 'description', event.target.value)} />
                </div>)}
              </div>
              <label className="text-sm font-semibold text-slate-700 md:col-span-2">Deskripsi umum usaha kuliner<textarea required minLength={10} maxLength={3000} rows={4} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-normal" placeholder="Contoh: Menjual aneka makanan rumahan seperti nasi ayam dan mi goreng, serta minuman segar." value={umkmForm.description} onChange={(event) => setUmkmForm({ ...umkmForm, description: event.target.value })} /></label>
              <div className="flex justify-end gap-2 md:col-span-2"><button type="button" onClick={() => setShowUmkmForm(false)} className="rounded-xl border bg-white px-4 py-2.5 text-sm">Batal</button><button disabled={loading} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{loading ? 'Menyimpan…' : 'Simpan UMKM'}</button></div>
            </form>}
            {rows.umkm.length === 0 ? <p className="rounded-xl border border-dashed p-8 text-center text-sm text-slate-500">Belum ada UMKM kuliner yang terdaftar di wilayah ini.</p> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{(rows.umkm as Awaited<ReturnType<typeof getRegionalUmkm>>['items']).map((item) => <article key={item.id} className="overflow-hidden rounded-2xl border bg-white">{item.image && <img src={item.image} alt={`Foto ${item.name}`} className="h-36 w-full object-cover" />}<div className="p-4"><p className="text-xs font-semibold uppercase text-amber-700">Kuliner · {item.wilayahRt}</p><h3 className="mt-1 text-lg font-bold">{item.name}</h3><p className="mt-1 text-sm text-slate-600">Pemilik: {item.owner}</p><p className="mt-2 inline-flex items-center gap-1 text-sm text-slate-500"><MapPin size={14} />{item.location}</p><p className="mt-2 line-clamp-2 text-sm text-slate-600">{item.menus.map((menu) => `${menu.name}${menu.price === null ? '' : ` · Rp${menu.price.toLocaleString('id-ID')}`}`).join(', ') || item.products.join(', ')}</p><div className="mt-4 grid grid-cols-2 gap-2"><button onClick={() => openUmkmForm(item)} className="rounded-xl border px-3 py-2 text-sm font-semibold text-emerald-700">Edit data UMKM</button><button onClick={() => void removeUmkm(item)} className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50"><Trash2 size={15} />Hapus toko</button></div></div></article>)}</div>}
          </div> : <div className="overflow-x-auto">
            {tab === 'bookings' && <table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-4">Warga</th><th className="p-4">Fasilitas</th><th className="p-4">Tanggal & waktu</th><th className="p-4">Status / aksi</th></tr></thead><tbody className="divide-y">{(rows.bookings as Awaited<ReturnType<typeof getRegionalBookings>>['items']).map((item) => <tr key={item.id}><td className="p-4"><b>{item.name}</b><div className="text-xs text-emerald-700">{item.wilayahRt}</div><div className="text-xs text-slate-500">{item.email}</div></td><td className="p-4">{item.facilityName}</td><td className="p-4">{new Date(item.bookingDate).toLocaleDateString('id-ID')} · {item.timeSlot}</td><td className="p-4"><span className="mr-2">{item.status}</span>{item.status === 'MENUNGGU' && <span className="inline-flex gap-1"><button aria-label="Konfirmasi" onClick={() => void decide(item.id, 'DIKONFIRMASI')} className="rounded bg-emerald-600 p-1.5 text-white"><Check size={15} /></button><button aria-label="Tolak" onClick={() => void decide(item.id, 'DITOLAK')} className="rounded bg-rose-100 p-1.5 text-rose-700"><X size={15} /></button></span>}</td></tr>)}</tbody></table>}
            {tab === 'residents' && <table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-4">Nama</th><th className="p-4">Email</th><th className="p-4">Telepon</th><th className="p-4">Alamat</th></tr></thead><tbody className="divide-y">{(rows.residents as Awaited<ReturnType<typeof getRegionalResidents>>['items']).map((item) => <tr key={item.id}><td className="p-4 font-semibold">{item.namaLengkap}</td><td className="p-4">{item.email}</td><td className="p-4">{item.nomorHp}</td><td className="p-4">{item.alamat}</td></tr>)}</tbody></table>}
            {tab === 'memberships' && <table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-4">Nama</th><th className="p-4">Email</th><th className="p-4">Komunitas</th><th className="p-4">Bergabung</th></tr></thead><tbody className="divide-y">{(rows.memberships as Awaited<ReturnType<typeof getRegionalMemberships>>['items']).map((item) => <tr key={item.id}><td className="p-4 font-semibold">{item.name}</td><td className="p-4">{item.email}</td><td className="p-4">{item.communityName}</td><td className="p-4">{new Date(item.joinedAt).toLocaleDateString('id-ID')}</td></tr>)}</tbody></table>}
            {!loading && rows[tab].length === 0 && <p className="p-10 text-center text-sm text-slate-500">Belum ada data untuk wilayah ini.</p>}
          </div>}
        </section>
      </div>
    </main>
  );
}
