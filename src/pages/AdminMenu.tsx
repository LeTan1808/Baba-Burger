import React, { useState, useEffect, useRef } from 'react';
import { MenuItem } from '../types';
import { Plus, Edit2, Trash2, Check, X, Upload, RefreshCw } from 'lucide-react';
import { apiFetch } from '../utils/api';

export default function AdminMenu() {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [isEditing, setIsEditing] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<Partial<MenuItem>>({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchMenu = () => {
    apiFetch('/api/admin/menu')
      .then((res) => res.json())
      .then((data) => setMenu(data));
  };

  useEffect(() => {
    fetchMenu();
  }, []);

  const handleEdit = (item: MenuItem) => {
    setIsEditing(item.id);
    setEditForm(item);
    setIsModalOpen(true);
  };

  const handleAdd = () => {
    setIsEditing(null);
    setEditForm({ is_available: 1, category: 'Burger' });
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (isEditing) {
      await apiFetch(`/api/admin/menu/${isEditing}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });
    } else {
      await apiFetch('/api/admin/menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });
    }
    setIsModalOpen(false);
    setIsEditing(null);
    setEditForm({});
    fetchMenu();
  };

  const handleDelete = async (id: number) => {
    await apiFetch(`/api/admin/menu/${id}`, { method: 'DELETE' });
    fetchMenu();
  };

  const handleCancel = () => {
    setIsModalOpen(false);
    setIsEditing(null);
    setEditForm({});
  };

  const handleSync = async () => {
    setIsSyncing(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await apiFetch('/api/admin/pull-menu', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: 'Tải dữ liệu từ Google Sheets về thành công!' });
        fetchMenu();
      } else {
        setMessage({ type: 'error', text: `Lỗi đồng bộ: ${data.error}` });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Lỗi kết nối server khi đồng bộ.' });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Compress image before converting to base64
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        // Max dimensions for compression
        const MAX_WIDTH = 400;
        const MAX_HEIGHT = 300;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        // Convert to base64 with reduced quality (0.5) to ensure it fits in Google Sheets (50,000 char limit)
        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.5);
        setEditForm({ ...editForm, image_url: compressedBase64 });
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-display tracking-wide text-baba-dark uppercase">Quản Lý Menu</h1>
        <div className="flex gap-2">
          <button
            onClick={handleSync}
            disabled={isSyncing}
            className="bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors shadow-sm disabled:opacity-50"
          >
            <RefreshCw size={20} className={isSyncing ? 'animate-spin' : ''} />
            {isSyncing ? 'Đang tải...' : 'Tải Từ Sheets'}
          </button>
          <button
            onClick={handleAdd}
            className="bg-baba-red hover:bg-red-800 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors shadow-sm"
          >
            <Plus size={20} />
            Thêm Món
          </button>
        </div>
      </div>

      {message.text && (
        <div className={`p-4 rounded-xl text-sm font-medium ${
          message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'
        }`}>
          {message.text}
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="p-4 font-semibold text-gray-600">Hình ảnh</th>
                <th className="p-4 font-semibold text-gray-600">Tên món</th>
                <th className="p-4 font-semibold text-gray-600">Danh mục</th>
                <th className="p-4 font-semibold text-gray-600">Giá</th>
                <th className="p-4 font-semibold text-gray-600">Trạng thái</th>
                <th className="p-4 font-semibold text-gray-600 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {menu.map((item, index) => (
                <tr key={`${item.id}-${index}`} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                  <td className="p-4">
                    <img src={item.image_url || null} alt={item.name} className="w-16 h-16 object-cover rounded-lg" referrerPolicy="no-referrer" />
                  </td>
                  <td className="p-4">
                    <div className="font-bold text-gray-900 flex items-center gap-2">
                      {item.name}
                      {item.category === 'Combo' && (
                        <span className="bg-baba-yellow text-baba-dark text-[10px] px-2 py-0.5 rounded-full font-bold">COMBO</span>
                      )}
                    </div>
                    <div className="text-sm text-gray-500 line-clamp-1">{item.description}</div>
                  </td>
                  <td className="p-4 text-gray-600">{item.category}</td>
                  <td className="p-4 font-bold text-gray-900">{item.price.toLocaleString('en-US')} VNĐ</td>
                  <td className="p-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${item.is_available ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                      {item.is_available ? 'Còn hàng' : 'Hết hàng'}
                    </span>
                  </td>
                  <td className="p-4 text-right space-x-2 whitespace-nowrap">
                    <button onClick={() => handleEdit(item)} className="px-3 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors inline-flex items-center gap-1">
                      <Edit2 size={18} />
                      <span className="text-sm font-medium">Sửa</span>
                    </button>
                    <button onClick={() => handleDelete(item.id)} className="px-3 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors inline-flex items-center gap-1">
                      <Trash2 size={18} />
                      <span className="text-sm font-medium">Xóa</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-6 border-b border-gray-100">
              <h2 className="text-2xl font-display text-baba-dark">
                {isEditing ? 'Sửa Món Ăn' : 'Thêm Món Mới'}
              </h2>
              <button onClick={handleCancel} className="text-gray-400 hover:text-gray-600 transition-colors">
                <X size={24} />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Image Upload Section */}
                <div className="space-y-4">
                  <label className="block text-sm font-medium text-gray-700">Hình ảnh</label>
                  <div 
                    className="border-2 border-dashed border-gray-300 rounded-xl p-4 flex flex-col items-center justify-center gap-4 cursor-pointer hover:bg-gray-50 transition-colors h-64 relative group"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {editForm.image_url ? (
                      <>
                        <img 
                          src={editForm.image_url || null} 
                          alt="Preview" 
                          className="w-full h-full object-cover rounded-lg"
                        />
                        <div className="absolute inset-0 bg-black/50 rounded-xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <div className="text-white flex flex-col items-center gap-2">
                            <Upload size={24} />
                            <span className="text-sm font-medium">Đổi ảnh</span>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="text-gray-400 flex flex-col items-center gap-2">
                        <Upload size={32} />
                        <span className="text-sm font-medium">Tải ảnh lên</span>
                      </div>
                    )}
                  </div>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    className="hidden" 
                    accept="image/*"
                    onChange={handleImageUpload}
                  />
                  <div className="text-xs text-gray-500 text-center">
                    Hoặc nhập URL hình ảnh:
                  </div>
                  <input
                    type="text"
                    placeholder="https://example.com/image.jpg"
                    value={editForm.image_url || ''}
                    onChange={(e) => setEditForm({ ...editForm, image_url: e.target.value })}
                    className="w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-baba-yellow focus:border-transparent outline-none"
                  />
                </div>

                {/* Form Fields Section */}
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Tên món</label>
                    <input
                      type="text"
                      value={editForm.name || ''}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      className="w-full p-2.5 border border-gray-300 rounded-lg text-sm font-medium focus:ring-2 focus:ring-baba-yellow focus:border-transparent outline-none"
                      placeholder="VD: Baba Classic Burger"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Danh mục</label>
                    <select
                      value={editForm.category || 'Burger'}
                      onChange={(e) => setEditForm({ ...editForm, category: e.target.value, is_combo: e.target.value === 'Combo' })}
                      className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-baba-yellow focus:border-transparent outline-none"
                    >
                      <option value="Combo">Combo (Đặc biệt)</option>
                      <option value="Burger">Burger</option>
                      <option value="Ăn Vặt">Ăn vặt</option>
                      <option value="Đồ Uống">Nước uống</option>
                      <option value="Gà Rán">Gà Rán</option>
                    </select>
                  </div>

                  {editForm.category === 'Combo' && (
                    <div className="bg-baba-yellow/10 p-4 rounded-xl border border-baba-yellow/20 space-y-3">
                      <label className="block text-sm font-bold text-baba-dark uppercase tracking-wider">Thành phần Combo</label>
                      <div className="space-y-2">
                        {(editForm.combo_items || []).map((item, idx) => (
                          <div key={idx} className="flex gap-2">
                            <input
                              type="text"
                              value={item}
                              onChange={(e) => {
                                const newItems = [...(editForm.combo_items || [])];
                                newItems[idx] = e.target.value;
                                setEditForm({ ...editForm, combo_items: newItems });
                              }}
                              className="flex-1 p-2 border border-gray-200 rounded-lg text-sm"
                              placeholder="Tên món trong combo..."
                            />
                            <button 
                              onClick={() => {
                                const newItems = (editForm.combo_items || []).filter((_, i) => i !== idx);
                                setEditForm({ ...editForm, combo_items: newItems });
                              }}
                              className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        ))}
                        <button
                          onClick={() => setEditForm({ ...editForm, combo_items: [...(editForm.combo_items || []), ''] })}
                          className="w-full py-2 border-2 border-dashed border-baba-yellow/40 rounded-lg text-baba-dark text-sm font-bold hover:bg-baba-yellow/20 transition-colors"
                        >
                          + Thêm món vào combo
                        </button>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Giá (VNĐ)</label>
                    <div className="relative">
                      <input
                        type="number"
                        step="1000"
                        value={isNaN(editForm.price as number) ? '' : (editForm.price ?? '')}
                        onChange={(e) => setEditForm({ ...editForm, price: e.target.value === '' ? undefined : parseFloat(e.target.value) })}
                        className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-baba-yellow focus:border-transparent outline-none pr-12"
                        placeholder="VD: 55000"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium">đ</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Trạng thái</label>
                    <select
                      value={editForm.is_available ?? 1}
                      onChange={(e) => setEditForm({ ...editForm, is_available: parseInt(e.target.value) })}
                      className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-baba-yellow focus:border-transparent outline-none"
                    >
                      <option value={1}>Còn hàng</option>
                      <option value={0}>Hết hàng</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Mô tả</label>
                    <textarea
                      value={editForm.description || ''}
                      onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                      className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-baba-yellow focus:border-transparent outline-none resize-none h-24"
                      placeholder="Mô tả chi tiết về món ăn..."
                    />
                  </div>
                </div>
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
                className="px-6 py-2.5 bg-baba-red text-white rounded-xl hover:bg-red-800 font-medium transition-colors flex items-center gap-2 shadow-sm"
              >
                <Check size={20} />
                Lưu Thay Đổi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
