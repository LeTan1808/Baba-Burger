import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Check, X, Shield, User, Edit2 } from 'lucide-react';
import { apiFetch } from '../utils/api';

interface Account {
  username: string;
  role: string;
}

export default function AdminStaff() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [form, setForm] = useState({ username: '', password: '', role: 'staff' });
  const [message, setMessage] = useState({ type: '', text: '' });
  const [loading, setLoading] = useState(false);

  const fetchAccounts = () => {
    apiFetch('/api/admin/staff')
      .then((res) => res.json())
      .then((data) => setAccounts(data));
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const handleAdd = () => {
    setForm({ username: '', password: '', role: 'staff' });
    setIsEditMode(false);
    setIsModalOpen(true);
    setMessage({ type: '', text: '' });
  };

  const handleEdit = (account: Account) => {
    setForm({ username: account.username, password: '', role: account.role });
    setIsEditMode(true);
    setIsModalOpen(true);
    setMessage({ type: '', text: '' });
  };

  const handleSave = async () => {
    if (!form.username || (!isEditMode && !form.password)) {
      setMessage({ type: 'error', text: 'Vui lòng nhập đầy đủ thông tin' });
      return;
    }
    
    setLoading(true);
    try {
      const url = isEditMode ? `/api/admin/staff/${encodeURIComponent(form.username)}` : '/api/admin/staff';
      const method = isEditMode ? 'PUT' : 'POST';
      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      
      if (res.ok) {
        setIsModalOpen(false);
        fetchAccounts();
        if (data.warning) {
          setMessage({ type: 'error', text: data.warning });
        } else {
          setMessage({ type: 'success', text: isEditMode ? 'Cập nhật tài khoản thành công' : 'Thêm nhân viên thành công' });
        }
      } else {
        setMessage({ type: 'error', text: data.error || (isEditMode ? 'Lỗi khi cập nhật tài khoản' : 'Lỗi khi thêm nhân viên') });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Lỗi kết nối' });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (username: string) => {
    // Removed window.confirm due to iframe sandbox restrictions
    
    setLoading(true);
    try {
      const res = await apiFetch(`/api/admin/staff/${encodeURIComponent(username)}`, { 
        method: 'DELETE' 
      });
      const data = await res.json();
      
      if (res.ok) {
        fetchAccounts();
        if (data.warning) {
          setMessage({ type: 'error', text: data.warning });
        } else {
          setMessage({ type: 'success', text: `Đã xóa tài khoản ${username}` });
        }
      } else {
        setMessage({ type: 'error', text: data.error || 'Lỗi khi xóa tài khoản' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Lỗi kết nối' });
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-display tracking-wide text-baba-dark uppercase">Quản Lý Nhân Viên</h1>
        <button
          onClick={handleAdd}
          className="bg-baba-red hover:bg-red-800 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors shadow-sm"
        >
          <Plus size={20} />
          Thêm Nhân Viên
        </button>
      </div>

      {message.text && !isModalOpen && (
        <div className={`p-4 rounded-xl text-sm font-medium ${
          message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'
        }`}>
          {message.text}
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="p-4 font-semibold text-gray-600">Tài khoản</th>
                <th className="p-4 font-semibold text-gray-600">Quyền hạn</th>
                <th className="p-4 font-semibold text-gray-600 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {/* Always show the fallback admin account visually as it's hardcoded in the fallback */}
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <td className="p-4">
                  <div className="flex items-center gap-2 font-bold text-gray-900">
                    <Shield size={18} className="text-baba-red" />
                    admin
                  </div>
                </td>
                <td className="p-4">
                  <span className="px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                    Quản trị viên (Mặc định)
                  </span>
                </td>
                <td className="p-4 text-right">
                  <div className="flex justify-end gap-2 items-center">
                    <button 
                      onClick={() => handleEdit({ username: 'admin', role: 'admin' })} 
                      disabled={loading}
                      className="px-3 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      <Edit2 size={18} />
                      <span className="text-sm font-medium">Đổi mật khẩu</span>
                    </button>
                    <span className="text-xs text-gray-400 italic ml-2">Không thể xóa</span>
                  </div>
                </td>
              </tr>
              
              {accounts.filter(a => a.username !== 'admin').map((account) => (
                <tr key={account.username} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                  <td className="p-4">
                    <div className="flex items-center gap-2 font-bold text-gray-900">
                      {account.role === 'admin' ? (
                        <Shield size={18} className="text-baba-red" />
                      ) : (
                        <User size={18} className="text-blue-500" />
                      )}
                      {account.username}
                    </div>
                  </td>
                  <td className="p-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                      account.role === 'admin' 
                        ? 'bg-red-100 text-red-800' 
                        : 'bg-blue-100 text-blue-800'
                    }`}>
                      {account.role === 'admin' ? 'Quản trị viên' : 'Nhân viên'}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <div className="flex justify-end gap-2">
                      <button 
                        onClick={() => handleEdit(account)} 
                        disabled={loading}
                        className="px-3 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        <Edit2 size={18} />
                        <span className="text-sm font-medium">Sửa</span>
                      </button>
                      <button 
                        onClick={() => handleDelete(account.username)} 
                        disabled={loading}
                        className="px-3 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        <Trash2 size={18} />
                        <span className="text-sm font-medium">Xóa</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              
              {accounts.length === 0 && (
                <tr>
                  <td colSpan={3} className="p-8 text-center text-gray-500">
                    Chưa có tài khoản nhân viên nào được tạo.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="flex justify-between items-center p-6 border-b border-gray-100">
              <h2 className="text-2xl font-display text-baba-dark">
                {isEditMode ? 'Cập Nhật Tài Khoản' : 'Thêm Nhân Viên'}
              </h2>
              <button onClick={handleCancel} className="text-gray-400 hover:text-gray-600 transition-colors">
                <X size={24} />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              {message.text && (
                <div className={`p-3 rounded-lg text-sm font-medium ${
                  message.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                }`}>
                  {message.text}
                </div>
              )}
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tên đăng nhập</label>
                <input
                  type="text"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-baba-yellow focus:border-transparent outline-none disabled:bg-gray-100 disabled:text-gray-500"
                  placeholder="VD: nhanvien1"
                  disabled={isEditMode}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {isEditMode ? 'Mật khẩu mới (Để trống nếu không đổi)' : 'Mật khẩu'}
                </label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-baba-yellow focus:border-transparent outline-none"
                  placeholder={isEditMode ? "Nhập mật khẩu mới" : "Nhập mật khẩu"}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Quyền hạn</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-baba-yellow focus:border-transparent outline-none disabled:bg-gray-100 disabled:text-gray-500"
                  disabled={form.username === 'admin'}
                >
                  <option value="staff">Nhân viên (Chỉ xem đơn hàng)</option>
                  <option value="admin">Quản trị viên (Toàn quyền)</option>
                </select>
              </div>
            </div>

            <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end gap-3">
              <button 
                onClick={handleCancel} 
                className="px-6 py-2.5 bg-white border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 font-medium transition-colors"
              >
                Hủy
              </button>
              <button 
                onClick={handleSave} 
                disabled={loading}
                className="px-6 py-2.5 bg-baba-red text-white rounded-xl hover:bg-red-800 font-medium transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50"
              >
                {loading ? 'Đang lưu...' : (
                  <>
                    <Check size={20} />
                    {isEditMode ? 'Cập Nhật' : 'Lưu Tài Khoản'}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
