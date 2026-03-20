import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MenuItem, Topping, Combo } from '../types';
import { ShoppingCart, Plus, Minus, X, Check, FileText, Settings, ChevronRight, User, Clock, ChefHat, Bell, Layers } from 'lucide-react';
import { clsx } from 'clsx';
import { apiFetch } from '../utils/api';
import { GoogleGenAI, Modality } from "@google/genai";
import { motion, AnimatePresence } from 'motion/react';

interface CartItem extends MenuItem {
  quantity: number;
  item_notes: string;
  selected_toppings: Topping[];
  combo_details?: string[];
}

export default function CustomerMenu() {
  const navigate = useNavigate();
  const [customerName, setCustomerName] = useState('');
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [combos, setCombos] = useState<Combo[]>([]);
  const [toppings, setToppings] = useState<Topping[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [orderNotes, setOrderNotes] = useState('');
  const [isOrdering, setIsOrdering] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [currentOrderId, setCurrentOrderId] = useState<string | null>(null);
  const [orderStatus, setOrderStatus] = useState<string>('preparing');
  const [logoUrl, setLogoUrl] = useState('/logo.png');
  const announcedRef = useRef<boolean>(false);
  const [storeName, setStoreName] = useState('BABA BURGER');
  const [storeAddress, setStoreAddress] = useState('');
  const [storePhone, setStorePhone] = useState('');
  const [sauceNote, setSauceNote] = useState('');
  const [comboInterval, setComboInterval] = useState(7);
  const [logoError, setLogoError] = useState(false);
  const [currentComboIndex, setCurrentComboIndex] = useState(0);
  const availableCombos = combos.filter(c => c.is_available);

  useEffect(() => {
    if (availableCombos.length <= 1) return;
    
    const timer = setInterval(() => {
      setCurrentComboIndex((prev) => (prev + 1) % availableCombos.length);
    }, comboInterval * 1000);

    return () => clearInterval(timer);
  }, [availableCombos.length, comboInterval]);

  // Modal state for item configuration
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [configToppings, setConfigToppings] = useState<Topping[]>([]);
  const [configNotes, setConfigNotes] = useState('');
  const [configQuantity, setConfigQuantity] = useState(1);

  useEffect(() => {
    setLogoError(false);
  }, [logoUrl]);

  useEffect(() => {
    const name = localStorage.getItem('customer_name');
    if (!name) {
      navigate('/');
      return;
    }
    setCustomerName(name);

    apiFetch('/api/menu')
      .then((res) => res.json())
      .then((data) => {
        setMenu(data);
      });

    apiFetch('/api/combos')
      .then((res) => res.json())
      .then((data) => {
        setCombos(data);
      });

    apiFetch('/api/toppings')
      .then((res) => res.json())
      .then((data) => {
        setToppings(data);
      });

    apiFetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        if (data.logo_url) setLogoUrl(data.logo_url);
        if (data.store_name) setStoreName(data.store_name);
        if (data.store_address) setStoreAddress(data.store_address);
        if (data.store_phone) setStorePhone(data.store_phone);
        if (data.sauce_note) setSauceNote(data.sauce_note);
        if (data.combo_interval) setComboInterval(Number(data.combo_interval));
      })
      .catch(err => console.error("Failed to load settings", err));
  }, []);

  const openConfigModal = (item: MenuItem) => {
    setSelectedItem(item);
    setConfigToppings([]);
    setConfigNotes('');
    setConfigQuantity(1);
  };

  const toggleTopping = (topping: Topping) => {
    setConfigToppings(prev => 
      prev.find(t => t.id === topping.id)
        ? prev.filter(t => t.id !== topping.id)
        : [...prev, topping]
    );
  };

  const addToCart = () => {
    if (!selectedItem) return;

    const totalPrice = selectedItem.price + configToppings.reduce((sum, t) => sum + t.price, 0);
    
    setCart((prev) => {
      // For items with toppings/notes, we treat them as unique entries if they differ
      // But for simplicity, let's just add as new item every time if it has toppings
      // or find exact match.
      const existingIndex = prev.findIndex(i => 
        i.id === selectedItem.id && 
        i.item_notes === configNotes && 
        JSON.stringify(i.selected_toppings) === JSON.stringify(configToppings)
      );

      if (existingIndex > -1) {
        const newCart = [...prev];
        newCart[existingIndex].quantity += configQuantity;
        return newCart;
      }

      return [...prev, { 
        ...selectedItem, 
        price: totalPrice, // Update price to include toppings for this cart entry
        quantity: configQuantity, 
        item_notes: configNotes,
        selected_toppings: configToppings,
        combo_details: (selectedItem as any).items?.map((ci: any) => {
          const mItem = menu.find(m => m.id === ci.menu_item_id);
          return `${ci.quantity}x ${mItem?.name || 'Món'}`;
        })
      }];
    });

    setSelectedItem(null);
  };

  const updateQuantity = (index: number, delta: number) => {
    setCart((prev) => {
      const newCart = [...prev];
      newCart[index].quantity = Math.max(0, newCart[index].quantity + delta);
      return newCart.filter(item => item.quantity > 0);
    });
  };

  const updateItemNotes = (index: number, notes: string) => {
    setCart((prev) => {
      const newCart = [...prev];
      newCart[index].item_notes = notes;
      return newCart;
    });
  };

  const totalAmount = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  useEffect(() => {
    if (!currentOrderId || orderStatus === 'completed') return;

    // Polling Google Sheets for status since Firebase is removed
    const pollStatus = async () => {
      try {
        const res = await apiFetch(`/api/orders/${currentOrderId}/status`);
        if (res.ok) {
          const data = await res.json();
          if (data.status !== orderStatus) {
            setOrderStatus(data.status);
            if (data.status === 'completed' && !announcedRef.current) {
              announcedRef.current = true;
              announceOrderReady(customerName);
            }
          }
        }
      } catch (err) {
        console.error("Status polling failed", err);
      }
    };

    const interval = setInterval(pollStatus, 5000); // Poll every 5s
    return () => clearInterval(interval);
  }, [currentOrderId, customerName, orderStatus]);

  const announceOrderReady = async (name: string) => {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = `Đọc to câu sau một cách thân thiện: Mời bạn ${name} đến quầy nhận đồ ăn.`;
      
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: prompt }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        const audio = new Audio(`data:audio/mp3;base64,${base64Audio}`);
        audio.play();
      }
    } catch (err) {
      console.error("TTS Error:", err);
    }
  };

  const placeOrder = async () => {
    if (cart.length === 0) return;
    setIsOrdering(true);
    try {
      const res = await apiFetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart.map((item) => ({
            menu_item_id: item.id,
            name: item.name,
            quantity: item.quantity,
            price: item.price,
            item_notes: item.item_notes,
            selected_toppings: item.selected_toppings,
            combo_details: item.combo_details,
          })),
          customerName: customerName,
          notes: orderNotes,
          total_amount: totalAmount,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setCart([]);
        setOrderNotes('');
        setIsCartOpen(false);
        setCurrentOrderId(data.orderId);
        setOrderStatus('preparing');
        announcedRef.current = false;
        setOrderSuccess(true);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsOrdering(false);
    }
  };

  // Group menu by category and ensure specific order
  const categories = Array.from(new Set([...menu.map((item) => item.category), ...(combos.length > 0 ? ['Combo'] : [])])).sort((a, b) => {
    const order = ['Combo', 'Burger', 'Ăn Vặt', 'Đồ Uống', 'Gà Rán'];
    const indexA = order.indexOf(a);
    const indexB = order.indexOf(b);
    
    if (indexA !== -1 && indexB !== -1) return indexA - indexB;
    if (indexA !== -1) return -1;
    if (indexB !== -1) return 1;
    return a.localeCompare(b);
  });

  const renderCartContent = (isMobile: boolean) => (
    <>
      <div className={clsx("p-4 border-b flex justify-between items-center bg-white", !isMobile && "rounded-t-2xl")}>
        <h2 className="text-2xl font-display tracking-wide text-baba-dark flex items-center gap-2 mt-1">
          <ShoppingCart size={24} className="text-baba-red" />
          GIỎ HÀNG
        </h2>
        {isMobile && (
          <button
            onClick={() => setIsCartOpen(false)}
            className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-200"
          >
            <X size={24} />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {cart.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-gray-400 space-y-4 py-12">
            <ShoppingCart size={48} className="opacity-20" />
            <p>Giỏ hàng trống</p>
          </div>
        ) : (
          cart.map((item, index) => (
            <div key={`${item.id}-${index}`} className="bg-white border rounded-xl p-4 shadow-sm">
              <div className="flex justify-between items-start">
                <div className="flex-1 min-w-0 mr-4">
                  <h3 className="font-bold text-baba-dark truncate">{item.name}</h3>
                  {item.selected_toppings && item.selected_toppings.length > 0 && (
                    <p className="text-[10px] text-gray-500 italic">
                      + {item.selected_toppings.map(t => t.name).join(', ')}
                    </p>
                  )}
                  <span className="text-baba-red font-bold text-sm">
                    {(item.price * item.quantity).toLocaleString('en-US')} VNĐ
                  </span>
                </div>
                <div className="flex items-center gap-3 bg-baba-light rounded-full px-2 py-1 border border-baba-yellow/30 flex-shrink-0">
                  <button
                    onClick={() => updateQuantity(index, -1)}
                    className="p-1 text-baba-dark hover:text-baba-red"
                  >
                    <Minus size={16} />
                  </button>
                  <span className="font-bold w-4 text-center text-baba-dark">{item.quantity}</span>
                  <button
                    onClick={() => updateQuantity(index, 1)}
                    className="p-1 text-baba-dark hover:text-baba-red"
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>
              <div className="mt-3 relative">
                <FileText size={14} className="absolute left-3 top-3 text-gray-400" />
                <input
                  type="text"
                  placeholder="Ghi chú (VD: không hành, thêm cay)"
                  value={item.item_notes}
                  onChange={(e) => updateItemNotes(index, e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-baba-yellow/50"
                />
              </div>
            </div>
          ))
        )}
      </div>

      {cart.length > 0 && (
        <div className={clsx("p-4 border-t bg-white space-y-4", !isMobile && "rounded-b-2xl")}>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Ghi chú đơn hàng (Không bắt buộc)
            </label>
            <textarea
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              placeholder="Ghi chú chung cho quán..."
              className="w-full p-3 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-baba-yellow/50 resize-none h-20"
            />
          </div>
          <div className="flex justify-between items-center text-xl font-display tracking-wide">
            <span className="text-baba-dark mt-1">TỔNG CỘNG</span>
            <span className="text-baba-red mt-1">{totalAmount.toLocaleString('en-US')} VNĐ</span>
          </div>
          <button
            onClick={placeOrder}
            disabled={isOrdering}
            className="w-full bg-baba-red hover:bg-red-800 text-white font-display text-xl tracking-wider py-4 rounded-xl transition-colors disabled:opacity-50 flex justify-center items-center gap-2 shadow-md"
          >
            {isOrdering ? 'ĐANG ĐẶT HÀNG...' : 'ĐẶT HÀNG NGAY'}
          </button>
        </div>
      )}
    </>
  );

  return (
    <div className="min-h-screen bg-baba-light pb-24 font-sans flex flex-col">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-20 border-b-4 border-baba-yellow">
        <div className="max-w-7xl mx-auto px-4 py-2 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
          <div className="flex items-center justify-between w-full sm:w-auto">
            <div className="flex items-center gap-3 min-w-0">
              {!logoError && logoUrl ? (
                <img 
                  src={logoUrl || null} 
                  alt="Baba Burger Logo" 
                  className="w-10 h-10 sm:w-12 sm:h-12 object-contain rounded-xl flex-shrink-0" 
                  onError={() => setLogoError(true)} 
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-10 h-10 bg-baba-red rounded-xl flex items-center justify-center text-white font-display text-xl pt-1 shadow-inner flex-shrink-0">BB</div>
              )}
              <h1 className="text-2xl sm:text-3xl font-display tracking-wide text-baba-red mt-1 truncate">
                {storeName.split(' ').map((word, i) => (
                  <span key={i} className={i === storeName.split(' ').length - 1 ? "text-baba-yellow" : ""}>
                    {word}{i < storeName.split(' ').length - 1 ? ' ' : ''}
                  </span>
                ))}
              </h1>
            </div>
            <button
              onClick={() => setIsCartOpen(true)}
              className="lg:hidden relative p-2 text-baba-dark hover:text-baba-red transition-colors flex-shrink-0"
            >
              <ShoppingCart size={28} />
              {cart.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-baba-red text-white text-[10px] font-bold rounded-full h-5 w-5 flex items-center justify-center border-2 border-white">
                  {cart.reduce((sum, item) => sum + item.quantity, 0)}
                </span>
              )}
            </button>
          </div>
          
          <div className="flex items-center gap-2 bg-gray-50 px-3 py-1.5 rounded-full border border-gray-100 self-start sm:self-auto">
            <div className="w-6 h-6 bg-baba-yellow rounded-full flex items-center justify-center text-baba-dark">
              <User size={14} />
            </div>
            <span className="text-sm font-bold text-gray-700 truncate max-w-[150px]">
              Chào, {customerName}
            </span>
            <button 
              onClick={() => {
                localStorage.removeItem('customer_name');
                navigate('/');
              }}
              className="text-[10px] text-gray-400 hover:text-baba-red font-bold uppercase ml-1"
            >
              Đổi tên
            </button>
          </div>
        </div>
      </header>

      {/* Success & Status Modal */}
      <AnimatePresence>
        {orderSuccess && (
          <div className="fixed inset-0 bg-black/80 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-md rounded-3xl overflow-hidden shadow-2xl flex flex-col items-center text-center p-8 space-y-6"
            >
              <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center shadow-inner">
                <Check size={48} className="stroke-[3]" />
              </div>
              
              <div className="space-y-2">
                <h2 className="text-3xl font-display text-baba-dark">CẢM ƠN QUÝ KHÁCH!</h2>
                <p className="text-gray-500">Đơn hàng <span className="font-bold text-baba-red">#{currentOrderId}</span> của bạn đã được tiếp nhận.</p>
              </div>

              <div className="w-full bg-gray-50 rounded-2xl p-6 border border-gray-100 space-y-4">
                <div className="flex items-center justify-center gap-3">
                  {orderStatus === 'preparing' ? (
                    <>
                      <div className="relative">
                        <ChefHat size={32} className="text-baba-red animate-pulse" />
                        <div className="absolute -top-1 -right-1 w-3 h-3 bg-baba-yellow rounded-full animate-ping" />
                      </div>
                      <span className="text-xl font-bold text-baba-dark">Món đang được chuẩn bị...</span>
                    </>
                  ) : orderStatus === 'completed' ? (
                    <>
                      <Bell size={32} className="text-green-600 animate-bounce" />
                      <span className="text-xl font-bold text-green-600">MÓN ĐÃ XONG! MỜI BẠN NHẬN MÓN</span>
                    </>
                  ) : (
                    <span className="text-xl font-bold text-gray-400">Trạng thái: {orderStatus}</span>
                  )}
                </div>
                
                <p className="text-sm text-gray-400 italic">
                  {orderStatus === 'preparing' 
                    ? "Vui lòng đợi trong giây lát, chúng tôi sẽ thông báo khi món ăn sẵn sàng."
                    : "Vui lòng đến quầy nhận đồ ăn. Chúc bạn ngon miệng!"}
                </p>
              </div>

              <button
                onClick={() => setOrderSuccess(false)}
                className="w-full py-4 bg-baba-dark text-white rounded-2xl font-display text-xl tracking-wider hover:bg-black transition-colors shadow-lg"
              >
                ĐÓNG
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 max-w-7xl mx-auto w-full flex flex-col lg:flex-row gap-6 p-4 lg:py-8">
        {/* Menu List */}
        <main className="flex-1 space-y-12">
          {menu.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-gray-400">
              <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <ShoppingCart size={40} className="opacity-20" />
              </div>
              <p className="text-lg font-medium">Đang tải thực đơn hoặc thực đơn trống...</p>
              <button 
                onClick={() => window.location.reload()}
                className="mt-4 text-baba-red hover:underline font-bold"
              >
                Thử tải lại trang
              </button>
            </div>
          ) : categories.map((category, catIndex) => (
            <section key={`${category}-${catIndex}`} className="scroll-mt-24">
              <h2 className="text-2xl sm:text-3xl font-display tracking-wide text-baba-dark mb-6 border-b-2 border-baba-yellow pb-2 inline-block uppercase">
                {category}
              </h2>

              
              {category === 'Combo' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {availableCombos.map((combo) => (
                    <div
                      key={combo.id}
                      onClick={() => openConfigModal({ ...combo, category: 'Combo' } as any)}
                      className="bg-gradient-to-br from-[#fffdf0] to-[#fff5f5] rounded-2xl shadow-sm border-2 border-baba-yellow/50 overflow-hidden flex flex-row transition-all relative min-h-[110px] sm:min-h-[140px] hover:shadow-md cursor-pointer active:scale-[0.98] hover:border-baba-yellow"
                    >
                      <div className="absolute top-0 left-0 bg-baba-red text-white text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-br-lg z-10 uppercase tracking-wider">
                        Combo
                      </div>
                      <div className="w-24 sm:w-32 md:w-40 flex-shrink-0 relative">
                        <img
                          src={combo.image_url || 'https://picsum.photos/seed/combo/400/300'}
                          alt={combo.name}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                          loading="lazy"
                        />
                      </div>
                      <div className="p-3 sm:p-4 flex flex-col flex-1 min-w-0 justify-between gap-1 sm:gap-2">
                        <div className="min-w-0">
                          <h3 className="font-bold text-base sm:text-lg text-baba-dark truncate leading-tight mt-1">{combo.name}</h3>
                          <p className="text-[11px] sm:text-sm text-gray-600 mt-0.5 sm:mt-1 line-clamp-2 leading-tight">
                            {combo.description}
                          </p>
                          <div className="flex flex-wrap gap-1 mt-1.5 sm:mt-2">
                            {combo.items.map((ci, idx) => {
                              const menuItem = menu.find(m => m.id === ci.menu_item_id);
                              return (
                                <span key={idx} className="bg-white/60 text-baba-dark text-[9px] sm:text-[10px] font-medium px-1.5 py-0.5 rounded border border-baba-yellow/30 whitespace-nowrap">
                                  {ci.quantity}x {menuItem?.name || 'Món'}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                        <div className="flex justify-between items-center mt-2">
                          <span className="text-baba-red font-bold text-sm sm:text-base">
                            {combo.price.toLocaleString('en-US')}đ
                          </span>
                          <div className="bg-baba-yellow rounded-full p-1.5 text-baba-dark shadow-sm">
                            <Plus size={16} />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {menu
                    .filter((item) => item.category === category)
                    .map((item, itemIndex) => {
                      const isOutOfStock = !item.is_available;
                      
                      return (
                      <div
                        key={`${item.id}-${itemIndex}`}
                        onClick={() => !isOutOfStock && openConfigModal(item)}
                        className={clsx(
                          "bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-row transition-all relative min-h-[110px] sm:min-h-[140px]",
                          isOutOfStock 
                            ? "opacity-60 grayscale-[0.5]" 
                            : "hover:shadow-md cursor-pointer active:scale-[0.98] hover:border-baba-yellow/50"
                        )}
                      >
                        <div className="w-24 sm:w-32 md:w-40 flex-shrink-0 relative">
                          <img
                            src={item.image_url || 'https://picsum.photos/seed/burger/400/300'}
                            alt={item.name}
                            className="w-full h-full object-cover transition-transform group-hover:scale-110"
                            referrerPolicy="no-referrer"
                            loading="lazy"
                          />
                          {isOutOfStock && (
                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                              <span className="bg-red-600 text-white px-2 py-1 rounded-full font-bold text-[10px] sm:text-xs transform -rotate-12 border-2 border-white shadow-lg whitespace-nowrap">
                                HẾT HÀNG
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="p-3 sm:p-4 flex flex-col flex-1 min-w-0 justify-between gap-1 sm:gap-2">
                          <div className="min-w-0">
                            <h3 className="font-bold text-base sm:text-lg text-baba-dark truncate leading-tight">{item.name}</h3>
                            <p className="text-[11px] sm:text-sm text-gray-500 mt-0.5 sm:mt-1 line-clamp-2 sm:line-clamp-3 leading-tight sm:leading-relaxed">
                              {item.description || "Món ăn ngon miệng từ Baba Burger"}
                            </p>
                          </div>
                          <div className="mt-auto flex items-center justify-between gap-2 pt-1 sm:pt-2">
                            <span className={clsx("font-bold text-sm sm:text-xl whitespace-nowrap", isOutOfStock ? "text-gray-500" : "text-baba-red")}>
                              {item.price.toLocaleString('en-US')} VNĐ
                            </span>
                            <div
                              className={clsx(
                                "p-1.5 sm:p-2.5 rounded-full transition-all shadow-sm",
                                isOutOfStock 
                                  ? "bg-gray-200 text-gray-400" 
                                  : "bg-baba-yellow text-baba-dark group-hover:bg-baba-dark group-hover:text-baba-yellow"
                              )}
                            >
                              <Plus size={18} className="sm:w-5 sm:h-5 stroke-[3]" />
                            </div>
                          </div>
                        </div>
                      </div>
                    )})}
                </div>
              )}
            </section>
          ))}
        </main>

        {/* Desktop Cart Sidebar */}
        <aside className="hidden lg:block w-96 flex-shrink-0">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 sticky top-24 flex flex-col" style={{ maxHeight: 'calc(100vh - 8rem)' }}>
            {renderCartContent(false)}
          </div>
        </aside>
      </div>

      {/* Mobile Cart Drawer */}
      <div
        className={clsx(
          'lg:hidden fixed inset-0 bg-black/50 z-40 transition-opacity',
          isCartOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}
        onClick={() => setIsCartOpen(false)}
      />
      <div
        className={clsx(
          'lg:hidden fixed top-0 right-0 h-full w-full max-w-md bg-white shadow-2xl z-50 transform transition-transform duration-300 flex flex-col',
          isCartOpen ? 'translate-x-0' : 'translate-x-full'
        )}
      >
        {renderCartContent(true)}
      </div>

      {/* Mobile Bottom Cart Bar */}
      {cart.length > 0 && !isCartOpen && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t-4 border-baba-yellow p-4 shadow-[0_-4px_10px_-1px_rgba(0,0,0,0.1)] z-30">
          <button
            onClick={() => setIsCartOpen(true)}
            className="w-full bg-baba-red text-white rounded-xl py-3 px-4 flex justify-between items-center font-display tracking-wider text-lg shadow-md"
          >
            <div className="flex items-center gap-2">
              <span className="bg-black/20 px-3 py-1 rounded-lg text-sm mt-1">
                {cart.reduce((sum, item) => sum + item.quantity, 0)} MÓN
              </span>
            </div>
            <span className="mt-1">XEM GIỎ HÀNG • {totalAmount.toLocaleString('en-US')} VNĐ</span>
          </button>
        </div>
      )}

      {/* Footer */}
      <footer className="mt-auto py-12 text-center space-y-4">
        {(storeAddress || storePhone) && (
          <div className="text-gray-500 text-sm space-y-1">
            {storeAddress && <p>{storeAddress}</p>}
            {storePhone && <p>Hotline: {storePhone}</p>}
          </div>
        )}
      </footer>

      {/* Item Config Modal */}
      {selectedItem && (
        <div className="fixed inset-0 bg-black/60 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
          <div 
            className="absolute inset-0" 
            onClick={() => setSelectedItem(null)}
          />
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col relative z-10 max-h-[90vh] animate-in slide-in-from-bottom duration-300">
            {/* Modal Header */}
            <div className="p-4 border-b flex justify-between items-center sticky top-0 bg-white rounded-t-3xl z-10">
              <h3 className="text-xl font-display text-baba-dark truncate pr-8 mt-1">TÙY CHỈNH MÓN ĂN</h3>
              <button 
                onClick={() => setSelectedItem(null)}
                className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors"
              >
                <X size={24} />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 p-6 space-y-8">
              {/* Item Info */}
              <div className="flex gap-4">
                <img 
                  src={selectedItem.image_url || 'https://picsum.photos/seed/burger/400/300'} 
                  alt={selectedItem.name}
                  className="w-24 h-24 object-cover rounded-2xl shadow-sm"
                />
                <div className="flex-1 min-w-0">
                  <h4 className="text-xl font-bold text-baba-dark leading-tight">{selectedItem.name}</h4>
                  {/* Handle old string-based combo items */}
                  {selectedItem.combo_items && selectedItem.combo_items.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {selectedItem.combo_items.map((ci, idx) => (
                        <span key={idx} className="bg-baba-yellow/10 text-baba-dark text-[10px] font-bold px-2 py-0.5 rounded-full border border-baba-yellow/20">
                          {ci}
                        </span>
                      ))}
                    </div>
                  )}
                  {/* Handle new object-based combo items */}
                  {(selectedItem as any).items && (selectedItem as any).items.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(selectedItem as any).items.map((ci: any, idx: number) => {
                        const mItem = menu.find(m => m.id === ci.menu_item_id);
                        return (
                          <span key={idx} className="bg-baba-yellow/10 text-baba-dark text-[10px] font-bold px-2 py-0.5 rounded-full border border-baba-yellow/20">
                            {ci.quantity}x {mItem?.name || 'Món'}
                          </span>
                        );
                      })}
                    </div>
                  )}
                  <p className="text-sm text-gray-500 mt-2 line-clamp-2">{selectedItem.description}</p>
                  <p className="text-baba-red font-bold text-lg mt-2">{selectedItem.price.toLocaleString('en-US')} VNĐ</p>
                </div>
              </div>

              {/* Toppings & Sauces */}
              {((selectedItem.category.toLowerCase().includes('burger') || selectedItem.category.toLowerCase().includes('bánh')) || 
                ((selectedItem as any).items && (selectedItem as any).items.some((ci: any) => {
                  const mItem = menu.find(m => m.id === ci.menu_item_id);
                  return mItem?.category.toLowerCase().includes('burger') || mItem?.category.toLowerCase().includes('ăn vặt') || mItem?.category.toLowerCase().includes('gà rán');
                }))) && 
                (Array.from(new Set(toppings.map(t => t.category))) as string[]).map(category => {
                const catToppings = toppings.filter(t => t.category === category && t.is_available);
                if (catToppings.length === 0) return null;
                
                const isSauce = category.toLowerCase().includes('sauce') || category.toLowerCase().includes('sốt');
                
                return (
                  <div key={category} className="space-y-3">
                    <div className="border-b border-baba-yellow/30 pb-2">
                      <h5 className="font-display text-lg text-baba-dark flex items-center justify-between">
                        <span>{isSauce ? 'CHỌN SỐT' : (category.toUpperCase() === 'TOPPING' ? 'THÊM TOPPING' : category.toUpperCase())}</span>
                        {isSauce && <span className="text-xs text-baba-red bg-red-100 px-2 py-1 rounded-full font-sans tracking-normal">Bắt buộc</span>}
                      </h5>
                      {isSauce && sauceNote && (
                        <p className="text-sm text-gray-500 mt-1 italic truncate">{sauceNote}</p>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {catToppings.map(topping => {
                        const isSelected = configToppings.find(t => t.id === topping.id);
                        return (
                          <button
                            key={topping.id}
                            onClick={() => toggleTopping(topping)}
                            className={clsx(
                              "flex justify-between items-center p-4 rounded-2xl border-2 transition-all text-left",
                              isSelected 
                                ? "border-baba-red bg-red-50 text-baba-red shadow-sm" 
                                : "border-gray-100 bg-gray-50 text-gray-600 hover:border-gray-200"
                            )}
                          >
                            <div className="flex items-center gap-3">
                              <div className={clsx(
                                "w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors shrink-0",
                                isSelected ? "bg-baba-red border-baba-red" : "border-gray-300 bg-white"
                              )}>
                                {isSelected && <Check size={14} className="text-white stroke-[4]" />}
                              </div>
                              <div>
                                <span className="font-bold block">{topping.name}</span>
                                {topping.description && (
                                  <span className="text-xs text-gray-500 block mt-0.5">{topping.description}</span>
                                )}
                              </div>
                            </div>
                            <span className="font-medium shrink-0 ml-2">+{topping.price.toLocaleString('en-US')}đ</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Notes */}
              <div className="space-y-3">
                <h5 className="font-display text-lg text-baba-dark border-b border-baba-yellow/30 pb-1">GHI CHÚ THÊM</h5>
                <div className="relative">
                  <FileText size={18} className="absolute left-4 top-4 text-gray-400" />
                  <textarea
                    value={configNotes}
                    onChange={(e) => setConfigNotes(e.target.value)}
                    placeholder="VD: Không hành, ít cay, nhiều xà lách..."
                    className="w-full pl-12 pr-4 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-baba-yellow/50 resize-none h-24 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t bg-gray-50 rounded-b-3xl space-y-3">
              <div className="flex justify-center items-center gap-4">
                <button
                  onClick={() => setConfigQuantity(Math.max(1, configQuantity - 1))}
                  className="w-10 h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center text-baba-dark hover:bg-gray-50 hover:text-baba-red transition-colors shadow-sm"
                >
                  <Minus size={20} />
                </button>
                <span className="text-2xl font-display text-baba-dark w-10 text-center">{configQuantity}</span>
                <button
                  onClick={() => setConfigQuantity(configQuantity + 1)}
                  className="w-10 h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center text-baba-dark hover:bg-gray-50 hover:text-baba-red transition-colors shadow-sm"
                >
                  <Plus size={20} />
                </button>
              </div>
              <button
                onClick={addToCart}
                disabled={(((selectedItem.category.toLowerCase().includes('burger') || selectedItem.category.toLowerCase().includes('bánh')) || 
                           ((selectedItem as any).items && (selectedItem as any).items.some((ci: any) => {
                             const mItem = menu.find(m => m.id === ci.menu_item_id);
                             return mItem?.category.toLowerCase().includes('burger');
                           }))) && 
                          toppings.some(t => (t.category.toLowerCase().includes('sauce') || t.category.toLowerCase().includes('sốt')) && t.is_available) && 
                          !configToppings.some(t => t.category.toLowerCase().includes('sauce') || t.category.toLowerCase().includes('sốt')))}
                className="w-full bg-baba-red hover:bg-red-800 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-display text-lg tracking-wider py-3 rounded-2xl transition-all shadow-lg flex justify-between items-center px-6 active:scale-[0.98]"
              >
                <span className="mt-1">
                  {(selectedItem.category.toLowerCase().includes('burger') || selectedItem.category.toLowerCase().includes('bánh')) && 
                   toppings.some(t => (t.category.toLowerCase().includes('sauce') || t.category.toLowerCase().includes('sốt')) && t.is_available) && 
                   !configToppings.some(t => t.category.toLowerCase().includes('sauce') || t.category.toLowerCase().includes('sốt')) 
                    ? 'VUI LÒNG CHỌN SỐT' 
                    : 'THÊM VÀO GIỎ'}
                </span>
                <span className="mt-1">
                  {((selectedItem.price + configToppings.reduce((sum, t) => sum + t.price, 0)) * configQuantity).toLocaleString('en-US')} VNĐ
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
