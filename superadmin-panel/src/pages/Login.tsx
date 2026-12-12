import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { loginSuperAdmin } from '../utils/api';

const Login = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [message, setMessage] = useState('');
  const navigate = useNavigate();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await loginSuperAdmin(formData.email, formData.password);
      console.log('Response:', response);
      if (response.token) {
        localStorage.setItem('token', response.token);
        setMessage('Login berhasil');
        setTimeout(() => {
          navigate('/dashboard');
        }, 1000);
      } else {
        setMessage(response.message || 'Login gagal');
      }
    } catch (error) {
      console.error('Error:', error);
      setMessage('Terjadi kesalahan saat login');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="bg-white p-8 rounded shadow-md w-full max-w-md">
        <h2 className="text-2xl font-bold mb-6 text-center">Login Super Admin</h2>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-gray-700">Email</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              className="w-full px-3 py-2 border rounded"
              required
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Password</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              className="w-full px-3 py-2 border rounded"
              required
            />
          </div>
          <button type="submit" className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700">
            Login
          </button>
        </form>
        <p className="mt-4 text-center text-sm"><a href="/reset-password" className="font-semibold text-blue-700 hover:underline">Lupa password?</a></p>
        {message && (
          <p
            className={
              "mt-4 text-center " +
              (message.toLowerCase().includes("berhasil") ? "text-green-500" : "text-red-500")
            }
          >
            {message}
          </p>
        )}
      </div>
    </div>
  );
};

export default Login;
