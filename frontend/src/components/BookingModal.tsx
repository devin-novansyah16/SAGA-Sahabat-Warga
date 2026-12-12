import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { CalendarDays, Clock3, Sparkles, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ApiError, createWargaBooking, getBookingRecommendations } from '../utils/api';
import type { BookingRecommendation } from '../utils/api';

type Props = {
  open: boolean;
  onClose: () => void;
  facility: string;
};

const timeSlots = ['09:00-12:00', '13:00-16:00', '17:00-20:00'];

const kindLabel: Record<BookingRecommendation['kind'], string> = {
  FASILITAS_LAIN: 'Fasilitas sejenis lain',
  JAM_LAIN: 'Jam lain',
  HARI_LAIN: 'Hari lain',
  KOMBINASI: 'Opsi alternatif',
};

function formatDay(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
}

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function BookingForm({ facility, onClose }: Pick<Props, 'facility' | 'onClose'>) {
  const navigate = useNavigate();
  const tomorrow = useMemo(() => {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    return localDateString(date);
  }, []);
  const [date, setDate] = useState(tomorrow);
  const [timeSlot, setTimeSlot] = useState(timeSlots[0]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);
  const [selectedFacility, setSelectedFacility] = useState(facility);
  const [suggestions, setSuggestions] = useState<BookingRecommendation[] | null>(null);

  const loadSuggestions = async (token: string) => {
    try {
      const result = await getBookingRecommendations(token, { facilityName: selectedFacility, date, timeSlot });
      setSuggestions(result.requestedAvailable ? null : result.items);
    } catch {
      setSuggestions(null);
    }
  };

  const applySuggestion = (item: BookingRecommendation) => {
    setSelectedFacility(item.facilityName);
    setDate(item.date);
    setTimeSlot(item.timeSlot);
    setSuggestions(null);
    setSuccess(false);
    setMessage('Pilihan sudah diperbarui. Periksa kembali, lalu klik “Ajukan booking”.');
  };

  const handleBooking = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const token = localStorage.getItem('token');
    if (!token || token === 'dummy_token_12345') {
      onClose();
      navigate('/login');
      return;
    }

    setBusy(true);
    setMessage('');
    setSuccess(false);
    setSuggestions(null);
    try {
      const result = await createWargaBooking(token, { facilityName: selectedFacility, date, timeSlot });
      setMessage(result.message);
      setSuccess(true);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('isLogin');
        onClose();
        navigate('/login');
        return;
      }
      setMessage(error instanceof Error ? error.message : 'Booking gagal disimpan. Coba lagi.');
      if (error instanceof ApiError && error.status === 409) await loadSuggestions(token);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleBooking} className="space-y-5">
      {selectedFacility !== facility && <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">Fasilitas dipilih: <strong>{selectedFacility}</strong></p>}
      <label className="block space-y-2">
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-700"><CalendarDays size={17} className="text-green-600" /> Tanggal booking</span>
        <input type="date" required min={localDateString(new Date())} value={date} onChange={(event) => setDate(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-green-500 focus:bg-white focus:ring-4 focus:ring-green-50" />
      </label>

      <label className="block space-y-2">
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-700"><Clock3 size={17} className="text-green-600" /> Pilih slot waktu</span>
        <select value={timeSlot} onChange={(event) => setTimeSlot(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-green-500 focus:bg-white focus:ring-4 focus:ring-green-50">
          {timeSlots.map((slot) => <option key={slot} value={slot}>{slot.replace('-', ' – ')}</option>)}
        </select>
      </label>

      {suggestions && (
        <section aria-label="Rekomendasi pengganti" className="space-y-2 rounded-2xl border border-green-200 bg-green-50/60 p-4">
          <h4 className="flex items-center gap-2 text-sm font-bold text-green-900"><Sparkles size={16} /> Rekomendasi pengganti yang masih kosong</h4>
          {suggestions.length === 0 ? (
            <p className="text-sm text-slate-600">Belum ada pengganti yang kosong dalam 7 hari di sekitar tanggal ini. Coba pilih tanggal yang lebih jauh.</p>
          ) : (
            <ul className="space-y-2">
              {suggestions.map((item, index) => {
                const isTopRecommendation = index === 0;
                return (
                <li key={`${item.facilityName}|${item.date}|${item.timeSlot}`}>
                  <button type="button" onClick={() => applySuggestion(item)} className={`w-full rounded-xl border px-4 py-3 text-left transition hover:shadow-sm focus:outline-none focus:ring-4 focus:ring-green-100 ${isTopRecommendation ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200 hover:border-emerald-600' : 'border-green-200 bg-white hover:border-green-500'}`}>
                    {isTopRecommendation && <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white"><Sparkles size={13} /> Paling direkomendasikan</span>}
                    <span className="block text-xs font-semibold text-green-700">{kindLabel[item.kind]}</span>
                    <span className="block text-sm font-semibold text-slate-900">{item.facilityName}</span>
                    <span className="block text-sm text-slate-600">{formatDay(item.date)} · {item.timeSlot.replace('-', ' – ')}</span>
                    <span className="mt-1 block text-xs text-slate-500">{item.reason}</span>
                  </button>
                </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">Pengajuan akan tersimpan dengan status <strong>Menunggu</strong>. Admin akan memeriksa jadwal dan mengonfirmasi booking.</p>
      {message && <p role="status" className={`rounded-xl border px-4 py-3 text-sm ${success ? 'border-green-200 bg-green-50 text-green-800' : 'border-rose-200 bg-rose-50 text-rose-700'}`}>{message}</p>}

      <div className="flex gap-3">
        <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50">Batal</button>
        {success ? (
          <button type="button" onClick={onClose} className="flex-1 rounded-xl bg-green-600 px-4 py-3 text-sm font-semibold text-white hover:bg-green-700">Selesai</button>
        ) : (
          <button type="submit" disabled={busy} className="flex-1 rounded-xl bg-gradient-to-r from-green-600 to-emerald-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-green-600/15 disabled:opacity-60">{busy ? 'Menyimpan…' : 'Ajukan booking'}</button>
        )}
      </div>
    </form>
  );
}

export default function BookingModal({ open, onClose, facility }: Props) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-950/50 p-4 sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="booking-title" className="my-auto flex max-h-[calc(100vh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="relative shrink-0 px-6 pt-6 md:px-8 md:pt-8">
          <button type="button" aria-label="Tutup" onClick={onClose} className="absolute right-5 top-5 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={19} /></button>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-green-700">Permintaan fasilitas</p>
          <h3 id="booking-title" className="mb-2 pr-10 text-2xl font-bold text-slate-900">Booking {facility}</h3>
          <p className="pb-5 text-sm leading-6 text-slate-500">Pilih tanggal dan waktu yang kamu inginkan. Pengajuan akan masuk ke dashboard admin.</p>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-6 pb-6 md:px-8 md:pb-8">
          <BookingForm key={facility} facility={facility} onClose={onClose} />
        </div>
      </div>
    </div>
  );
}

export function ScheduleCalendar({ facility }: { facility: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
      <h3 className="mb-2 text-xl font-bold text-slate-900">Jadwal {facility}</h3>
      <p className="mb-5 text-sm text-slate-500">Pilih tanggal dan slot waktu untuk mengajukan booking.</p>
      <button type="button" onClick={() => setOpen(true)} className="rounded-xl bg-green-600 px-5 py-3 text-sm font-semibold text-white hover:bg-green-700">Ajukan booking</button>
      <BookingModal open={open} onClose={() => setOpen(false)} facility={facility} />
    </div>
  );
}
