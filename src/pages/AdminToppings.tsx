import React, { useState, useEffect } from 'react';
import { Topping } from '../types';
import { Plus, Edit2, Trash2, Check, X, Save, Info } from 'lucide-react';
import { apiFetch } from '../utils/api';

export default function AdminToppings() {
  const [toppings, setToppings] = useState<Topping[]>([]);
  const [isEditing, setIsEditing] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<Partial<Topping>>({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [sauceNote, setSauceNote] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [noteMessage, setNoteMessage] = useState({ type: '', text: '' });

  const fetchToppings = () => {
    apiFetch('/api/admin/toppings')
      .then((res) => res.json())
      .then((data) => setToppings(data));
  };

  const fetchSettings = () => {
    apiFetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        if (data.sauce_note) setSauceNote(data.sauce_note);
      });
  };

  useEffect(() => {
    fetchToppings();
    fetchSettings();
  }, []);

  const handleEdit = (item: Topping) => {
    setIsEditing(item.id);
    setEditForm(item);
    setIsModalOpen(true);
  };

  const handleAdd = () => {
    setIsEditing(null);
    setEditForm({ is_available: 1, category: 'Topping', price: 0 });
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (isEditing) {
      await apiFetch(`/api/admin/toppings/${isEditing}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });
    } else {
      await apiFetch('/api/admin/toppings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });
    }
    setIsModalOpen(false);
    setIsEditing(null);
    setEditForm({});
    fetchToppings();
  };

  const handleDelete = async (id: number) => {
    await apiFetch(`/api/admin/toppings/${id}`, { method: 'DELETE' });
    fetchToppings();
  };

  const handleCancel = () => {
    setIsModalOpen(false);
    setIsEditing(null);
    setEditForm({});
  };

  const handleSaveNote = async () => {
    setIsSavingNote(true);
    setNoteMessage({ type: '', text: '' });
    try {
      await apiFetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'sauce_note', value: sauceNote }),
      });
      setNoteMessage({ type: 'success', text: 'Đã lưu ghi chú chung cho phần sốt!' });
      setTimeout(() => setNoteMessage({ type: '', text: '' }), 3000);
    } catch (error) {
      setNoteMessage({ type: 'error', text: 'Lỗi khi lưu ghi chú.' });
    } finally {
      setIsSavingNote(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-display tracking-wide text-baba-dark uppercase">Quản Lý Topping & Sốt</h1>
        <button
          onClick={handleAdd}
          className="bg-baba-red hover:bg-red-800 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors shadow-sm"
        >
          <Plus size={20} />
          Thêm Topping
        </button>
      </div>

      {/* Ghi chú chung cho phần sốt */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden p-6">
        <div className="flex items-center gap-2 mb-4">
          <Info size={20} className="text-baba-red" />
          <h2 className="text-xl font-display text-baba-dark">Ghi Chú Chung Phần Sốt</h2>
        </div>
        <p className="text-sm text-gray-500 mb-4">
          Ghi chú này sẽ hiển thị ngay dưới tiêu đề "CHỌN SỐT" trong menu của khách hàng.
        </p>
        <div className="flex gap-4 items-start">
          <div className="flex-1">
            <input
              type="text"
              value={sauceNote}
              onChange={(e) => setSauceNote(e.target.value)}
              placeholder="VD: Chọn loại sốt"
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-baba-red focus:border-transparent outline-none transition-all"
            />
            {noteMessage.text && (
              <p className={`text-sm mt-2 ${noteMessage.type === 'success' ? 'text-green-600' : 'text-red-600'}`}>
                {noteMessage.text}
              </p>
            )}
          </div>
          <button
            onClick={handleSaveNote}
            disabled={isSavingNote}
            className="bg-baba-dark hover:bg-black text-white px-6 py-3 rounded-xl font-medium flex items-center gap-2 transition-colors shadow-sm disabled:opacity-50"
          >
            <Save size={20} />
            {isSavingNote ? 'Đang lưu...' : 'Lưu Ghi Chú'}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="p-4 font-semibold text-gray-600">Tên Topping/Sốt</th>
                <th className="p-4 font-semibold text-gray-600">Ghi chú</th>
                <th className="p-4 font-semibold text-gray-600">Danh mục</th>
                <th className="p-4 font-semibold text-gray-600">Giá</th>
                <th className="p-4 font-semibold text-gray-600">Trạng thái</th>
                <th className="p-4 font-semibold text-gray-600 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {toppings.map((item, index) => (
                <tr key={`${item.id}-${index}`} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                  <td className="p-4 font-bold text-gray-900">{item.name}</td>
                  <td className="p-4 text-gray-500 text-sm">{item.description || '-'}</td>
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
              {toppings.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500">Chưa có topping nào.</td>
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
                {isEditing ? 'Sửa Topping' : 'Thêm Topping Mới'}
              </h2>
              <button onClick={handleCancel} className="text-gray-400 hover:text-gray-600 transition-colors">
                <X size={24} />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tên Topping/Sốt</label>
                <input
                  type="text"
                  value={editForm.name || ''}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm font-medium focus:ring-2 focus:ring-baba-yellow focus:border-transparent outline-none"
                  placeholder="VD: Thêm Phô Mai"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Ghi chú (Tùy chọn)</label>
                <input
                  type="text"
                  value={editForm.description || ''}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm font-medium focus:ring-2 focus:ring-baba-yellow focus:border-transparent outline-none"
                  placeholder="VD: Cay nhẹ, Ít béo..."
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Danh mục</label>
                <select
                  value={editForm.category || 'Topping'}
                  onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-baba-yellow focus:border-transparent outline-none"
                >
                  <option value="Topping">Topping</option>
                  <option value="Sauce">Sốt</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Giá (VNĐ)</label>
                <div className="relative">
                  <input
                    type="number"
                    step="1000"
                    value={isNaN(editForm.price as number) ? '' : (editForm.price ?? '')}
                    onChange={(e) => setEditForm({ ...editForm, price: e.target.value === '' ? undefined : parseFloat(e.target.value) })}
                    className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-baba-yellow focus:border-transparent outline-none pr-12"
                    placeholder="VD: 10000"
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
