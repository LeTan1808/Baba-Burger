import React, { useState, useEffect, useRef } from 'react';
import { MenuItem, Combo, ComboItem, Topping } from '../types';
import { Plus, Edit2, Trash2, Check, X, Upload, RefreshCw, Layers } from 'lucide-react';
import { apiFetch } from '../utils/api';

export default function AdminCombos() {
  const [combos, setCombos] = useState<Combo[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [isEditing, setIsEditing] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<Partial<Combo>>({
    items: []
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchData = async () => {
    try {
      const [combosRes, menuRes] = await Promise.all([
        apiFetch('/api/admin/combos'),
        apiFetch('/api/admin/menu')
      ]);
      const combosData = await combosRes.json();
      const menuData = await menuRes.json();
      setCombos(combosData);
      setMenuItems(menuData);
    } catch (error) {
      console.error("Failed to fetch data", error);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleEdit = (combo: Combo) => {
    setIsEditing(combo.id);
    setEditForm({ ...combo });
    setIsModalOpen(true);
  };

  const handleAdd = () => {
    setIsEditing(null);
    setEditForm({ 
      name: '',
      description: '',
      price: 0,
      items: [],
      is_available: 1 
    });
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!editForm.name || !editForm.price) {
      setMessage({ type: 'error', text: 'Vui lòng nhập tên và giá combo' });
      return;
    }

    try {
      if (isEditing) {
        await apiFetch(`/api/admin/combos/${isEditing}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(editForm),
        });
      } else {
        await apiFetch('/api/admin/combos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(editForm),
        });
      }
      setIsModalOpen(false);
      setIsEditing(null);
      setEditForm({ items: [] });
      fetchData();
      setMessage({ type: 'success', text: 'Lưu combo thành công!' });
    } catch (error) {
      setMessage({ type: 'error', text: 'Lỗi khi lưu combo' });
    }
  };

  const handleDelete = async (id: number) => {
    if (window.confirm('Bạn có chắc chắn muốn xóa combo này?')) {
      await apiFetch(`/api/admin/combos/${id}`, { method: 'DELETE' });
      fetchData();
    }
  };

  const handleCancel = () => {
    setIsModalOpen(false);
    setIsEditing(null);
    setEditForm({ items: [] });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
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
        // Convert to base64 with reduced quality (0.5) to ensure it fits in Google Sheets (50k char limit)
        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.5);
        setEditForm({ ...editForm, image_url: compressedBase64 });
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const addComboItem = (menuItemId: number) => {
    const currentItems = [...(editForm.items || [])];
    const existing = currentItems.find(i => i.menu_item_id === menuItemId);
    if (existing) {
      existing.quantity += 1;
    } else {
      currentItems.push({ menu_item_id: menuItemId, quantity: 1 });
    }
    setEditForm({ ...editForm, items: currentItems });
  };

  const removeComboItem = (menuItemId: number) => {
    const currentItems = (editForm.items || []).filter(i => i.menu_item_id !== menuItemId);
    setEditForm({ ...editForm, items: currentItems });
  };

  const updateItemQuantity = (menuItemId: number, delta: number) => {
    const currentItems = [...(editForm.items || [])];
    const item = currentItems.find(i => i.menu_item_id === menuItemId);
    if (item) {
      item.quantity = Math.max(1, item.quantity + delta);
      setEditForm({ ...editForm, items: currentItems });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-display tracking-wide text-baba-dark uppercase">Quản Lý Combo</h1>
        <button
          onClick={handleAdd}
          className="bg-baba-red hover:bg-red-800 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors shadow-sm"
        >
          <Plus size={20} />
          Tạo Combo Mới
        </button>
      </div>

      {message.text && (
        <div className={`p-4 rounded-xl text-sm font-medium ${
          message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'
        }`}>
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {combos.map((combo) => (
          <div key={combo.id} className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
            <div className="h-48 relative">
              <img 
                src={combo.image_url || 'https://picsum.photos/seed/combo/400/300'} 
                alt={combo.name} 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute top-3 right-3 flex gap-2">
                <button onClick={() => handleEdit(combo)} className="p-2 bg-white/90 hover:bg-white text-blue-600 rounded-lg shadow-sm transition-colors">
                  <Edit2 size={18} />
                </button>
                <button onClick={() => handleDelete(combo.id)} className="p-2 bg-white/90 hover:bg-white text-red-600 rounded-lg shadow-sm transition-colors">
                  <Trash2 size={18} />
                </button>
              </div>
              {!combo.is_available && (
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                  <span className="bg-red-600 text-white px-4 py-1 rounded-full font-bold text-sm uppercase">Hết hàng</span>
                </div>
              )}
            </div>
            <div className="p-5 flex-1 flex flex-col">
              <div className="flex justify-between items-start mb-2">
                <h3 className="text-xl font-bold text-gray-900">{combo.name}</h3>
                <span className="text-lg font-bold text-baba-red">{combo.price.toLocaleString('en-US')}đ</span>
              </div>
              <p className="text-sm text-gray-500 mb-4 line-clamp-2">{combo.description}</p>
              
              <div className="mt-auto pt-4 border-t border-gray-100">
                <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Thành phần:</div>
                <div className="flex flex-wrap gap-2">
                  {combo.items.map((ci, idx) => {
                    const menuItem = menuItems.find(m => m.id === ci.menu_item_id);
                    return (
                      <span key={idx} className="bg-gray-100 text-gray-700 px-2 py-1 rounded-md text-xs font-medium">
                        {ci.quantity}x {menuItem?.name || 'Món đã xóa'}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-6 border-b border-gray-100">
              <h2 className="text-2xl font-display text-baba-dark">
                {isEditing ? 'Sửa Combo' : 'Tạo Combo Mới'}
              </h2>
              <button onClick={handleCancel} className="text-gray-400 hover:text-gray-600 transition-colors">
                <X size={24} />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Left: Basic Info */}
                <div className="space-y-6">
                  <div className="space-y-4">
                    <label className="block text-sm font-bold text-gray-700 uppercase tracking-wider">Thông tin cơ bản</label>
                    <div className="space-y-4">
                      <input
                        type="text"
                        placeholder="Tên Combo"
                        value={editForm.name || ''}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-baba-yellow outline-none"
                      />
                      <textarea
                        placeholder="Mô tả Combo"
                        value={editForm.description || ''}
                        onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                        className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-baba-yellow outline-none h-24 resize-none"
                      />
                      <div className="relative">
                        <input
                          type="number"
                          placeholder="Giá Combo"
                          value={editForm.price || ''}
                          onChange={(e) => setEditForm({ ...editForm, price: parseFloat(e.target.value) || 0 })}
                          className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-baba-yellow outline-none pr-12"
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 font-bold">đ</span>
                      </div>
                      <select
                        value={editForm.is_available ?? 1}
                        onChange={(e) => setEditForm({ ...editForm, is_available: parseInt(e.target.value) })}
                        className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-baba-yellow outline-none"
                      >
                        <option value={1}>Còn hàng</option>
                        <option value={0}>Hết hàng</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <label className="block text-sm font-bold text-gray-700 uppercase tracking-wider">Hình ảnh</label>
                    <div 
                      className="border-2 border-dashed border-gray-300 rounded-xl p-4 flex flex-col items-center justify-center gap-4 cursor-pointer hover:bg-gray-50 transition-colors h-48 relative group"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {editForm.image_url ? (
                        <img src={editForm.image_url || null} alt="Preview" className="w-full h-full object-cover rounded-lg" />
                      ) : (
                        <div className="text-gray-400 flex flex-col items-center gap-2">
                          <Upload size={32} />
                          <span className="text-sm font-medium">Tải ảnh lên</span>
                        </div>
                      )}
                    </div>
                    <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleImageUpload} />
                  </div>
                </div>

                {/* Right: Items Selection */}
                <div className="space-y-6">
                  <div className="space-y-4">
                    <label className="block text-sm font-bold text-gray-700 uppercase tracking-wider">Thành phần Combo</label>
                    
                    {/* Selected Items */}
                    <div className="space-y-2 max-h-64 overflow-y-auto p-2 bg-gray-50 rounded-xl border border-gray-100">
                      {(editForm.items || []).length === 0 ? (
                        <div className="text-center py-8 text-gray-400 italic text-sm">Chưa có món nào được chọn</div>
                      ) : (
                        (editForm.items || []).map((ci) => {
                          const item = menuItems.find(m => m.id === ci.menu_item_id);
                          return (
                            <div key={ci.menu_item_id} className="flex items-center justify-between bg-white p-3 rounded-lg shadow-sm border border-gray-100">
                              <div className="flex items-center gap-3">
                                <img src={item?.image_url || null} alt="" className="w-10 h-10 rounded object-cover" />
                                <div>
                                  <div className="font-bold text-sm">{item?.name}</div>
                                  <div className="text-xs text-gray-500">{item?.category}</div>
                                </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <div className="flex items-center gap-2 bg-gray-100 rounded-lg px-2 py-1">
                                  <button onClick={() => updateItemQuantity(ci.menu_item_id, -1)} className="text-gray-500 hover:text-baba-red">-</button>
                                  <span className="text-sm font-bold w-4 text-center">{ci.quantity}</span>
                                  <button onClick={() => updateItemQuantity(ci.menu_item_id, 1)} className="text-gray-500 hover:text-baba-red">+</button>
                                </div>
                                <button onClick={() => removeComboItem(ci.menu_item_id)} className="text-red-500 hover:bg-red-50 p-1 rounded">
                                  <Trash2 size={16} />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Menu Selection */}
                    <div className="space-y-3">
                      <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Chọn món từ Menu</label>
                      <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto p-1">
                        {menuItems.filter(m => m.is_available).map(item => (
                          <button
                            key={item.id}
                            onClick={() => addComboItem(item.id)}
                            className="flex items-center gap-2 p-2 bg-white border border-gray-200 rounded-lg hover:border-baba-yellow hover:bg-baba-yellow/5 transition-all text-left group"
                          >
                            <img src={item.image_url || null} alt="" className="w-8 h-8 rounded object-cover" />
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-bold truncate group-hover:text-baba-red">{item.name}</div>
                              <div className="text-[10px] text-gray-500">{item.category}</div>
                            </div>
                            <Plus size={14} className="text-gray-300 group-hover:text-baba-red" />
                          </button>
                        ))}
                      </div>
                    </div>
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
                Lưu Combo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
