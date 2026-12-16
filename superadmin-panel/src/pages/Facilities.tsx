import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, Building2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ApiError, createFacility, deleteFacility, getFacilitiesAdmin, updateFacility, uploadAdminImage } from '../utils/api';
import type { Facility } from '../utils/api';

const categorySuggestions = ['Badminton', 'Futsal', 'Basket', 'Voli', 'Tenis Meja', 'Aula', 'Ruang Pertemuan', 'Studio', 'Perpustakaan', 'Kolam Renang'];

const emptyForm = { name: '', category: '', description: '', capacity: '', rate: '', location: '', image: '', features: '', available: true };

export default function Facilities() {
  const navigate = useNavigate();
  const token = localStorage.getItem('token') || '';
  const [items, setItems] = useState<Facility[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    if (!token) { navigate('/', { replace: true }); return; }
    setLoading(true);
    try { setItems((await getFacilitiesAdmin(token)).items); setError(''); }
    catch (reason) {
      if (reason instanceof ApiError && [401, 403].includes(reason.status)) { localStorage.removeItem('token'); navigate('/', { replace: true }); return; }
      setError(reason instanceof Error ? reason.message : 'Fasilitas gagal dimuat.');
    } finally { setLoading(false); }
  }, [token, navigate]);

  useEffect(() => { void load(); }, [load]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    try {
      const { features, ...rest } = form;
      const image = imageFile ? (await uploadAdminImage(token, imageFile)).url : form.image;
      const data = { ...rest, image, features: features.split(',').map((value) => value.trim()).filter(Boolean) };
      if (editingId) {
        await updateFacility(token, editingId, data);
        setMessage('Informasi fasilitas berhasil diperbarui.');
      } else {
        await createFacility(token, data);
        setMessage('Fasilitas berhasil ditambahkan.');
      }
      setForm(emptyForm); setImageFile(null); setEditingId(null); await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Fasilitas gagal disimpan.'); }
    finally { setSaving(false); }
  };

  const toggleAvailability = async (item: Facility) => {
    try { await updateFacility(token, item.id, { available: !item.available }); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Status fasilitas gagal diubah.'); }
  };

  const edit = (item: Facility) => {
    setEditingId(item.id);
    setForm({ ...item, features: item.features.join(', ') });
    setImageFile(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const remove = async (item: Facility) => {
    if (!window.confirm(`Hapus fasilitas “${item.name}” dari daftar? Riwayat booking yang sudah tercatat tetap tersimpan.`)) return;
    try { await deleteFacility(token, item.id); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Fasilitas gagal dihapus.'); }
  };

  const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500';
  return <main className="min-h-screen bg-slate-50 px-4 py-8 md:px-8"><div className="mx-auto max-w-6xl">
    <button onClick={() => navigate('/dashboard')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-600"><ArrowLeft size={16} /> Kembali ke dashboard</button>
    <div className="mb-7 flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-700"><Building2 /></div><div><h1 className="text-2xl font-bold">Kelola fasilitas</h1><p className="text-sm text-slate-500">Data fasilitas ini tampil di halaman booking warga.</p></div></div>
    {(error || message) && <p role="status" className={`mb-5 rounded-xl p-3 text-sm ${error ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>{error || message}</p>}
    <form onSubmit={submit} className="mb-8 rounded-2xl border bg-white p-5 shadow-sm"><h2 className="mb-4 text-lg font-bold">{editingId ? 'Edit fasilitas' : 'Tambah fasilitas'}</h2><div className="grid gap-3 md:grid-cols-2">
      <input required minLength={3} maxLength={120} className={inputClass} placeholder="Nama fasilitas" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <label className="text-sm font-medium text-slate-600">Jenis fasilitas (untuk rekomendasi pengganti)<input list="kategori-fasilitas" maxLength={60} className={`${inputClass} mt-2`} placeholder="Contoh: Badminton" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /><datalist id="kategori-fasilitas">{categorySuggestions.map((value) => <option key={value} value={value} />)}</datalist><span className="mt-1 block text-xs text-slate-400">Fasilitas dengan jenis yang sama saling dijadikan pengganti. Tulis persis sama, misalnya semua lapangan badminton diisi “Badminton”.</span></label>
      <input required className={inputClass} placeholder="Lokasi" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
      <input required className={inputClass} placeholder="Kapasitas (contoh: 50 orang)" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
      <input required className={inputClass} placeholder="Biaya (contoh: Gratis untuk warga)" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} />
      <input className={inputClass} placeholder="URL gambar (opsional)" value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} />
      <label className="text-sm font-medium text-slate-600">Atau unggah gambar (JPG, PNG, WEBP, GIF · maks. 4 MB)<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="mt-2 block w-full text-sm" onChange={(e) => setImageFile(e.target.files?.[0] || null)} /></label>
      <input className={inputClass} placeholder="Fitur, pisahkan dengan koma" value={form.features} onChange={(e) => setForm({ ...form, features: e.target.value })} />
      <textarea required maxLength={2000} className={`${inputClass} md:col-span-2`} placeholder="Deskripsi fasilitas" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
    </div><div className="mt-4 flex flex-wrap gap-2"><button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Plus size={16} /> {saving ? 'Menyimpan…' : editingId ? 'Simpan perubahan' : 'Tambah fasilitas'}</button>{editingId && <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); setImageFile(null); }} className="rounded-xl border px-4 py-2.5 text-sm font-semibold text-slate-600">Batal edit</button>}</div></form>
    <section className="grid gap-4 md:grid-cols-2">{loading ? <p className="text-sm text-slate-500">Memuat daftar fasilitas…</p> : items.map((item) => <article key={item.id} className="rounded-2xl border bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div><h2 className="font-bold">{item.name}</h2><p className="mt-1 text-sm text-slate-500">{item.location} · {item.capacity}</p>{item.category && <p className="mt-1 text-xs font-semibold text-emerald-700">Jenis: {item.category}</p>}</div><div className="flex gap-1"><button aria-label={`Edit ${item.name}`} onClick={() => edit(item)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"><Pencil size={17} /></button><button aria-label={`Hapus ${item.name}`} onClick={() => void remove(item)} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><Trash2 size={17} /></button></div></div><p className="mt-3 text-sm text-slate-600">{item.description}</p><div className="mt-4 flex items-center justify-between"><span className="text-sm font-semibold">{item.rate}</span><button onClick={() => void toggleAvailability(item)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${item.available ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{item.available ? 'Tersedia · ubah status' : 'Perbaikan · aktifkan'}</button></div></article>)}</section>
  </div></main>;
}
