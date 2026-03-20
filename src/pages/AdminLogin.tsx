import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { apiFetch } from '../utils/api';
import { ArrowLeft } from 'lucide-react';

export default function AdminLogin() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  React.useEffect(() => {
    // Always clear token when visiting login page to force re-authentication
    sessionStorage.removeItem('admin_token');
    sessionStorage.removeItem('admin_role');
    sessionStorage.removeItem('admin_username');
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (res.ok) {
        sessionStorage.setItem('admin_token', data.token);
        sessionStorage.setItem('admin_role', data.role || 'admin');
        sessionStorage.setItem('admin_username', username);
        navigate('/admin');
      } else {
        setError(data.error || 'Đăng nhập thất bại');
      }
    } catch (err) {
      setError('Đã có lỗi xảy ra');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-baba-light">
      <div className="bg-white p-8 rounded-xl shadow-md max-w-md w-full text-center">
        <h1 className="text-2xl font-display text-baba-red mb-2">Đăng Nhập Quản Trị</h1>
        <p className="text-gray-500 text-sm mb-6">Hệ thống quản lý BaBa Burger</p>
        
        {error && (
          <div className="bg-red-50 border border-red-100 text-red-600 px-4 py-2 rounded-lg mb-4 text-sm">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-left text-xs font-bold text-gray-400 uppercase mb-1 ml-1">Tài khoản</label>
            <input
              type="text"
              placeholder="Nhập tên đăng nhập"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-baba-red focus:border-transparent outline-none transition-all"
              required
            />
          </div>
          <div>
            <label className="block text-left text-xs font-bold text-gray-400 uppercase mb-1 ml-1">Mật khẩu</label>
            <input
              type="password"
              placeholder="Nhập mật khẩu"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-baba-red focus:border-transparent outline-none transition-all"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-baba-red text-white py-3 rounded-xl font-bold hover:bg-red-700 transition-all shadow-md disabled:opacity-50 mt-2"
          >
            {loading ? 'Đang xác thực...' : 'Đăng Nhập'}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-gray-100 space-y-4">
          <Link to="/" className="text-sm text-gray-400 hover:text-baba-red flex items-center justify-center gap-1 transition-colors">
            <ArrowLeft size={14} />
            Quay lại trang đặt món
          </Link>
        </div>
      </div>
    </div>
  );
}
