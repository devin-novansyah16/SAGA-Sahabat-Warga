import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import Home from "./pages/Home";
import Fasilitas from "./pages/Fasilitas";
import Forum from "./pages/Forum";
import TentangKami from "./pages/TentangKami";
import Login from "./pages/Login";
import LoginChoice from "./pages/LoginChoice";
import Register from "./pages/Register";
import Profile from "./pages/Profile";
import RegionalAdmin from "./pages/RegionalAdmin";
import Notifications from "./pages/Notifications";
import EmailAction from "./pages/EmailAction";
import CulinaryChatbot from "./pages/CulinaryChatbot";
import UmkmCatalog from "./pages/UmkmCatalog";

function AppContent() {
  const { pathname } = useLocation();
  const isAdminPage = pathname === "/admin" || pathname.startsWith("/login/admin");

  return (
    <>
      {!isAdminPage && <Navbar />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/fasilitas" element={<Fasilitas />} />
        <Route path="/forum" element={<Forum />} />
        <Route path="/umkm" element={<UmkmCatalog />} />
        <Route path="/umkm/:id" element={<UmkmCatalog />} />
        <Route path="/rekomendasi-kuliner" element={<CulinaryChatbot />} />
        <Route path="/tentang-kami" element={<TentangKami />} />
        <Route path="/login" element={<LoginChoice />} />
        <Route path="/login/warga" element={<Login />} />
        <Route path="/login/admin" element={<RegionalAdmin />} />
        <Route path="/register" element={<Register />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/notifikasi" element={<Notifications />} />
        <Route path="/reset-password" element={<EmailAction />} />
        <Route path="/admin" element={<RegionalAdmin />} />
      </Routes>
    </>
  );
}

function App() {
  return <BrowserRouter><AppContent /></BrowserRouter>;
}

export default App;
