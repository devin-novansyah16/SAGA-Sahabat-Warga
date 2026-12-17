import { useEffect, useState } from "react";
import { 
  Calendar, Clock, Users, MapPin, Building2, 
  CalendarDays, Shield, Award, History,
  Search, ChevronRight, UserCheck
} from "lucide-react";
import BookingModal from "../components/BookingModal";
import { getFacilities } from "../utils/api";
import { Link } from "react-router-dom";

interface Facility {
  id: number;
  title: string;
  description: string;
  capacity: string;
  rate: string;
  location: string;
  image: string;
  available: boolean;
  features: string[];
}

export default function Fasilitas() {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loadError, setLoadError] = useState('');
  const [open, setOpen] = useState(false);
  const [selectedFacility, setSelectedFacility] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    getFacilities().then(({ items }) => setFacilities(items.map((item) => ({
      id: item.id, title: item.name, description: item.description, capacity: item.capacity,
      rate: item.rate, location: item.location, image: item.image, available: item.available,
      features: item.features,
    })))).catch((error: unknown) => setLoadError(error instanceof Error ? error.message : 'Fasilitas gagal dimuat.'));
  }, []);

  const openModal = (name: string) => {
    setSelectedFacility(name);
    setOpen(true);
  };

  const filteredFacilities = facilities.filter(facility => {
    const matchesSearch = facility.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         facility.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter = filter === "all" || 
                         (filter === "available" && facility.available) ||
                         (filter === "free" && facility.rate.includes("Gratis"));
    return matchesSearch && matchesFilter;
  });

  const popularFacilities = facilities.slice(0, 3);

  return (
    <div className="min-h-screen pt-24 pb-20 bg-gradient-to-b from-white to-green-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Hero Header */}
        <div className="mb-12">
          <div className="inline-flex items-center gap-2 mb-4 px-4 py-2 bg-gradient-to-r from-green-100 to-emerald-100 text-green-800 rounded-full text-sm font-medium">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
            Booking Online
          </div>
          
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-slate-900 mb-4">
            Fasilitas <span className="text-transparent bg-clip-text bg-gradient-to-r from-green-600 to-emerald-500">Publik</span>
          </h1>
          
          <p className="text-xl text-slate-600 mb-8 max-w-3xl">
            Lihat fasilitas warga, ajukan booking, lalu pantau keputusan admin dari profil Anda.
            Semua fasilitas tersedia untuk kesejahteraan bersama.
          </p>

          {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
              <p className="text-2xl font-bold text-slate-900">{facilities.length}+</p>
              <p className="text-sm text-slate-600">Fasilitas Tersedia</p>
            </div>
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                <p className="text-2xl font-bold text-slate-900">{facilities.filter((facility) => facility.available).length}</p>
                <p className="text-sm text-slate-600">Sedang tersedia</p>
            </div>
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                <p className="text-2xl font-bold text-slate-900">{facilities.filter((facility) => !facility.available).length}</p>
                <p className="text-sm text-slate-600">Dalam perbaikan</p>
            </div>
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                <p className="text-2xl font-bold text-slate-900">3</p>
                <p className="text-sm text-slate-600">Slot waktu per hari</p>
            </div>
          </div>
        </div>

        {/* Search and Filter */}
        <div className="mb-10 bg-white p-6 rounded-3xl shadow-lg border border-slate-100">
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="flex-1 w-full">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                <input
                  type="text"
                  placeholder="Cari fasilitas..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
              </div>
            </div>
            
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => setFilter("all")}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  filter === "all" 
                    ? "bg-green-600 text-white" 
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Semua
              </button>
              <button
                onClick={() => setFilter("available")}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  filter === "available" 
                    ? "bg-green-600 text-white" 
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Tersedia
              </button>
              <button
                onClick={() => setFilter("free")}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  filter === "free" 
                    ? "bg-green-600 text-white" 
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Gratis
              </button>
            </div>
          </div>
        </div>

        {loadError && <div role="alert" className="mb-6 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{loadError}</div>}

        {/* Facilities Grid */}
        <div className="mb-16">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-3xl font-bold text-slate-900">Daftar Fasilitas</h2>
            <span className="text-slate-600">
              {filteredFacilities.length} fasilitas ditemukan
            </span>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredFacilities.map((facility) => (
              <div 
                key={facility.id} 
                className="bg-white rounded-3xl shadow-lg hover:shadow-2xl transition-all duration-300 overflow-hidden border border-slate-100 group"
              >
                <div className="relative h-48 overflow-hidden">
                  <img 
                    src={facility.image} 
                    alt={facility.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute top-4 left-4">
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                      facility.available 
                        ? "bg-green-100 text-green-800" 
                        : "bg-rose-100 text-rose-800"
                    }`}>
                      {facility.available ? "Tersedia" : "Dalam Perbaikan"}
                    </span>
                  </div>
                </div>

                <div className="p-6">
                  <div className="flex items-start justify-between mb-3">
                    <h3 className="text-xl font-bold text-slate-900">{facility.title}</h3>
                    <span className="text-green-600 font-bold">{facility.rate}</span>
                  </div>

                  <p className="text-slate-600 mb-4">{facility.description}</p>

                  <div className="space-y-3 mb-6">
                    <div className="flex items-center gap-2 text-slate-700">
                      <Users className="w-4 h-4 text-green-600" />
                      <span className="text-sm">Kapasitas: {facility.capacity}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-700">
                      <MapPin className="w-4 h-4 text-green-600" />
                      <span className="text-sm">{facility.location}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-6">
                    {facility.features.map((feature, index) => (
                      <span 
                        key={index}
                        className="px-3 py-1 bg-slate-100 text-slate-700 rounded-full text-sm"
                      >
                        {feature}
                      </span>
                    ))}
                  </div>

                  <button
                    onClick={() => openModal(facility.title)}
                    disabled={!facility.available}
                    className={`w-full py-3 rounded-xl font-semibold transition-all duration-300 flex items-center justify-center gap-2 ${
                      facility.available
                        ? "bg-gradient-to-r from-green-600 to-emerald-500 text-white hover:shadow-lg hover:scale-[1.02]"
                        : "bg-slate-100 text-slate-400 cursor-not-allowed"
                    }`}
                  >
                    <CalendarDays className="w-5 h-5" />
                    {facility.available ? "Booking Sekarang" : "Tidak Tersedia"}
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Two Columns Layout */}
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Left Column - Popular Facilities */}
          <div className="lg:col-span-2">
            <div className="mb-8">
              <h3 className="text-2xl font-bold text-slate-900 mb-6 flex items-center gap-2">
                <Award className="w-6 h-6 text-amber-500" />
                Fasilitas Terpopuler
              </h3>
              
              <div className="grid md:grid-cols-3 gap-6">
                {popularFacilities.map((facility) => (
                  <div key={facility.id} className="bg-white p-6 rounded-2xl shadow border border-slate-100">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 bg-gradient-to-r from-green-100 to-emerald-100 rounded-xl flex items-center justify-center">
                        <Building2 className="w-6 h-6 text-green-600" />
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900">{facility.title}</h4>
                        <p className="text-sm text-slate-600 mt-1">{facility.rate}</p>
                        <p className="mt-2 text-xs text-slate-500">Kapasitas: {facility.capacity}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Features Section */}
            <div className="bg-white p-8 rounded-3xl shadow-lg border border-slate-100">
              <h3 className="text-2xl font-bold text-slate-900 mb-6 flex items-center gap-2">
                <Shield className="w-6 h-6 text-green-600" />
                Kenapa Booking di Platform Kami?
              </h3>
              
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <FeatureCard 
                    icon={<Calendar className="w-5 h-5" />}
                    title="Pilih jadwal"
                    description="Ajukan tanggal dan slot waktu yang tersedia"
                  />
                  <FeatureCard 
                    icon={<UserCheck className="w-5 h-5" />}
                    title="Persetujuan admin"
                    description="Admin meninjau pengajuan sebelum disetujui"
                  />
                  <FeatureCard 
                    icon={<History className="w-5 h-5" />}
                    title="Histori Lengkap"
                    description="Akses semua riwayat booking Anda"
                  />
                </div>
                <div className="space-y-4">
                  <FeatureCard 
                    icon={<CalendarDays className="w-5 h-5" />}
                    title="Pantau status"
                    description="Periksa status terbaru di halaman profil"
                  />
                  <FeatureCard 
                    icon={<CalendarDays className="w-5 h-5" />}
                    title="Riwayat booking"
                    description="Simpan dan lihat pengajuan dari akun warga"
                  />
                  <FeatureCard 
                    icon={<Clock className="w-5 h-5" />}
                    title="Slot terjadwal"
                    description="Satu fasilitas hanya menerima satu booking aktif per slot"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Sidebar */}
          <div className="space-y-8">
            <div className="bg-white p-6 rounded-3xl shadow-lg border border-slate-100">
              <h3 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Clock className="w-5 h-5 text-green-600" />
                Jadwal booking
              </h3>
              <p className="text-sm leading-6 text-slate-600">Status dan riwayat pengajuanmu bisa dilihat di halaman profil. Slot yang sudah menunggu konfirmasi atau sudah disetujui akan ditutup untuk pemesanan lain.</p>
            </div>

            {/* Quick Stats */}
            <div className="bg-gradient-to-r from-green-600 to-emerald-500 text-white p-6 rounded-3xl">
              <h3 className="text-xl font-bold mb-4">Statistik Penggunaan</h3>
              
              <p>{facilities.filter((facility) => facility.available).length} dari {facilities.length} fasilitas dapat diajukan saat ini.</p>
            </div>

            {/* CTA Button */}
            <div className="bg-gradient-to-r from-blue-50 to-cyan-50 p-6 rounded-3xl border border-blue-100">
              <h3 className="text-xl font-bold text-slate-900 mb-3">Butuh Bantuan?</h3>
              <p className="text-slate-600 mb-4">
                Temukan jawaban tentang cara mengajukan booking, biaya, dan konfirmasi fasilitas.
              </p>
              <a href="#faq" className="block w-full rounded-xl bg-blue-600 py-3 text-center font-semibold text-white transition-colors hover:bg-blue-700">Lihat Pertanyaan Umum</a>
            </div>
          </div>
        </div>

        {/* FAQ Section */}
        <div id="faq" className="mt-16 scroll-mt-24 bg-white p-8 rounded-3xl shadow-lg border border-slate-100">
          <h3 className="text-2xl font-bold text-slate-900 mb-8 text-center">
            Pertanyaan Umum
          </h3>
          
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <FAQItem 
                question="Bagaimana cara booking fasilitas?"
                answer="Pilih fasilitas, tentukan tanggal dan waktu, lalu tunggu konfirmasi dari admin."
              />
              <FAQItem 
                question="Apakah ada biaya booking?"
                answer="Sebagian fasilitas gratis untuk warga, beberapa dikenakan biaya operasional."
              />
              <FAQItem 
                question="Berapa lama waktu konfirmasi?"
                answer="Biasanya dalam 1-2 jam kerja untuk fasilitas gratis, lebih cepat untuk berbayar."
              />
            </div>
            <div className="space-y-4">
              <FAQItem 
                question="Bisa booking untuk acara komersial?"
                answer="Ya, dengan ketentuan khusus dan biaya yang berbeda."
              />
              <FAQItem 
                question="Bagaimana jika ingin membatalkan?"
                answer="Buka halaman Profil. Pengajuan yang masih menunggu konfirmasi dapat dibatalkan dari riwayat booking."
              />
              <FAQItem 
                question="Siapa yang bisa booking fasilitas?"
                answer="Semua warga terdaftar di platform ini dengan verifikasi KTP."
              />
            </div>
          </div>
        </div>
      </div>

      <BookingModal
        open={open}
        onClose={() => setOpen(false)}
        facility={selectedFacility}
      />
    </div>
  );
}

/* COMPONENTS */

type FeatureCardProps = {
  icon: React.ReactNode;
  title: string;
  description: string;
};

function FeatureCard({ icon, title, description }: FeatureCardProps) {
  return (
    <div className="flex items-start gap-4 p-4 rounded-xl hover:bg-slate-50 transition-colors">
      <div className="p-3 bg-gradient-to-r from-green-100 to-emerald-100 rounded-xl">
        <div className="text-green-600">
          {icon}
        </div>
      </div>
      <div>
        <h4 className="font-bold text-slate-900 mb-1">{title}</h4>
        <p className="text-slate-600 text-sm">{description}</p>
      </div>
    </div>
  );
}

function FAQItem({ question, answer }: { question: string; answer: string }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full p-4 text-left flex justify-between items-center hover:bg-slate-50 transition-colors"
      >
        <span className="font-semibold text-slate-900">{question}</span>
        <ChevronRight 
          className={`w-5 h-5 text-slate-400 transition-transform ${isOpen ? 'rotate-90' : ''}`} 
        />
      </button>
      {isOpen && (
        <div className="p-4 pt-0">
          <p className="text-slate-600">{answer}</p>
        </div>
      )}
    </div>
  );
}

