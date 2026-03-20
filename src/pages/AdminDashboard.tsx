import { useState, useEffect } from 'react';
import { Order } from '../types';
import { Clock, CheckCircle2, XCircle, ChefHat, ClipboardList, CheckSquare, User, Trash2 } from 'lucide-react';
import { clsx } from 'clsx';
import { apiFetch } from '../utils/api';

export default function AdminDashboard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [activeTab, setActiveTab] = useState<'active' | 'completed'>('active');
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | number | null>(null);
  const userRole = sessionStorage.getItem('admin_role') || 'staff';

  const fetchOrders = () => {
    if (isUpdating) return; // Don't fetch while updating to avoid race conditions
    apiFetch('/api/admin/orders')
      .then((res) => res.json())
      .then((data) => {
        // Sort oldest first (newest at bottom)
        const sortedData = [...data].sort((a, b) => 
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
        setOrders(sortedData);
      });
  };

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(fetchOrders, 10000); // Poll every 10s
    return () => clearInterval(interval);
  }, []);

  const updateStatus = async (id: string | number, status: string) => {
    setIsUpdating(true);
    // Optimistic update
    const previousOrders = [...orders];
    setOrders(currentOrders => 
      currentOrders.map(order => 
        String(order.id) === String(id) ? { ...order, status: status as any } : order
      )
    );

    try {
      const staff = sessionStorage.getItem('admin_username') || '';
      const res = await apiFetch(`/api/admin/orders/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, staff }),
      });
      
      if (!res.ok) {
        const data = await res.json();
        setErrorMessage(`Lỗi: ${data.error || 'Không thể cập nhật trạng thái'}`);
        setTimeout(() => setErrorMessage(''), 3000);
        setOrders(previousOrders); // Rollback
      } else {
        if (status === 'completed') {
          setSuccessMessage(`Đã hoàn thành đơn hàng #${id}`);
          setTimeout(() => setSuccessMessage(''), 3000);
        }
      }
      
      // Fetch fresh data after update
      apiFetch('/api/admin/orders')
        .then((res) => res.json())
        .then((data) => {
          const sortedData = [...data].sort((a, b) => 
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
          );
          setOrders(sortedData);
          setIsUpdating(false);
        });
    } catch (error) {
      console.error("Failed to update status", error);
      alert("Lỗi kết nối khi cập nhật trạng thái đơn hàng.");
      setOrders(previousOrders); // Rollback
      setIsUpdating(false);
    }
  };

  const deleteOrder = async (id: string | number) => {
    setIsUpdating(true);
    const previousOrders = [...orders];
    setOrders(currentOrders => currentOrders.filter(o => String(o.id) !== String(id)));
    setDeleteConfirmId(null);

    try {
      const res = await apiFetch(`/api/admin/orders/${id}`, {
        method: 'DELETE'
      });
      
      if (!res.ok) {
        const data = await res.json();
        setErrorMessage(`Lỗi: ${data.error || 'Không thể xóa đơn hàng'}`);
        setTimeout(() => setErrorMessage(''), 3000);
        setOrders(previousOrders); // Rollback
      } else {
        setSuccessMessage(`Đã xóa đơn hàng #${id}`);
        setTimeout(() => setSuccessMessage(''), 3000);
      }
      setIsUpdating(false);
    } catch (error) {
      console.error("Failed to delete order", error);
      setErrorMessage("Lỗi kết nối khi xóa đơn hàng.");
      setTimeout(() => setErrorMessage(''), 3000);
      setOrders(previousOrders); // Rollback
      setIsUpdating(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'preparing': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'completed': return 'bg-green-100 text-green-800 border-green-200';
      case 'cancelled': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending': return 'Chờ xử lý';
      case 'preparing': return 'Đang chuẩn bị';
      case 'completed': return 'Hoàn thành';
      case 'cancelled': return 'Đã hủy';
      default: return status;
    }
  };

  const filteredOrders = orders.filter(order => {
    if (activeTab === 'active') {
      return order.status === 'preparing';
    } else {
      return order.status === 'completed' || order.status === 'cancelled';
    }
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <h1 className="text-3xl font-display tracking-wide text-baba-dark uppercase">Quản Lý Đơn Hàng</h1>
        <div className="flex items-center gap-4">
          {successMessage && (
            <div className="bg-green-500 text-white px-4 py-1.5 rounded-full text-sm font-bold animate-in fade-in zoom-in shadow-lg flex items-center gap-2">
              <CheckCircle2 size={16} />
              {successMessage}
            </div>
          )}
          {errorMessage && (
            <div className="bg-red-500 text-white px-4 py-1.5 rounded-full text-sm font-bold animate-in fade-in zoom-in shadow-lg flex items-center gap-2">
              <XCircle size={16} />
              {errorMessage}
            </div>
          )}
          <button onClick={fetchOrders} className="text-sm text-baba-red font-medium hover:underline">
            Làm mới
          </button>
        </div>
      </div>

      <div className="flex gap-4 border-b border-gray-200">
        <button
          onClick={() => setActiveTab('active')}
          className={clsx(
            "pb-3 px-4 text-lg font-medium transition-colors relative",
            activeTab === 'active' 
              ? "text-baba-red" 
              : "text-gray-500 hover:text-gray-700"
          )}
        >
          <div className="flex items-center gap-2">
            <ClipboardList size={20} />
            Đơn hàng
          </div>
          {activeTab === 'active' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-baba-red" />
          )}
        </button>
        <button
          onClick={() => setActiveTab('completed')}
          className={clsx(
            "pb-3 px-4 text-lg font-medium transition-colors relative",
            activeTab === 'completed' 
              ? "text-baba-red" 
              : "text-gray-500 hover:text-gray-700"
          )}
        >
          <div className="flex items-center gap-2">
            <CheckSquare size={20} />
            Hoàn thành
          </div>
          {activeTab === 'completed' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-baba-red" />
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
        {filteredOrders.map((order) => (
          <div key={order.id} className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
            <div className={clsx("p-4 border-b flex justify-between items-center", getStatusColor(order.status))}>
              <div className="flex items-center gap-2 font-display tracking-wide text-xl">
                <span>ĐƠN #{order.id}</span>
              </div>
              <span className="text-xs font-bold uppercase tracking-wider px-2 py-1 rounded-full bg-white/50 shadow-sm">
                {getStatusText(order.status)}
              </span>
            </div>
            
              <div className="p-4 flex-1 overflow-y-auto">
                <div className="flex justify-between items-start mb-4">
                  <div className="text-sm text-gray-500 flex items-center gap-1">
                    <Clock size={14} />
                    {new Date(order.created_at).toLocaleString('vi-VN', { 
                      day: '2-digit', 
                      month: '2-digit', 
                      year: 'numeric', 
                      hour: '2-digit', 
                      minute: '2-digit' 
                    })}
                  </div>
                  {order.staff && (
                    <div className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-1 rounded flex items-center gap-1">
                      <User size={12} />
                      {order.staff}
                    </div>
                  )}
                </div>

              <ul className="space-y-4 mb-4">
                {order.items?.map((item, itemIndex) => (
                  <li key={`${item.id || itemIndex}-${itemIndex}`} className="text-sm border-b border-gray-50 pb-3 last:border-0">
                    <div className="flex justify-between font-bold text-gray-900 text-base">
                      <span>
                        {item.quantity}x {item.item_name} 
                      </span>
                      <span className="text-gray-500 font-normal">
                        {((item.price_at_time || 0) * item.quantity).toLocaleString('en-US')}đ
                      </span>
                    </div>

                    {/* Combo Details */}
                    {item.combo_details && item.combo_details.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {item.combo_details.map((detail, dIdx) => (
                          <span key={dIdx} className="bg-baba-yellow/10 text-baba-dark text-[10px] font-bold px-2 py-0.5 rounded-full border border-baba-yellow/20">
                            {detail}
                          </span>
                        ))}
                      </div>
                    )}
                    
                    {/* Toppings List */}
                    {item.selected_toppings && item.selected_toppings.length > 0 && (
                      <ul className="mt-1 ml-4 space-y-0.5">
                        {item.selected_toppings.map((topping, tIdx) => (
                          <li key={tIdx} className="text-gray-600 flex items-center gap-1">
                            <span className="text-gray-400">-</span>
                            <span>1x {topping.name}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {/* Item Notes */}
                    {item.item_notes && (
                      <div className="mt-2 ml-4 text-red-600 bg-red-50 px-2 py-1 rounded text-xs font-medium truncate" title={item.item_notes}>
                        ghi chú: {item.item_notes}
                      </div>
                    )}
                  </li>
                ))}
              </ul>

              {order.notes && (
                <div className="mt-4 p-3 bg-yellow-50 rounded-lg border border-yellow-100 text-sm">
                  <span className="font-bold text-yellow-800 block mb-1">Ghi chú đơn hàng:</span>
                  <span className="text-yellow-900">{order.notes}</span>
                </div>
              )}
            </div>

            <div className="p-4 bg-baba-light border-t flex justify-between items-center">
              <span className="font-bold text-lg text-baba-red">{order.total_amount.toLocaleString('en-US')}đ</span>
              <div className="flex gap-2">
                {userRole === 'admin' && (
                  <div className="flex items-center gap-1">
                    {deleteConfirmId === order.id ? (
                      <div className="flex items-center gap-1 animate-in slide-in-from-right-2">
                        <button
                          onClick={() => deleteOrder(order.id)}
                          className="px-3 py-1.5 bg-red-600 text-white text-xs font-bold rounded-lg hover:bg-red-700 transition-colors"
                        >
                          Xóa
                        </button>
                        <button
                          onClick={() => setDeleteConfirmId(null)}
                          className="px-3 py-1.5 bg-gray-200 text-gray-700 text-xs font-bold rounded-lg hover:bg-gray-300 transition-colors"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setDeleteConfirmId(order.id)}
                        className="p-2 bg-gray-100 text-gray-500 hover:bg-red-100 hover:text-red-600 rounded-lg transition-colors"
                        title="Xóa đơn hàng"
                      >
                        <Trash2 size={20} />
                      </button>
                    )}
                  </div>
                )}
                {order.status === 'preparing' && (
                  <button
                    onClick={() => updateStatus(order.id, 'completed')}
                    className="p-2 bg-green-100 text-green-700 hover:bg-green-200 rounded-lg transition-colors flex items-center gap-2 px-4"
                    title="Đánh dấu hoàn thành"
                  >
                    <CheckCircle2 size={20} />
                    <span className="font-medium">Hoàn thành</span>
                  </button>
                )}
                {order.status !== 'completed' && order.status !== 'cancelled' && (
                  <button
                    onClick={() => updateStatus(order.id, 'cancelled')}
                    className="p-2 bg-red-100 text-red-700 hover:bg-red-200 rounded-lg transition-colors"
                    title="Hủy đơn"
                  >
                    <XCircle size={20} />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
        {filteredOrders.length === 0 && (
          <div className="col-span-full py-12 text-center text-gray-500 bg-white rounded-2xl border border-dashed border-gray-300">
            {activeTab === 'active' ? (
              <>
                <ChefHat size={48} className="mx-auto mb-4 opacity-20" />
                <p className="text-lg font-medium">Chưa có đơn hàng nào đang chuẩn bị.</p>
                <p className="text-sm">Đang chờ khách hàng đặt món...</p>
              </>
            ) : (
              <>
                <CheckSquare size={48} className="mx-auto mb-4 opacity-20" />
                <p className="text-lg font-medium">Chưa có đơn hàng nào hoàn thành.</p>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
