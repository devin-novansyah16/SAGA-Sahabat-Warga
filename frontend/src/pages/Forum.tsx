import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessageCircle, MessagesSquare, Plus, Send, Users } from 'lucide-react';
import { commentOnCommunityPost, createCommunityPost, getCommunityPosts, likeCommunityPost } from '../utils/api';
import type { CommunityPost } from '../utils/api';

const categories = ['Semua topik', 'Umum', 'Fasilitas', 'UMKM Kuliner', 'Lingkungan', 'Kegiatan Warga'];
const fieldClass = 'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100';
const dateLabel = (value: string) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

export default function Forum() {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [category, setCategory] = useState('Semua topik');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [postCategory, setPostCategory] = useState('Umum');
  const [commentDraft, setCommentDraft] = useState('');
  const [commentPostId, setCommentPostId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyPostId, setBusyPostId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('token'));
  const [isWarga, setIsWarga] = useState(() => localStorage.getItem('role') === 'WARGA' && localStorage.getItem('isLogin') === 'true');

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await getCommunityPosts(localStorage.getItem('token'));
      setPosts(result.items);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Diskusi belum dapat dimuat. Coba muat ulang halaman.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const syncAuth = () => {
      setToken(localStorage.getItem('token'));
      setIsWarga(localStorage.getItem('role') === 'WARGA' && localStorage.getItem('isLogin') === 'true');
    };
    syncAuth();
    window.addEventListener('storage', syncAuth);
    window.addEventListener('authChange', syncAuth);
    void loadPosts();
    return () => {
      window.removeEventListener('storage', syncAuth);
      window.removeEventListener('authChange', syncAuth);
    };
  }, [loadPosts]);

  const visiblePosts = useMemo(() => category === 'Semua topik'
    ? posts
    : posts.filter((post) => post.category === category), [category, posts]);

  const submitPost = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || !isWarga || submitting) return;
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      await createCommunityPost(token, { title, content: body, category: postCategory });
      setTitle('');
      setBody('');
      setPostCategory('Umum');
      setNotice('Diskusi berhasil dipublikasikan.');
      await loadPosts();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Diskusi gagal dipublikasikan.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleLike = async (post: CommunityPost) => {
    if (!token || !isWarga) return;
    setBusyPostId(post.id);
    setError('');
    try {
      const result = await likeCommunityPost(token, post.id);
      setPosts((current) => current.map((item) => item.id === post.id
        ? { ...item, likedByMe: result.liked, likes: result.likes }
        : item));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Suka diskusi gagal disimpan.');
    } finally {
      setBusyPostId(null);
    }
  };

  const submitComment = async (event: FormEvent<HTMLFormElement>, postId: number) => {
    event.preventDefault();
    if (!token || !isWarga || !commentDraft.trim() || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const result = await commentOnCommunityPost(token, postId, commentDraft.trim());
      setPosts((current) => current.map((post) => post.id === postId
        ? { ...post, comments: [...post.comments, result.item], commentsCount: post.commentsCount + 1 }
        : post));
      setCommentDraft('');
      setCommentPostId(null);
      setNotice('Komentar berhasil ditambahkan.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Komentar gagal dikirim.');
    } finally {
      setSubmitting(false);
    }
  };

  return <main className="min-h-screen bg-gradient-to-b from-emerald-50 via-white to-slate-50 px-4 py-8 md:px-8">
    <div className="mx-auto max-w-5xl">
      <header className="mb-6 overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-600 p-6 text-white shadow-lg md:p-9">
        <div className="flex items-start gap-4">
          <span className="rounded-2xl bg-white/15 p-3"><MessagesSquare size={28} /></span>
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-emerald-100">Ruang warga SAGA</p>
            <h1 className="mt-1 text-3xl font-extrabold md:text-4xl">Forum Diskusi</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-emerald-50">Bagikan informasi, ajukan pertanyaan, dan berdiskusi tentang fasilitas, UMKM kuliner, lingkungan, serta kegiatan warga.</p>
          </div>
        </div>
        <div className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm"><Users size={16} />Diskusi komunitas warga</div>
      </header>

      {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

      {isWarga && token ? <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
        <div className="mb-4 flex items-center gap-3"><span className="rounded-xl bg-emerald-100 p-2 text-emerald-700"><Plus size={19} /></span><div><h2 className="font-bold text-slate-900">Mulai diskusi</h2><p className="text-sm text-slate-500">Sampaikan topik yang ingin dibahas bersama warga.</p></div></div>
        <form onSubmit={(event) => void submitPost(event)} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
            <label className="sr-only" htmlFor="forum-title">Judul diskusi</label>
            <input id="forum-title" className={fieldClass} value={title} onChange={(event) => setTitle(event.target.value)} minLength={4} maxLength={180} placeholder="Judul diskusi (minimal 4 karakter)" required />
            <label className="sr-only" htmlFor="forum-category">Kategori diskusi</label>
            <select id="forum-category" className={fieldClass} value={postCategory} onChange={(event) => setPostCategory(event.target.value)}>{categories.slice(1).map((item) => <option key={item}>{item}</option>)}</select>
          </div>
          <label className="sr-only" htmlFor="forum-content">Isi diskusi</label>
          <textarea id="forum-content" className={`${fieldClass} min-h-28 resize-y`} value={body} onChange={(event) => setBody(event.target.value)} minLength={10} maxLength={5000} placeholder="Tuliskan isi diskusi (minimal 10 karakter)" required />
          <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-xs text-slate-500">{body.length}/5000 karakter</span><button disabled={submitting || title.trim().length < 4 || body.trim().length < 10} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"><Send size={16} />{submitting ? 'Mengirim…' : 'Publikasikan diskusi'}</button></div>
        </form>
      </section> : <section className="mb-6 flex flex-col justify-between gap-3 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm sm:flex-row sm:items-center"><div><h2 className="font-bold text-slate-900">Ingin ikut berdiskusi?</h2><p className="mt-1 text-sm text-slate-600">Masuk sebagai warga untuk membuat postingan, memberi suka, dan menulis komentar.</p></div><Link to="/login/warga" className="inline-flex shrink-0 justify-center rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800">Masuk sebagai warga</Link></section>}

      <section>
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><h2 className="text-xl font-bold text-slate-900">Diskusi warga</h2><p className="mt-1 text-sm text-slate-500">{posts.length} diskusi tersimpan</p></div><label className="sr-only" htmlFor="forum-filter">Filter kategori diskusi</label><select id="forum-filter" className={`${fieldClass} sm:w-56`} value={category} onChange={(event) => setCategory(event.target.value)}>{categories.map((item) => <option key={item}>{item}</option>)}</select></div>
        {loading ? <div className="rounded-2xl border bg-white p-10 text-center text-sm text-slate-500">Memuat diskusi…</div>
          : visiblePosts.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><MessagesSquare className="mx-auto text-emerald-600" size={32} /><p className="mt-3 font-semibold text-slate-800">{category === 'Semua topik' ? 'Belum ada diskusi' : `Belum ada diskusi pada topik ${category}`}</p><p className="mt-1 text-sm text-slate-500">{isWarga ? 'Jadilah warga pertama yang memulai percakapan.' : 'Masuk sebagai warga untuk memulai diskusi.'}</p></div>
            : <div className="space-y-4">{visiblePosts.map((post) => <article key={post.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">{post.category}</span><h3 className="mt-3 text-lg font-bold leading-snug text-slate-900">{post.title}</h3></div><span className="text-xs text-slate-500">{dateLabel(post.createdAt)}</span></div>
              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{post.content}</p>
              <p className="mt-4 text-xs font-medium text-slate-500">Oleh {post.author}</p>
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => void toggleLike(post)} disabled={!isWarga || busyPostId === post.id} title={!isWarga ? 'Masuk sebagai warga untuk menyukai diskusi' : undefined} className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${post.likedByMe ? 'bg-rose-50 font-semibold text-rose-700' : 'text-slate-600 hover:bg-slate-50'}`}><Heart size={17} fill={post.likedByMe ? 'currentColor' : 'none'} />{post.likes} suka</button>
                <button type="button" onClick={() => setCommentPostId((current) => current === post.id ? null : post.id)} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"><MessageCircle size={17} />{post.commentsCount} komentar</button>
              </div>
              {(post.comments.length > 0 || commentPostId === post.id) && <div className="mt-3 space-y-3 border-t border-slate-100 pt-4">
                {post.comments.map((comment) => <div key={comment.id} className="rounded-xl bg-slate-50 px-4 py-3"><p className="text-xs font-semibold text-slate-700">{comment.author}<span className="ml-2 font-normal text-slate-400">{dateLabel(comment.createdAt)}</span></p><p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">{comment.content}</p></div>)}
                {commentPostId === post.id && (isWarga && token ? <form onSubmit={(event) => void submitComment(event, post.id)} className="flex gap-2"><label className="sr-only" htmlFor={`comment-${post.id}`}>Tulis komentar</label><input id={`comment-${post.id}`} className={`${fieldClass} min-w-0`} value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} minLength={2} maxLength={1500} placeholder="Tulis komentar…" required /><button disabled={submitting || commentDraft.trim().length < 2} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"><Send size={15} /><span className="hidden sm:inline">Kirim</span></button></form> : <p className="text-sm text-slate-600">Masuk sebagai warga untuk berkomentar. <Link to="/login/warga" className="font-semibold text-emerald-700 underline">Masuk</Link></p>)}
              </div>}
            </article>)}</div>}
      </section>
    </div>
  </main>;
}
