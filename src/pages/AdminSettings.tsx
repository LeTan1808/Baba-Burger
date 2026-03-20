import React, { useState, useEffect, useRef } from 'react';
import { Save, Link as LinkIcon, Info, Store, Phone, MapPin, Upload, Clock } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { clsx } from 'clsx';

export default function AdminSettings() {
  const [appsScriptUrl, setAppsScriptUrl] = useState('');
  const [storeName, setStoreName] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [storePhone, setStorePhone] = useState('');
  const [logoUrl, setLogoUrl] = useState('/logo.png');
  const [sauceNote, setSauceNote] = useState('');
  const [comboInterval, setComboInterval] = useState('7');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    apiFetch('/api/settings')
      .then(res => {
        if (!res.ok) throw new Error('Failed to load settings');
        return res.json();
      })
      .then(data => {
        if (data.apps_script_url) setAppsScriptUrl(data.apps_script_url);
        if (data.store_name) setStoreName(data.store_name);
        if (data.store_address) setStoreAddress(data.store_address);
        if (data.store_phone) setStorePhone(data.store_phone);
        if (data.logo_url) setLogoUrl(data.logo_url);
        if (data.sauce_note) setSauceNote(data.sauce_note);
        if (data.combo_interval) setComboInterval(data.combo_interval);
      })
      .catch(err => console.error("Failed to load settings", err));
  }, []);

  const handleSave = async () => {
    setLoading(true);
    setMessage({ type: '', text: '' });
    try {
      const settings = [
        { key: 'apps_script_url', value: appsScriptUrl },
        { key: 'store_name', value: storeName },
        { key: 'store_address', value: storeAddress },
        { key: 'store_phone', value: storePhone },
        { key: 'sauce_note', value: sauceNote },
        { key: 'combo_interval', value: comboInterval },
      ];

      for (const setting of settings) {
        await apiFetch('/api/admin/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(setting),
        });
      }
      
      setMessage({ type: 'success', text: 'Đã lưu cấu hình thành công!' });
    } catch (error) {
      setMessage({ type: 'error', text: 'Đã có lỗi xảy ra khi lưu cấu hình.' });
    } finally {
      setLoading(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const MAX_WIDTH = 300;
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
        
        // Compress to fit in Google Sheets (50k char limit)
        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.5);
        
        try {
          const res = await apiFetch('/api/admin/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ key: 'logo_url', value: compressedBase64 }),
          });
          if (res.ok) {
            setLogoUrl(compressedBase64);
            setMessage({ type: 'success', text: 'Đã cập nhật logo thành công!' });
          }
        } catch (error) {
          console.error("Failed to upload logo", error);
          setMessage({ type: 'error', text: 'Lỗi khi tải logo lên!' });
        } finally {
          setLoading(false);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleTestSync = async () => {
    if (!appsScriptUrl) {
      setMessage({ type: 'error', text: 'Vui lòng nhập URL trước khi kiểm tra.' });
      return;
    }

    if (!appsScriptUrl.startsWith('https://script.google.com')) {
      setMessage({ type: 'error', text: 'URL không hợp lệ. URL phải bắt đầu bằng https://script.google.com' });
      return;
    }
    
    setLoading(true);
    setMessage({ type: '', text: '' });
    
    try {
      const res = await apiFetch('/api/admin/test-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: appsScriptUrl }),
      });
      
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: 'Gửi đơn hàng mẫu thành công! Hãy kiểm tra Google Sheet của bạn.' });
      } else {
        setMessage({ type: 'error', text: `Lỗi: ${data.error || 'Không thể kết nối với Apps Script'}` });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Lỗi kết nối server.' });
    } finally {
      setLoading(false);
    }
  };

  const handleSyncMenu = async () => {
    if (!appsScriptUrl) {
      setMessage({ type: 'error', text: 'Vui lòng nhập URL Web App.' });
      return;
    }

    if (!appsScriptUrl.startsWith('https://script.google.com')) {
      setMessage({ type: 'error', text: 'URL không hợp lệ. URL phải bắt đầu bằng https://script.google.com' });
      return;
    }

    if (appsScriptUrl.includes('/dev')) {
      setMessage({ type: 'error', text: 'CẢNH BÁO: Bạn đang dùng URL /dev. Vui lòng sử dụng URL /exec từ bản Deploy chính thức.' });
      return;
    }
    
    setLoading(true);
    setMessage({ type: '', text: '' });
    
    try {
      await apiFetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'apps_script_url', value: appsScriptUrl }),
      });
    } catch (e) {
      console.error(e);
    }

    try {
      const res = await apiFetch('/api/admin/sync-menu', {
        method: 'POST',
      });
      
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: data.message || 'Đã đồng bộ thực đơn, topping và combo thành công!' });
      } else {
        setMessage({ type: 'error', text: `Lỗi: ${data.error || 'Không thể đồng bộ'}` });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Lỗi kết nối server.' });
    } finally {
      setLoading(false);
    }
  };

  const handlePullMenu = async () => {
    if (!appsScriptUrl) {
      setMessage({ type: 'error', text: 'Vui lòng nhập URL Web App.' });
      return;
    }

    setLoading(true);
    setMessage({ type: '', text: '' });
    
    try {
      await apiFetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'apps_script_url', value: appsScriptUrl }),
      });
    } catch (e) {
      console.error(e);
    }

    try {
      const res = await apiFetch('/api/admin/pull-menu', {
        method: 'POST',
      });
      
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: data.message || 'Đã tải dữ liệu từ Google Sheets về thành công!' });
      } else {
        setMessage({ type: 'error', text: `Lỗi: ${data.error || 'Không thể tải dữ liệu'}` });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Lỗi kết nối server.' });
    } finally {
      setLoading(false);
    }
  };

  const handleSyncOrders = async () => {
    if (!appsScriptUrl) {
      setMessage({ type: 'error', text: 'Vui lòng nhập URL Web App.' });
      return;
    }
    
    setLoading(true);
    setMessage({ type: '', text: '' });
    
    try {
      await apiFetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'apps_script_url', value: appsScriptUrl }),
      });
    } catch (e) {
      console.error(e);
    }

    try {
      const res = await apiFetch('/api/admin/sync-orders', {
        method: 'POST',
      });
      
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: data.message || 'Đã đồng bộ đơn hàng thành công!' });
      } else {
        setMessage({ type: 'error', text: `Lỗi: ${data.error || 'Không thể đồng bộ'}` });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Lỗi kết nối server.' });
    } finally {
      setLoading(false);
    }
  };

  const appsScriptCode = `function doGet(e) {
  if (!e || !e.parameter) return createJsonResponse({error: 'Vui lòng không chạy trực tiếp hàm doGet từ trình soạn thảo. Hãy sử dụng Web App URL.'});
  var action = e.parameter.action;
  return handleAction(action, null);
}

function doPost(e) {
  if (!e || !e.postData) return createJsonResponse({error: 'Vui lòng không chạy trực tiếp hàm doPost từ trình soạn thảo.'});
  var postData = JSON.parse(e.postData.contents);
  var action = postData.action;
  var data = postData.data;
  return handleAction(action, data);
}

// HÀM NÀY DÙNG ĐỂ CẤP QUYỀN - HÃY CHỌN HÀM NÀY VÀ NHẤN "CHẠY" (RUN)
function testConnection() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ['Menu', 'Toppings', 'Account', 'Settings', 'Orders', 'Combos'];
  sheets.forEach(function(name) {
    if (!ss.getSheetByName(name)) {
      var s = ss.insertSheet(name);
      if (name === 'Menu') s.appendRow(['ID', 'Name', 'Description', 'Price', 'Category', 'Available', 'Image URL']);
      if (name === 'Toppings') s.appendRow(['ID', 'Name', 'Price', 'Category', 'Available', 'Description']);
      if (name === 'Account') s.appendRow(['username', 'password', 'role']);
      if (name === 'Settings') s.appendRow(['Key', 'Value']);
      if (name === 'Orders') s.appendRow(['Order ID', 'Total Amount', 'Notes', 'Items', 'Timestamp', 'Status', 'Staff']);
      if (name === 'Combos') s.appendRow(['ID', 'Name', 'Description', 'Price', 'Available', 'Image URL', 'Items JSON']);
    }
  });
  Logger.log('Kết nối và khởi tạo Sheet thành công!');
  return "Kết nối thành công!";
}

function handleAction(action, data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  
  if (action === 'getMenu') {
    var menuSheet = ss.getSheetByName('Menu');
    var toppingSheet = ss.getSheetByName('Toppings');
    var accountSheet = ss.getSheetByName('Account');
    var settingsSheet = ss.getSheetByName('Settings');
    var orderSheet = ss.getSheetByName('Orders');
    var comboSheet = ss.getSheetByName('Combos');
    
    var menuItems = [];
    if (menuSheet && menuSheet.getLastRow() > 1) {
      var menuData = menuSheet.getDataRange().getValues();
      for (var i = 1; i < menuData.length; i++) {
        if (!menuData[i][1]) continue;
        menuItems.push({
          id: menuData[i][0],
          name: menuData[i][1],
          description: menuData[i][2],
          price: Number(menuData[i][3]),
          category: menuData[i][4],
          is_available: menuData[i][5] === true || menuData[i][5] === 1 || String(menuData[i][5]).toUpperCase() === 'TRUE',
          image_url: menuData[i][6] || ''
        });
      }
    }
    
    var toppings = [];
    if (toppingSheet && toppingSheet.getLastRow() > 1) {
      var toppingData = toppingSheet.getDataRange().getValues();
      for (var i = 1; i < toppingData.length; i++) {
        if (!toppingData[i][1]) continue;
        toppings.push({
          id: toppingData[i][0],
          name: toppingData[i][1],
          price: Number(toppingData[i][2]),
          category: toppingData[i][3],
          is_available: toppingData[i][4] === true || toppingData[i][4] === 1 || String(toppingData[i][4]).toUpperCase() === 'TRUE',
          description: toppingData[i][5]
        });
      }
    }

    var combos = [];
    if (comboSheet && comboSheet.getLastRow() > 1) {
      var comboData = comboSheet.getDataRange().getValues();
      for (var i = 1; i < comboData.length; i++) {
        if (!comboData[i][1]) continue;
        var items = [];
        try {
          var itemsJson = comboData[i][6];
          if (itemsJson && itemsJson !== "" && typeof itemsJson === 'string') {
            items = JSON.parse(itemsJson);
          } else if (typeof itemsJson === 'object' && itemsJson !== null) {
            // If Apps Script somehow already parsed it or it's an object
            items = itemsJson;
          }
        } catch(e) {
          Logger.log('Error parsing combo items at row ' + (i+1) + ': ' + e);
        }
        combos.push({
          id: comboData[i][0],
          name: comboData[i][1],
          description: comboData[i][2],
          price: Number(comboData[i][3]) || 0,
          is_available: comboData[i][4] === true || comboData[i][4] === 1 || String(comboData[i][4]).toUpperCase() === 'TRUE',
          image_url: comboData[i][5] || '',
          items: Array.isArray(items) ? items : []
        });
      }
    }
    
    var accounts = [];
    if (accountSheet && accountSheet.getLastRow() > 1) {
      var accountData = accountSheet.getDataRange().getValues();
      for (var i = 1; i < accountData.length; i++) {
        if (!accountData[i][0]) continue;
        accounts.push({
          username: accountData[i][0],
          password: accountData[i][1],
          role: accountData[i][2] || 'admin'
        });
      }
    }

    var orders = [];
    if (orderSheet && orderSheet.getLastRow() > 1) {
      var orderData = orderSheet.getDataRange().getValues();
      for (var i = 1; i < orderData.length; i++) {
        if (!orderData[i][0]) continue;
        var items = [];
        try {
          items = JSON.parse(orderData[i][3]);
        } catch(e) {
          Logger.log('Error parsing items for order ' + orderData[i][0]);
        }
        orders.push({
          id: orderData[i][0],
          total_amount: Number(orderData[i][1]),
          notes: orderData[i][2],
          items: items,
          created_at: orderData[i][4],
          status: orderData[i][5] || 'preparing',
          staff: orderData[i][6] || ''
        });
      }
    }

    var settings = {};
    if (settingsSheet && settingsSheet.getLastRow() > 1) {
      var settingsData = settingsSheet.getDataRange().getValues();
      for (var i = 1; i < settingsData.length; i++) {
        if (!settingsData[i][0]) continue;
        settings[settingsData[i][0]] = settingsData[i][1];
      }
    }
    
    return createJsonResponse({
      menuItems: menuItems,
      toppings: toppings,
      combos: combos,
      accounts: accounts,
      orders: orders,
      settings: settings
    });
  }

  if (action === 'saveOrder') {
    var sheet = ss.getSheetByName('Orders') || ss.insertSheet('Orders');
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(['Order ID', 'Total Amount', 'Notes', 'Items', 'Timestamp', 'Status', 'Staff']);
    }
    sheet.appendRow([
      data.orderId,
      data.total_amount,
      data.notes,
      JSON.stringify(data.items),
      data.timestamp,
      data.status || 'preparing',
      data.staff || ''
    ]);
    return createJsonResponse({success: true});
  }

  if (action === 'updateOrderStatus') {
    var sheet = ss.getSheetByName('Orders');
    if (!sheet) return createJsonResponse({error: 'Orders sheet not found'});
    
    var rows = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === String(data.orderId)) {
        sheet.getRange(i + 1, 6).setValue(data.status); 
        sheet.getRange(i + 1, 7).setValue(data.staff);  
        return createJsonResponse({success: true});
      }
    }
    return createJsonResponse({error: 'Order not found'});
  }
  
  if (action === 'syncMenu') {
    if (!data) return createJsonResponse({error: 'Không có dữ liệu để đồng bộ'});
    
    function safeImage(str) {
      if (!str) return "";
      var s = String(str);
      if (s.length > 49000) {
        Logger.log("Image removed due to 50k limit");
        return "";
      }
      return s;
    }
    
    // Sync Menu Items
    if (data.menuItems && Array.isArray(data.menuItems)) {
      var menuSheet = ss.getSheetByName('Menu') || ss.insertSheet('Menu');
      menuSheet.clearContents();
      if (data.menuItems.length > 0) {
        var menuRows = [['ID', 'Name', 'Description', 'Price', 'Category', 'Available', 'Image URL']];
        data.menuItems.forEach(function(item) {
          menuRows.push([item.id, item.name, item.description, item.price, item.category, item.is_available, safeImage(item.image_url)]);
        });
        menuSheet.getRange(1, 1, menuRows.length, menuRows[0].length).setValues(menuRows);
      } else {
        menuSheet.appendRow(['ID', 'Name', 'Description', 'Price', 'Category', 'Available', 'Image URL']);
      }
    }
    
    // Sync Toppings
    if (data.toppings && Array.isArray(data.toppings)) {
      var toppingSheet = ss.getSheetByName('Toppings') || ss.insertSheet('Toppings');
      toppingSheet.clearContents();
      if (data.toppings.length > 0) {
        var toppingRows = [['ID', 'Name', 'Price', 'Category', 'Available', 'Description']];
        data.toppings.forEach(function(item) {
          toppingRows.push([item.id, item.name, item.price, item.category, item.is_available, item.description || '']);
        });
        toppingSheet.getRange(1, 1, toppingRows.length, toppingRows[0].length).setValues(toppingRows);
      } else {
        toppingSheet.appendRow(['ID', 'Name', 'Price', 'Category', 'Available', 'Description']);
      }
    }

    // Sync Combos
    if (data.combos && Array.isArray(data.combos)) {
      var comboSheet = ss.getSheetByName('Combos') || ss.insertSheet('Combos');
      comboSheet.clearContents();
      var comboRows = [['ID', 'Name', 'Description', 'Price', 'Available', 'Image URL', 'Items JSON']];
      if (data.combos.length > 0) {
        data.combos.forEach(function(item) {
          var itemsJson = "";
          try {
            itemsJson = JSON.stringify(item.items || []);
          } catch(e) {
            itemsJson = "[]";
          }
          comboRows.push([
            item.id, 
            item.name, 
            item.description || '', 
            item.price || 0, 
            item.is_available, 
            safeImage(item.image_url), 
            itemsJson
          ]);
        });
        comboSheet.getRange(1, 1, comboRows.length, comboRows[0].length).setValues(comboRows);
      } else {
        comboSheet.appendRow(comboRows[0]);
      }
    }
    
    // Sync Accounts
    if (data.accounts && Array.isArray(data.accounts)) {
      var accountSheet = ss.getSheetByName('Account') || ss.insertSheet('Account');
      accountSheet.clearContents();
      if (data.accounts.length > 0) {
        var accountRows = [['Username', 'Password', 'Role']];
        data.accounts.forEach(function(item) {
          accountRows.push([item.username, item.password, item.role]);
        });
        accountSheet.getRange(1, 1, accountRows.length, accountRows[0].length).setValues(accountRows);
      } else {
        accountSheet.appendRow(['Username', 'Password', 'Role']);
      }
    }

    // Sync Settings
    if (data.settings) {
      var settingsSheet = ss.getSheetByName('Settings') || ss.insertSheet('Settings');
      settingsSheet.clearContents();
      var settingsRows = [['Key', 'Value']];
      for (var key in data.settings) {
        var val = data.settings[key];
        if (key === 'logo_url') {
          val = safeImage(val);
        }
        settingsRows.push([key, val]);
      }
      settingsSheet.getRange(1, 1, settingsRows.length, settingsRows[0].length).setValues(settingsRows);
    }
    
    return createJsonResponse({success: true});
  }

  if (action === 'syncAccounts') {
    if (!data || !data.accounts || !Array.isArray(data.accounts)) return createJsonResponse({error: 'Không có dữ liệu tài khoản'});
    var accountSheet = ss.getSheetByName('Account') || ss.insertSheet('Account');
    accountSheet.clearContents();
    if (data.accounts.length > 0) {
      var accountRows = [['Username', 'Password', 'Role']];
      data.accounts.forEach(function(item) {
        accountRows.push([item.username, item.password, item.role]);
      });
      accountSheet.getRange(1, 1, accountRows.length, accountRows[0].length).setValues(accountRows);
    } else {
      accountSheet.appendRow(['Username', 'Password', 'Role']);
    }
    return createJsonResponse({success: true});
  }

  if (action === 'syncOrders') {
    if (!data || !data.orders || !Array.isArray(data.orders)) return createJsonResponse({error: 'Không có dữ liệu đơn hàng'});
    var orderSheet = ss.getSheetByName('Orders') || ss.insertSheet('Orders');
    orderSheet.clearContents();
    var orderRows = [['Order ID', 'Total Amount', 'Notes', 'Items', 'Timestamp', 'Status', 'Staff']];
    data.orders.forEach(function(order) {
      orderRows.push([
        order.id || order.orderId,
        order.total_amount,
        order.notes,
        JSON.stringify(order.items),
        order.created_at || order.timestamp,
        order.status,
        order.staff || ''
      ]);
    });
    orderSheet.getRange(1, 1, orderRows.length, orderRows[0].length).setValues(orderRows);
    return createJsonResponse({success: true});
  }
  
  return createJsonResponse({error: 'Action not found: ' + action});
}

function createJsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}`;

  const [showCode, setShowCode] = useState(false);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-display tracking-wide text-baba-dark uppercase">Cấu Hình Hệ Thống</h1>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-100 bg-gray-50/50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-baba-red/10 text-baba-red rounded-lg">
              <Store size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-baba-dark">Thông Tin Cửa Hàng</h2>
              <p className="text-sm text-gray-500">Thông tin hiển thị trên menu khách hàng.</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <label className="block text-sm font-medium text-gray-700">Logo Cửa Hàng</label>
              <div 
                className="border-2 border-dashed border-gray-200 rounded-2xl p-4 flex flex-col items-center justify-center gap-4 cursor-pointer hover:bg-gray-50 transition-all h-48 relative group"
                onClick={() => fileInputRef.current?.click()}
              >
                {logoUrl ? (
                  <img 
                    src={logoUrl || null} 
                    alt="Store Logo" 
                    className="max-h-full max-w-full object-contain rounded-lg"
                    onError={(e) => (e.currentTarget.src = '/logo.png')}
                  />
                ) : (
                  <div className="w-20 h-20 bg-baba-red rounded-xl flex items-center justify-center text-white font-display text-3xl pt-1 shadow-inner">BB</div>
                )}
                <div className="absolute inset-0 bg-black/40 rounded-2xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="text-white flex flex-col items-center gap-2">
                    <Upload size={24} />
                    <span className="text-sm font-bold">Thay Đổi Logo</span>
                  </div>
                </div>
              </div>
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleLogoUpload} 
                accept="image/*" 
                className="hidden" 
              />
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 flex items-center gap-2">
                  <Store size={16} className="text-gray-400" />
                  Tên Cửa Hàng
                </label>
                <input
                  type="text"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="VD: BABA BURGER"
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-baba-red focus:border-transparent outline-none transition-all"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 flex items-center gap-2">
                  <Phone size={16} className="text-gray-400" />
                  Số Điện Thoại
                </label>
                <input
                  type="text"
                  value={storePhone}
                  onChange={(e) => setStorePhone(e.target.value)}
                  placeholder="VD: 090 123 4567"
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-baba-red focus:border-transparent outline-none transition-all"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 flex items-center gap-2">
                  <MapPin size={16} className="text-gray-400" />
                  Địa Chỉ
                </label>
                <input
                  type="text"
                  value={storeAddress}
                  onChange={(e) => setStoreAddress(e.target.value)}
                  placeholder="VD: 123 Đường Burger, Quận 1"
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-baba-red focus:border-transparent outline-none transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 flex items-center gap-2">
                  <Info size={16} className="text-gray-400" />
                  Ghi Chú Phần Sốt
                </label>
                <input
                  type="text"
                  value={sauceNote}
                  onChange={(e) => setSauceNote(e.target.value)}
                  placeholder="VD: Chọn 1 loại sốt miễn phí"
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-baba-red focus:border-transparent outline-none transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 flex items-center gap-2">
                  <Clock size={16} className="text-gray-400" />
                  Thời gian chuyển Combo (giây)
                </label>
                <input
                  type="number"
                  value={comboInterval}
                  onChange={(e) => setComboInterval(e.target.value)}
                  placeholder="VD: 7"
                  min="1"
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-baba-red focus:border-transparent outline-none transition-all"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-100 bg-gray-50/50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-baba-yellow/20 text-baba-dark rounded-lg">
              <LinkIcon size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-baba-dark">Google Apps Script Integration</h2>
              <p className="text-sm text-gray-500">Kết nối với Google Sheet để đồng bộ đơn hàng tự động.</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              Web App URL (Google Apps Script)
            </label>
            <input
              type="url"
              value={appsScriptUrl}
              onChange={(e) => setAppsScriptUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-baba-red focus:border-transparent outline-none transition-all"
            />
            <p className="text-xs text-gray-500 flex items-center gap-1 mt-1">
              <Info size={12} />
              Dán URL Web App bạn đã deploy từ Google Apps Script vào đây. 
              <span className="text-baba-red font-bold ml-1">Lưu ý: Cài đặt này sẽ được lưu lên hệ thống (Firebase) và áp dụng cho tất cả khách hàng truy cập ứng dụng.</span>
            </p>
          </div>

          <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
            <h3 className="text-sm font-bold text-blue-800 mb-2 flex items-center gap-2">
              <Info size={16} />
              Hướng dẫn nhanh:
            </h3>
            <ol className="text-xs text-blue-700 space-y-1 list-decimal ml-4">
              <li>Mở Google Sheet của bạn.</li>
              <li>Vào <b>Extensions {'>'} Apps Script</b>.</li>
              <li>Dán mã script xử lý đơn hàng vào (xem bên dưới).</li>
              <li><b>QUAN TRỌNG:</b> Trong trình soạn thảo Apps Script, chọn hàm <b>testConnection</b> và nhấn <b>Run</b>. Chấp nhận các quyền truy cập khi được hỏi.</li>
              <li>Nhấn <b>Deploy {'>'} New Deployment</b>.</li>
              <li>Chọn type là <b>Web App</b>.</li>
              <li>Set "Execute as" là <b>Me</b>.</li>
              <li>Set "Who has access" là <b>Anyone</b>.</li>
              <li>Copy URL nhận được (kết thúc bằng <b>/exec</b>) và dán vào ô phía trên.</li>
              <li className="font-bold text-red-600">Lưu ý: Nếu bạn cập nhật code, hãy tạo "New Deployment" mới hoặc chọn "Manage Deployments" và cập nhật version để URL có hiệu lực.</li>
            </ol>
            <button 
              onClick={() => setShowCode(!showCode)}
              className="mt-3 text-xs font-bold text-blue-600 hover:underline flex items-center gap-1"
            >
              {showCode ? 'Ẩn mã script' : 'Xem mã script để copy'}
            </button>
            
            {showCode && (
              <div className="mt-3 relative">
                <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg text-[10px] overflow-x-auto max-h-60">
                  {appsScriptCode}
                </pre>
                <button 
                  onClick={() => {
                    navigator.clipboard.writeText(appsScriptCode);
                    setMessage({ type: 'success', text: 'Đã copy mã script!' });
                  }}
                  className="absolute top-2 right-2 bg-white/10 hover:bg-white/20 text-white px-2 py-1 rounded text-[10px] transition-colors"
                >
                  Copy
                </button>
              </div>
            )}
          </div>

          {message.text && (
            <div className={clsx(
              "p-4 rounded-xl flex items-start gap-3 animate-in fade-in slide-in-from-top-2",
              message.type === 'success' ? "bg-green-50 text-green-700 border border-green-200" : "bg-red-50 text-red-700 border border-red-200"
            )}>
              <Info size={20} className="shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-medium whitespace-pre-line">{message.text}</p>
                {message.type === 'error' && (message.text.includes('kết nối') || message.text.includes('fetch')) && (
                  <div className="mt-2 text-xs opacity-80 space-y-1 border-t border-red-200 pt-2">
                    <p className="font-bold uppercase tracking-wider mb-1">Gợi ý khắc phục:</p>
                    <p>• Đảm bảo bạn đã chọn <strong>"Anyone"</strong> trong phần "Who has access" khi Deploy.</p>
                    <p>• Hãy thử tạo một <strong>"New Deployment"</strong> mới nếu bạn vừa thay đổi code Apps Script.</p>
                    <p>• Kiểm tra xem URL có kết thúc bằng <strong>/exec</strong> không (không dùng /dev).</p>
                    <p>• Đảm bảo URL không chứa khoảng trắng ở đầu hoặc cuối.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="pt-4 flex flex-wrap gap-3">
            <button
              onClick={handleSave}
              disabled={loading}
              className="flex items-center justify-center gap-2 px-6 py-3 bg-baba-red text-white rounded-xl font-bold hover:bg-red-700 transition-all shadow-md disabled:opacity-50 flex-1 sm:flex-none whitespace-nowrap"
            >
              <Save size={20} />
              {loading ? 'Đang lưu...' : 'Lưu Cấu Hình'}
            </button>
            <button
              onClick={handleTestSync}
              disabled={loading}
              className="flex items-center justify-center gap-2 px-6 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200 transition-all shadow-sm disabled:opacity-50 flex-1 sm:flex-none whitespace-nowrap"
            >
              <LinkIcon size={20} />
              Kiểm Tra Kết Nối
            </button>
            <button
              onClick={handleSyncMenu}
              disabled={loading}
              title="Đẩy dữ liệu từ ứng dụng lên Google Sheets (Ghi đè Sheet)"
              className="flex items-center justify-center gap-2 px-6 py-3 bg-baba-yellow text-baba-dark rounded-xl font-bold hover:bg-yellow-500 transition-all shadow-sm disabled:opacity-50 flex-1 sm:flex-none whitespace-nowrap"
            >
              <Upload size={20} />
              Đẩy Thực Đơn & Combo Lên Sheet
            </button>
            <button
              onClick={handleSyncOrders}
              disabled={loading}
              title="Đẩy toàn bộ đơn hàng lên Google Sheets"
              className="flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-all shadow-sm disabled:opacity-50 flex-1 sm:flex-none whitespace-nowrap"
            >
              <Upload size={20} />
              Đẩy Đơn Hàng Lên Sheet
            </button>
            <button
              onClick={handlePullMenu}
              disabled={loading}
              title="Tải dữ liệu từ Google Sheets về ứng dụng"
              className="flex items-center justify-center gap-2 px-6 py-3 bg-green-600 text-white rounded-xl font-bold hover:bg-green-700 transition-all shadow-sm disabled:opacity-50 flex-1 sm:flex-none whitespace-nowrap"
            >
              <Save size={20} />
              Tải Thực Đơn Từ Sheet
            </button>
          </div>
          
          <div className="mt-4 p-4 bg-orange-50 border border-orange-100 rounded-xl text-xs text-orange-800">
            <p className="font-bold flex items-center gap-1 mb-1">
              <Info size={14} />
              Lưu ý về quyền Admin:
            </p>
            <p>Tài khoản mặc định <span className="font-mono font-bold">admin / admin123</span> luôn được ưu tiên kiểm tra tại máy chủ cục bộ trước khi kiểm tra trên Google Sheets. Nếu bạn không thể đăng nhập, hãy đảm bảo bạn đang sử dụng đúng thông tin này.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
