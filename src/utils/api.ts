import { fetchFromSheets, setAppsScriptUrl, getAppsScriptUrl } from '../services/googleSheetsService';

// In-memory state for the mock backend
let state = {
  menuItems: [] as any[],
  toppings: [] as any[],
  accounts: [] as any[],
  combos: [] as any[],
  settings: {
    logo_url: '/logo.png',
    store_name: 'BABA BURGER',
    store_address: '123 Đường Burger, Quận 1, TP. HCM',
    store_phone: '090 123 4567',
    sauce_note: 'Chọn loại sốt',
    apps_script_url: getAppsScriptUrl()
  },
  orders: [] as any[],
  initialized: false
};

function saveStateToLocalStorage() {
  try {
    localStorage.setItem('baba_burger_orders', JSON.stringify(state.orders));
  } catch (e) {
    console.error("Failed to save orders to localStorage", e);
  }
}

function loadStateFromLocalStorage() {
  try {
    const saved = localStorage.getItem('baba_burger_orders');
    if (saved) {
      state.orders = JSON.parse(saved);
    }
  } catch (e) {
    console.error("Failed to load orders from localStorage", e);
  }
}


async function ensureInitialized() {
  if (state.initialized) return;
  loadStateFromLocalStorage();
  
  // Primary Source: Google Sheets
  try {
    const data = await fetchFromSheets('getMenu');
    if (data && data.error) {
      console.warn("Google Sheets Sync Warning:", data.error);
    } else if (data) {
      if (data.menuItems) state.menuItems = data.menuItems;
      if (data.toppings) state.toppings = data.toppings;
      if (data.accounts) state.accounts = data.accounts;
      if (data.combos) state.combos = data.combos;
      if (data.settings) {
        state.settings = { ...state.settings, ...data.settings };
        if (data.settings.apps_script_url) {
          setAppsScriptUrl(data.settings.apps_script_url);
        }
      }
      
      // Load orders to sync status
      if (data.orders) {
        const sheetsOrders = data.orders;
        const localOrders = state.orders;
        const merged = [...sheetsOrders];
        localOrders.forEach((lo: any) => {
          if (!merged.some(so => String(so.id) === String(lo.id))) {
            merged.push(lo);
          }
        });
        state.orders = merged.sort((a: any, b: any) => 
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
        saveStateToLocalStorage();
      }
    }
  } catch (e) {
    console.error("Critical error during Google Sheets initialization:", e);
  } finally {
    state.initialized = true;
  }
}
async function syncToSheets(force = false) {
  // Safeguard: Don't sync if we have no data and haven't successfully loaded from sheets
  // This prevents accidental wiping of sheets if the app starts with empty state
  if (!force && state.menuItems.length === 0 && state.toppings.length === 0 && state.combos.length === 0) {
    console.warn("SyncToSheets blocked: Local state is empty. Use 'Đẩy Thực Đơn' in Admin to force sync.");
    return { success: false, message: "State is empty" };
  }

  try {
    const result = await fetchFromSheets('syncMenu', {
      menuItems: state.menuItems,
      toppings: state.toppings,
      accounts: state.accounts,
      combos: state.combos,
      settings: state.settings
    });
    return result;
  } catch (e) {
    console.error("Failed to sync to Google Sheets", e);
    return { error: String(e) };
  }
}

async function syncAccountsToSheets() {
  try {
    console.log("Syncing accounts to sheets, state.accounts:", state.accounts);
    // We only send accounts to syncMenu. The Apps Script only clears and updates 
    // the Account sheet if data.accounts is present.
    const result = await fetchFromSheets('syncMenu', {
      accounts: state.accounts
    });
    console.log("Sync accounts result:", result);
    return result;
  } catch (e) {
    console.error("Failed to sync accounts to Google Sheets", e);
    return { error: String(e) };
  }
}

async function syncToFirestore() {
  // Logic removed as per user request to stop using Firebase
  console.log("Firebase sync disabled.");
}

export async function apiFetch(url: string, options: RequestInit = {}) {
  await ensureInitialized();
  
  const method = options.method || 'GET';
  let body = null;
  if (options.body && typeof options.body === 'string') {
    try {
      body = JSON.parse(options.body);
    } catch (e) {
      body = options.body;
    }
  } else {
    body = options.body;
  }

  // Mock response helper
  const jsonResponse = (data: any, status = 200) => {
    if (status === 401) {
      sessionStorage.removeItem('admin_token');
      window.location.hash = '#/admin/login';
    }
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => data,
      text: async () => JSON.stringify(data)
    } as Response;
  };

  // --- Auth Check ---
  const token = sessionStorage.getItem('admin_token');
  if (url.startsWith('/api/admin') && url !== '/api/auth/login' && !token) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  // --- Auth ---
  if (url === '/api/auth/login' && method === 'POST') {
    const { username, password } = body;
    
    // Helper to find user with trimmed strings
    const findUser = (accounts: any[]) => accounts.find(a => 
      String(a.username).trim() === String(username).trim() && 
      String(a.password).trim() === String(password).trim()
    );
    
    // Check local state first
    let user = findUser(state.accounts);
    let hasAdminAccount = state.accounts.some(a => String(a.username).trim() === 'admin');
    
    // If not found, try to fetch latest from Google Sheets to ensure we have the newest password
    if (!user) {
      try {
        const data = await fetchFromSheets('getMenu');
        if (data && data.accounts) {
          state.accounts = data.accounts; // Update local state
          user = findUser(state.accounts);
          hasAdminAccount = state.accounts.some(a => String(a.username).trim() === 'admin');
        }
      } catch (e) {
        console.error("Failed to fetch latest accounts during login", e);
      }
    }
    
    // Allow fallback admin account ONLY if no admin account exists in sheets
    if (user || (!hasAdminAccount && String(username).trim() === 'admin' && (String(password).trim() === '123' || String(password).trim() === 'admin123'))) {
      const role = user ? user.role : 'admin';
      sessionStorage.setItem('admin_token', 'mock-token');
      return jsonResponse({ token: 'mock-token', role });
    }
    return jsonResponse({ error: 'Sai tên đăng nhập hoặc mật khẩu' }, 401);
  }

  // --- Menu ---
  if (url === '/api/menu' || url === '/api/admin/menu') {
    if (method === 'GET') return jsonResponse(state.menuItems);
    if (method === 'POST') {
      // Fetch latest to avoid overwriting manual sheet changes
      const latest = await fetchFromSheets('getMenu');
      if (latest && latest.menuItems) state.menuItems = latest.menuItems;
      
      const newItem = { id: Date.now(), ...body };
      state.menuItems.push(newItem);
      
      await syncToSheets(true);
      return jsonResponse(newItem);
    }
  }

  if (url.startsWith('/api/admin/menu/') && method === 'PUT') {
    const id = parseInt(url.split('/').pop() || '0');
    
    // Fetch latest to avoid overwriting manual sheet changes
    const latest = await fetchFromSheets('getMenu');
    if (latest && latest.menuItems) state.menuItems = latest.menuItems;
    
    const index = state.menuItems.findIndex(i => i.id === id);
    if (index > -1) {
      state.menuItems[index] = { ...state.menuItems[index], ...body };
      await syncToSheets(true);
    }
    return jsonResponse({ success: true });
  }

  if (url.startsWith('/api/admin/menu/') && method === 'DELETE') {
    const id = parseInt(url.split('/').pop() || '0');
    
    // Fetch latest to avoid overwriting manual sheet changes
    const latest = await fetchFromSheets('getMenu');
    if (latest && latest.menuItems) state.menuItems = latest.menuItems;
    
    state.menuItems = state.menuItems.filter(i => i.id !== id);
    await syncToSheets(true);
    return jsonResponse({ success: true });
  }

  // --- Toppings ---
  if (url === '/api/toppings' || url === '/api/admin/toppings') {
    if (method === 'GET') return jsonResponse(state.toppings);
    if (method === 'POST') {
      // Fetch latest
      const latest = await fetchFromSheets('getMenu');
      if (latest && latest.toppings) state.toppings = latest.toppings;
      
      const newItem = { id: Date.now(), ...body };
      state.toppings.push(newItem);
      
      await syncToSheets(true);
      return jsonResponse(newItem);
    }
  }

  if (url.startsWith('/api/admin/toppings/') && method === 'PUT') {
    const id = parseInt(url.split('/').pop() || '0');
    
    // Fetch latest
    const latest = await fetchFromSheets('getMenu');
    if (latest && latest.toppings) state.toppings = latest.toppings;
    
    const index = state.toppings.findIndex(i => i.id === id);
    if (index > -1) {
      state.toppings[index] = { ...state.toppings[index], ...body };
      await syncToSheets(true);
    }
    return jsonResponse({ success: true });
  }

  if (url.startsWith('/api/admin/toppings/') && method === 'DELETE') {
    const id = parseInt(url.split('/').pop() || '0');
    
    // Fetch latest
    const latest = await fetchFromSheets('getMenu');
    if (latest && latest.toppings) state.toppings = latest.toppings;
    
    state.toppings = state.toppings.filter(i => i.id !== id);
    await syncToSheets(true);
    return jsonResponse({ success: true });
  }

  // --- Orders ---
  if (url === '/api/orders' && method === 'POST') {
    // Sequential ID based on current orders count
    const nextId = state.orders.length + 1;
    // Use customerName from body or fallback
    const customerName = body.customerName || 'Khách';
    const orderId = `ORD-${nextId}-${customerName}`;
    
    const orderData = {
      orderId,
      total_amount: body.total_amount,
      notes: body.notes,
      customerName: customerName,
      items: body.items.map((item: any, index: number) => {
        return {
          id: `${Date.now()}-${index}-${Math.floor(Math.random() * 1000)}`,
          item_name: item.name || item.menu_item_id,
          quantity: item.quantity,
          price_at_time: item.price,
          item_notes: item.item_notes || "",
          selected_toppings: item.selected_toppings || []
        };
      }),
      timestamp: new Date().toISOString()
    };
    
    // Save locally
    const newOrder = { ...orderData, id: orderData.orderId, status: 'preparing', created_at: orderData.timestamp };
    state.orders.push(newOrder); // Add to end (newest at bottom)
    saveStateToLocalStorage();

    // Firestore logic removed
    
    // Send to Google Sheets in background
    fetchFromSheets('saveOrder', orderData).then(res => {
      if (res && res.error) console.error("Failed to save order to Google Sheets:", res.error);
    });
    
    return jsonResponse({ success: true, orderId: orderData.orderId });
  }

  if (url === '/api/admin/orders' && method === 'GET') {
    return jsonResponse(state.orders);
  }

  if (url.startsWith('/api/admin/orders/') && url.endsWith('/status') && method === 'PUT') {
    const id = url.split('/')[4];
    const index = state.orders.findIndex(o => String(o.id) === String(id));
    if (index > -1) {
      state.orders[index].status = body.status;
      if (body.staff) {
        state.orders[index].staff = body.staff;
      }
      saveStateToLocalStorage();

      // Firestore logic removed
      
      // Sync to Google Sheets in background
      fetchFromSheets('updateOrderStatus', {
        orderId: id,
        status: body.status,
        staff: body.staff || ''
      }).then(res => {
        if (res && res.error) console.error("Failed to update order status in Google Sheets:", res.error);
      });
      
      return jsonResponse({ success: true });
    }
    return jsonResponse({ error: 'Order not found' }, 404);
  }

  if (url.startsWith('/api/admin/orders/') && method === 'DELETE') {
    const id = url.split('/').pop() || '';
    state.orders = state.orders.filter(o => String(o.id) !== String(id));
    saveStateToLocalStorage();
    
    // Sync to Google Sheets (we'll use syncOrders to refresh the whole sheet)
    fetchFromSheets('syncOrders', {
      orders: state.orders
    }).then(res => {
      if (res && res.error) console.error("Failed to sync orders after deletion:", res.error);
    });
    
    return jsonResponse({ success: true });
  }

  if (url === '/api/admin/stats' && method === 'GET') {
    const today = new Date().toISOString().split('T')[0];
    const todayOrders = state.orders.filter(o => 
      o.created_at.startsWith(today) && o.status !== 'cancelled'
    );
    
    const totalSales = todayOrders.reduce((sum, o) => sum + o.total_amount, 0);
    const totalOrdersCount = todayOrders.length;
    
    const itemCounts: Record<string, number> = {};
    todayOrders.forEach(o => {
      o.items?.forEach((item: any) => {
        const name = item.item_name || "Món không tên";
        itemCounts[name] = (itemCounts[name] || 0) + item.quantity;
      });
    });
    
    const popularItems = Object.entries(itemCounts)
      .map(([name, total_sold]) => ({ name, total_sold }))
      .sort((a, b) => b.total_sold - a.total_sold)
      .slice(0, 5);

    return jsonResponse({
      today_sales: { total_sales: totalSales, total_orders: totalOrdersCount },
      popular_items: popularItems
    });
  }

  // --- Combos ---
  if (url === '/api/combos' || url === '/api/admin/combos') {
    if (method === 'GET') return jsonResponse(state.combos);
    if (method === 'POST') {
      // Fetch latest
      const latest = await fetchFromSheets('getMenu');
      if (latest && latest.combos) state.combos = latest.combos;
      
      const newItem = { id: Date.now(), ...body };
      state.combos.push(newItem);
      await syncToSheets(true);
      return jsonResponse(newItem);
    }
  }

  if (url.startsWith('/api/admin/combos/') && method === 'PUT') {
    const id = parseInt(url.split('/').pop() || '0');
    
    // Fetch latest
    const latest = await fetchFromSheets('getMenu');
    if (latest && latest.combos) state.combos = latest.combos;
    
    const index = state.combos.findIndex(i => i.id === id);
    if (index > -1) {
      state.combos[index] = { ...state.combos[index], ...body };
      await syncToSheets(true);
    }
    return jsonResponse({ success: true });
  }

  if (url.startsWith('/api/admin/combos/') && method === 'DELETE') {
    const id = parseInt(url.split('/').pop() || '0');
    
    // Fetch latest
    const latest = await fetchFromSheets('getMenu');
    if (latest && latest.combos) state.combos = latest.combos;
    
    state.combos = state.combos.filter(i => i.id !== id);
    await syncToSheets(true);
    return jsonResponse({ success: true });
  }

  // --- Staff / Accounts ---
  if (url === '/api/admin/staff' && method === 'GET') {
    return jsonResponse(state.accounts);
  }

  if (url === '/api/admin/staff' && method === 'POST') {
    const { username, password, role } = body;
    // Check if username already exists
    if (state.accounts.some(a => a.username === username)) {
      return jsonResponse({ error: 'Tên đăng nhập đã tồn tại' }, 400);
    }
    const newAccount = { username, password, role: role || 'staff' };
    
    state.accounts.push(newAccount);
    
    const syncResult = await syncAccountsToSheets();
    if (syncResult && syncResult.error) {
      return jsonResponse({ ...newAccount, warning: `Chưa lưu lên Google Sheets: ${syncResult.error}` });
    }
    
    return jsonResponse(newAccount);
  }

  if (url.startsWith('/api/admin/staff/') && method === 'PUT') {
    const usernameToUpdate = decodeURIComponent(url.split('/').pop() || '');
    const { password, role } = body;
    const index = state.accounts.findIndex(a => a.username === usernameToUpdate);
    
    if (index > -1) {
      if (password) state.accounts[index].password = password;
      if (role && usernameToUpdate !== 'admin') state.accounts[index].role = role;
      
      const syncResult = await syncAccountsToSheets();
      if (syncResult && syncResult.error) {
        return jsonResponse({ success: true, warning: `Chưa lưu lên Google Sheets: ${syncResult.error}` });
      }
      return jsonResponse({ success: true });
    } else if (usernameToUpdate === 'admin') {
      // Create admin account if it doesn't exist yet
      state.accounts.push({ username: 'admin', password: password || 'admin123', role: 'admin' });
      
      const syncResult = await syncAccountsToSheets();
      if (syncResult && syncResult.error) {
        return jsonResponse({ success: true, warning: `Chưa lưu lên Google Sheets: ${syncResult.error}` });
      }
      return jsonResponse({ success: true });
    }
    return jsonResponse({ error: 'Không tìm thấy tài khoản' }, 404);
  }

  if (url.startsWith('/api/admin/staff/') && method === 'DELETE') {
    const usernameToDelete = decodeURIComponent(url.split('/').pop() || '');
    if (usernameToDelete === 'admin') {
      return jsonResponse({ error: 'Không thể xóa tài khoản admin mặc định' }, 400);
    }
    
    state.accounts = state.accounts.filter(a => a.username !== usernameToDelete);
    saveStateToLocalStorage();
    
    // Sync to Google Sheets
    fetchFromSheets('syncAccounts', {
      accounts: state.accounts
    }).then(res => {
      if (res && res.error) console.error("Failed to sync accounts after deletion:", res.error);
    });
    
    return jsonResponse({ success: true });
  }

  // --- Settings ---
  if (url === '/api/settings' || url === '/api/settings/') {
    return jsonResponse(state.settings);
  }

  if (url === '/api/admin/settings' && method === 'POST') {
    const { key, value } = body;
    (state.settings as any)[key] = value;
    
    // Firestore logic removed

    if (key === 'apps_script_url') {
      setAppsScriptUrl(value);
    }
    return jsonResponse({ success: true });
  }

  if (url === '/api/admin/upload-image' && method === 'POST') {
    // Mock upload by returning a placeholder
    return jsonResponse({ imageUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80' });
  }

  if (url === '/api/admin/upload-logo' && method === 'POST') {
    // Mock upload by returning a placeholder or the same logo
    return jsonResponse({ success: true, logo_url: state.settings.logo_url });
  }

  if (url === '/api/admin/sync-menu' && method === 'POST') {
    try {
      const result = await syncToSheets(true); // Force sync when manually triggered
      if (result && result.error) {
        return jsonResponse({ error: `Lỗi đồng bộ: ${result.error}` }, 500);
      }
      return jsonResponse({ success: true, message: 'Đã đẩy dữ liệu lên Google Sheets thành công!' });
    } catch (e: any) {
      return jsonResponse({ error: `Lỗi đồng bộ: ${e.message}` }, 500);
    }
  }

  if (url.startsWith('/api/orders/') && url.endsWith('/status') && method === 'GET') {
    const id = url.split('/')[3];
    
    // Try to find in local state first
    let order = state.orders.find(o => String(o.id) === String(id));
    
    // If not found or we want fresh status, we could fetch from Sheets
    // But user said "don't pour back", so we'll rely on periodic sync in ensureInitialized
    // or just return what we have.
    // Actually, to make polling work, we should fetch the specific order from Sheets.
    if (!order) {
      try {
        const data = await fetchFromSheets('getMenu'); // This usually returns all data
        if (data && data.orders) {
          order = data.orders.find((o: any) => String(o.orderId) === String(id));
        }
      } catch (e) {
        console.error("Failed to fetch status from Sheets", e);
      }
    }
    
    if (order) {
      return jsonResponse({ status: order.status });
    }
    return jsonResponse({ error: 'Order not found' }, 404);
  }
  if (url === '/api/admin/pull-menu' && method === 'POST') {
    try {
      const data = await fetchFromSheets('getMenu');
      if (data && data.error) {
        return jsonResponse({ error: `Lỗi kết nối: ${data.error}` }, 500);
      }
      if (data.menuItems) state.menuItems = data.menuItems;
      if (data.toppings) state.toppings = data.toppings;
      if (data.accounts) {
        state.accounts = data.accounts;
      }
      return jsonResponse({ success: true, message: 'Đã tải dữ liệu từ Google Sheets về thành công!' });
    } catch (e: any) {
      return jsonResponse({ error: `Lỗi không xác định: ${e.message}` }, 500);
    }
  }

  if (url === '/api/admin/sync-orders' && method === 'POST') {
    try {
      const result = await fetchFromSheets('syncOrders', {
        orders: state.orders
      });
      if (result && result.error) {
        return jsonResponse({ error: `Lỗi đồng bộ đơn hàng: ${result.error}` }, 500);
      }
      return jsonResponse({ success: true, message: 'Đã đẩy đơn hàng lên Google Sheets thành công!' });
    } catch (e: any) {
      return jsonResponse({ error: `Lỗi đồng bộ đơn hàng: ${e.message}` }, 500);
    }
  }

  if (url === '/api/admin/test-sync' && method === 'POST') {
    try {
      // Use the common fetchFromSheets helper instead of direct fetch
      const result = await fetchFromSheets('saveOrder', {
        orderId: "TEST-123",
        total_amount: 99000,
        notes: "Đơn hàng thử nghiệm từ App",
        items: [{ name: "Burger Thử Nghiệm", quantity: 1, price: 99000, notes: "Test" }],
        timestamp: new Date().toISOString(),
        status: 'preparing'
      });
      
      if (result && result.error) {
        return jsonResponse({ error: result.error }, 500);
      }
      
      return jsonResponse({ success: true });
    } catch (e: any) {
      return jsonResponse({ error: `Lỗi kết nối: ${e.message}` }, 500);
    }
  }

  console.warn(`Unhandled mock API request: ${method} ${url}`);
  return jsonResponse({ error: 'Not found' }, 404);
}
