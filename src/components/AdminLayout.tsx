import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, UtensilsCrossed, BarChart3, ArrowLeft, Upload, Settings, LogOut, Menu, X, User, Layers } from 'lucide-react';
import { clsx } from 'clsx';
import React, { useState, useEffect, useRef } from 'react';
import { apiFetch } from '../utils/api';

export default function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [logoUrl, setLogoUrl] = useState('/logo.png');
  const [logoError, setLogoError] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLogoError(false);
  }, [logoUrl]);

  useEffect(() => {
    apiFetch('/api/settings')
      .then(res => {
        if (!res.ok) throw new Error('Failed to load settings');
        return res.json();
      })
      .then(data => {
        if (data.logo_url) {
          setLogoUrl(data.logo_url);
        }
      })
      .catch(err => console.error("Failed to load settings", err));
  }, []);

  // Close sidebar when location changes (on mobile)
  useEffect(() => {
    setIsSidebarOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    sessionStorage.removeItem('admin_token');
    sessionStorage.removeItem('admin_role');
    sessionStorage.removeItem('admin_username');
    navigate('/admin/login');
  };

  const role = sessionStorage.getItem('admin_role') || 'admin';
  const username = sessionStorage.getItem('admin_username') || 'Quản trị viên';

  const navItems = [
    { path: '/admin', label: 'Đơn Hàng', icon: LayoutDashboard },
    { path: '/admin/menu', label: 'Quản Lý Menu', icon: UtensilsCrossed, roles: ['admin'] },
    { path: '/admin/combos', label: 'Quản Lý Combo', icon: Layers, roles: ['admin'] },
    { path: '/admin/toppings', label: 'Topping & Sốt', icon: Upload, roles: ['admin'] },
    { path: '/admin/staff', label: 'Nhân Viên', icon: User, roles: ['admin'] },
    { path: '/admin/stats', label: 'Thống Kê', icon: BarChart3 },
    { path: '/admin/settings', label: 'Cấu Hình', icon: Settings, roles: ['admin'] },
  ].filter(item => !item.roles || item.roles.includes(role));

  return (
    <div className="min-h-screen bg-baba-light flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden bg-white shadow-sm border-b-4 border-baba-yellow p-4 flex justify-between items-center sticky top-0 z-30">
        <div className="flex items-center gap-2">
          {!logoError && logoUrl ? (
            <img 
              src={logoUrl || null} 
              alt="Logo" 
              className="w-8 h-8 object-contain rounded-lg" 
              onError={() => setLogoError(true)} 
            />
          ) : (
            <div className="w-8 h-8 bg-baba-red rounded-lg flex items-center justify-center text-white font-display text-sm pt-0.5">BB</div>
          )}
          <span className="font-display text-baba-red text-xl tracking-wide">BABA <span className="text-baba-yellow">ADMIN</span></span>
        </div>
        <button 
          onClick={() => setIsSidebarOpen(true)}
          className="p-2 text-baba-dark hover:bg-gray-100 rounded-lg transition-colors"
        >
          <Menu size={24} />
        </button>
      </header>

      {/* Sidebar Overlay (Mobile) */}
      <div 
        className={clsx(
          "fixed inset-0 bg-black/50 z-40 lg:hidden transition-opacity duration-300",
          isSidebarOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        )}
        onClick={() => setIsSidebarOpen(false)}
      />

      {/* Sidebar */}
      <aside className={clsx(
        "fixed lg:static inset-y-0 left-0 w-64 bg-white shadow-md border-r-4 border-baba-yellow flex flex-col z-50 transition-transform duration-300 lg:translate-x-0",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="p-6 border-b border-gray-100">
          <div className="flex justify-between items-start lg:block">
            <div className="flex flex-col items-center gap-3 relative group mx-auto">
              <div className="relative">
                {!logoError && logoUrl ? (
                  <img 
                    src={logoUrl || null} 
                    alt="Baba Burger Logo" 
                    className="w-20 h-20 object-contain rounded-xl" 
                    onError={() => setLogoError(true)} 
                  />
                ) : (
                  <div className="w-20 h-20 bg-baba-red rounded-xl flex items-center justify-center text-white font-display text-3xl pt-1 shadow-inner flex-shrink-0">BB</div>
                )}
              </div>
              <h1 className="text-2xl font-display tracking-wide text-baba-red mt-1 leading-none text-center">BABA <span className="text-baba-yellow block text-lg">ADMIN</span></h1>
              <div className="mt-2 px-3 py-1 bg-baba-light rounded-full text-[10px] font-bold text-gray-500 uppercase tracking-widest border border-gray-200">
                {role === 'admin' ? 'Quản trị viên' : 'Nhân viên'} ({username})
              </div>
            </div>
            <button 
              onClick={() => setIsSidebarOpen(false)}
              className="lg:hidden p-2 text-gray-400 hover:text-gray-600"
            >
              <X size={24} />
            </button>
          </div>
        </div>
        <nav className="p-4 space-y-2 flex-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={clsx(
                  'flex items-center gap-3 px-4 py-3 rounded-xl transition-colors font-medium',
                  isActive
                    ? 'bg-baba-red text-white shadow-md'
                    : 'text-gray-600 hover:bg-baba-light hover:text-baba-dark'
                )}
              >
                <Icon size={20} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        
        <div className="p-4 border-t border-gray-100 space-y-2">
          <button
            onClick={() => navigate('/')}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition-colors font-medium"
          >
            <ArrowLeft size={18} />
            Về trang đặt món
          </button>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition-colors font-medium"
          >
            <LogOut size={18} />
            Đăng xuất
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
