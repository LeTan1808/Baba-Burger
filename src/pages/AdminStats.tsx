import { useState, useEffect } from 'react';
import { DollarSign, ShoppingBag, TrendingUp } from 'lucide-react';
import { apiFetch } from '../utils/api';

interface Stats {
  today_sales: {
    total_sales: number;
    total_orders: number;
  };
  popular_items: {
    name: string;
    total_sold: number;
  }[];
}

export default function AdminStats() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    apiFetch('/api/admin/stats')
      .then((res) => res.json())
      .then((data) => setStats(data));
  }, []);

  if (!stats) return <div className="p-8 text-center text-gray-500">Đang tải thống kê...</div>;

  const totalSales = stats.today_sales.total_sales || 0;
  const totalOrders = stats.today_sales.total_orders || 0;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-display tracking-wide text-baba-dark uppercase">Thống Kê Hôm Nay</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Total Sales Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 flex items-center gap-6">
          <div className="bg-green-100 text-green-600 p-4 rounded-2xl">
            <DollarSign size={32} />
          </div>
          <div>
            <p className="text-gray-500 font-medium">Tổng Doanh Thu</p>
            <h2 className="text-4xl font-bold text-gray-900">{totalSales.toLocaleString('en-US')} VNĐ</h2>
          </div>
        </div>

        {/* Total Orders Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 flex items-center gap-6">
          <div className="bg-blue-100 text-blue-600 p-4 rounded-2xl">
            <ShoppingBag size={32} />
          </div>
          <div>
            <p className="text-gray-500 font-medium">Tổng Đơn Hàng</p>
            <h2 className="text-4xl font-bold text-gray-900">{totalOrders}</h2>
          </div>
        </div>
      </div>

      {/* Popular Items */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
        <h3 className="text-2xl font-display tracking-wide text-baba-dark mb-6 flex items-center gap-2 uppercase">
          <TrendingUp className="text-baba-red" />
          Món Bán Chạy Hôm Nay
        </h3>
        
        {stats.popular_items.length > 0 ? (
          <div className="space-y-4">
            {stats.popular_items.map((item, index) => (
              <div key={index} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                <div className="flex items-center gap-4">
                  <div className="bg-baba-yellow/20 text-baba-dark font-bold w-8 h-8 rounded-full flex items-center justify-center">
                    {index + 1}
                  </div>
                  <span className="font-bold text-gray-800">{item.name}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <span className="font-bold text-gray-900">{item.total_sold}</span>
                  <span className="text-sm">phần</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">
            Chưa có món nào được bán hôm nay.
          </div>
        )}
      </div>
    </div>
  );
}
