import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../utils/api';
import { ChevronRight, Store } from 'lucide-react';

export default function Welcome() {
  const [name, setName] = useState('');
  const [logoUrl, setLogoUrl] = useState('/logo.png');
  const [storeName, setStoreName] = useState('BABA BURGER');
  const [logoError, setLogoError] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    apiFetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        if (data.logo_url) setLogoUrl(data.logo_url);
        if (data.store_name) setStoreName(data.store_name);
      })
      .catch(err => console.error("Failed to load settings", err));
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      localStorage.setItem('customer_name', name.trim());
      navigate('/menu');
    }
  };

  return (
    <div className="min-h-screen bg-baba-light flex flex-col items-center justify-center p-4 font-sans">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden border-4 border-baba-yellow p-8 space-y-8 animate-in fade-in zoom-in duration-500">
        {/* Logo Section */}
        <div className="flex flex-col items-center space-y-4">
          {!logoError && logoUrl ? (
            <img 
              src={logoUrl || null} 
              alt="Logo" 
              className="w-32 h-32 sm:w-40 sm:h-40 object-contain rounded-2xl shadow-md" 
              onError={() => setLogoError(true)} 
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-32 h-32 sm:w-40 sm:h-40 bg-baba-red rounded-3xl flex items-center justify-center text-white font-display text-6xl pt-2 shadow-inner">
              BB
            </div>
          )}
          
          <div className="text-center">
            <h1 className="text-3xl sm:text-4xl font-display tracking-wider text-baba-red uppercase leading-tight">
              {storeName.split(' ').map((word, i) => (
                <span key={i} className={i === storeName.split(' ').length - 1 ? "text-baba-yellow" : ""}>
                  {word}{i < storeName.split(' ').length - 1 ? ' ' : ''}
                </span>
              ))}
            </h1>
          </div>
        </div>

        {/* Welcome Text */}
        <div className="text-center space-y-2">
          <h2 className="text-xl font-bold text-baba-dark">Chào mừng bạn!</h2>
          <p className="text-gray-500 text-sm">Vui lòng nhập tên của bạn để bắt đầu đặt món nhé.</p>
        </div>

        {/* Form Section */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="relative">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nhập tên của bạn..."
              className="w-full px-6 py-4 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:outline-none focus:border-baba-yellow focus:ring-4 focus:ring-baba-yellow/10 transition-all text-center font-bold text-lg text-baba-dark"
              autoFocus
            />
          </div>

          <button
            type="submit"
            className="w-full bg-baba-red hover:bg-red-800 text-white font-display text-2xl tracking-widest py-4 rounded-2xl transition-all shadow-lg flex justify-center items-center gap-2 active:scale-95 group"
          >
            <span className="mt-1">VÀO ORDER</span>
            <ChevronRight size={28} className="group-hover:translate-x-1 transition-transform" />
          </button>
        </form>

        {/* Footer info */}
        <div className="pt-4 text-center">
        </div>
      </div>
    </div>
  );
}
