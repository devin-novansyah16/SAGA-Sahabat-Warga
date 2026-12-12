import { useState } from 'react';
import type { FormEvent } from 'react';
import { Bot, Send, Sparkles, UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router-dom';
import { askCulinaryChatbot } from '../utils/api';
import type { CulinaryRecommendation } from '../utils/api';

type ChatMessage = { role: 'assistant' | 'user'; text: string; items?: CulinaryRecommendation[] };
const examples = ['Saya ingin makan ayam, budget maksimal 20 ribu', 'Ada minuman di bawah Rp10.000?', 'Rekomendasi camilan murah'];
const currency = (amount: number) => `Rp${amount.toLocaleString('id-ID')}`;

export default function CulinaryChatbot() {
  const [messages, setMessages] = useState<ChatMessage[]>([{ role: 'assistant', text: 'Halo! Saya bisa membantu mencari menu kuliner berdasarkan jenis makanan dan anggaran. Contoh: “Saya ingin makan ayam, budget maksimal 20 ribu.”' }]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async (event?: FormEvent<HTMLFormElement>, example?: string) => {
    event?.preventDefault();
    const text = (example ?? draft).trim();
    if (!text || busy) return;
    setMessages((previous) => [...previous, { role: 'user', text }]);
    setDraft(''); setError(''); setBusy(true);
    try {
      const result = await askCulinaryChatbot(text);
      setMessages((previous) => [...previous, { role: 'assistant', text: result.answer, items: result.items }]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Chatbot belum bisa menjawab.');
    } finally { setBusy(false); }
  };

  return <main className="min-h-[calc(100vh-4rem)] bg-gradient-to-b from-emerald-50 via-white to-amber-50 px-4 py-8 md:px-8">
    <div className="mx-auto max-w-4xl">
      <header className="mb-6 rounded-3xl bg-gradient-to-r from-emerald-700 to-teal-600 p-6 text-white shadow-lg md:p-8">
        <div className="flex items-center gap-3"><span className="rounded-2xl bg-white/15 p-3"><Bot size={27} /></span><div><p className="text-sm font-semibold text-emerald-100">Sahabat Warga</p><h1 className="text-2xl font-extrabold md:text-3xl">Rekomendasi kuliner</h1></div></div>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-emerald-50">Ceritakan menu yang kamu cari dan anggaranmu. Rekomendasi diambil dari katalog menu dan harga yang tersedia.</p>
      </header>

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex h-[min(62vh,620px)] flex-col gap-4 overflow-y-auto bg-slate-50/70 p-4 md:p-6" aria-live="polite">
          {messages.map((message, index) => <div key={`${message.role}-${index}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[92%] rounded-2xl p-4 shadow-sm md:max-w-[85%] ${message.role === 'user' ? 'rounded-br-sm bg-emerald-700 text-white' : 'rounded-bl-sm border border-slate-200 bg-white text-slate-800'}`}>
              <p className="whitespace-pre-wrap text-sm leading-6">{message.text}</p>
              {message.items && message.items.length > 0 && <div className="mt-3 space-y-3">{message.items.map((item) => <article key={item.id} className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 text-slate-800">
                <div className="flex flex-wrap items-start justify-between gap-2"><div><Link to={`/umkm/${item.shopId}?menu=${item.id}`} className="font-bold text-slate-900 underline decoration-emerald-300 underline-offset-2 hover:text-emerald-800">{item.name}</Link><p className="mt-0.5 text-xs text-slate-600"><Link to={`/umkm/${item.shopId}`} className="font-semibold text-emerald-800 underline decoration-emerald-300 underline-offset-2 hover:text-emerald-950">{item.shopName}</Link> · {item.category}</p></div><div className="flex flex-wrap items-center gap-2"><span className="whitespace-nowrap rounded-full bg-white px-3 py-1 text-sm font-extrabold text-emerald-800">{currency(item.price)}</span><span title="ID menu untuk dataset evaluasi" className="select-all whitespace-nowrap rounded-full border border-slate-200 bg-white px-3 py-1 font-mono text-xs font-semibold text-slate-600">ID menu: {item.id}</span></div></div>
                {item.description && <p className="mt-2 text-xs leading-5 text-slate-600">{item.description}</p>}
                <p className="mt-2 text-[11px] text-amber-800">{item.source === 'RT_RW' ? 'UMKM didaftarkan oleh Admin RT/RW' : item.verified ? 'UMKM terverifikasi' : 'Data katalog prototipe · belum diverifikasi'}</p>
                <Link to={`/umkm/${item.shopId}?menu=${item.id}`} className="mt-3 inline-flex rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800">Lihat menu ini</Link>
              </article>)}</div>}
            </div>
          </div>)}
          {busy && <div className="flex justify-start"><div className="rounded-2xl rounded-bl-sm border bg-white px-4 py-3 text-sm text-slate-500"><Sparkles className="mr-2 inline animate-pulse" size={15} />Sedang mencari menu…</div></div>}
        </div>
        {error && <p role="alert" className="px-5 pt-3 text-sm text-rose-700">{error}</p>}
        <div className="border-t bg-white p-4 md:p-5">
          <div className="mb-3 flex flex-wrap gap-2">{examples.map((example) => <button key={example} disabled={busy} onClick={() => void send(undefined, example)} className="rounded-full border border-emerald-200 px-3 py-1.5 text-xs text-emerald-800 hover:bg-emerald-50 disabled:opacity-50">{example}</button>)}</div>
          <form onSubmit={(event) => void send(event)} className="flex gap-2"><label className="sr-only" htmlFor="culinary-message">Tulis pesan</label><input id="culinary-message" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={500} placeholder="Contoh: ada menu ayam maksimal 20 ribu?" className="min-w-0 flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" /><button disabled={busy || !draft.trim()} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"><Send size={16} /><span className="hidden sm:inline">Kirim</span></button></form>
          <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-500"><UtensilsCrossed size={12} />Chatbot mencocokkan kata kunci dan batas harga pada katalog menu.</p>
        </div>
      </section>
    </div>
  </main>;
}
