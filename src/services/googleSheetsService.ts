const DEFAULT_URL = import.meta.env.VITE_APPS_SCRIPT_URL || "https://script.google.com/macros/s/AKfycbxopVSGb_wqROUWlF7hfY593M_vlg6ZYqGoVGbWyx5H49P6cKvTx08b-xUw8tbv41-m/exec";

export function getAppsScriptUrl() {
  const savedUrl = localStorage.getItem('apps_script_url');
  const url = (savedUrl && savedUrl.trim() !== '') ? savedUrl : DEFAULT_URL;
  return url ? url.trim() : "";
}

export function setAppsScriptUrl(url: string) {
  if (url && url.trim() !== '') {
    localStorage.setItem('apps_script_url', url);
  } else {
    localStorage.removeItem('apps_script_url');
  }
}

export async function fetchFromSheets(action: string, data: any = null) {
  const url = getAppsScriptUrl();
  
  if (!url || !url.startsWith('https://script.google.com')) {
    console.warn("Google Sheets URL is missing or invalid. Skipping sync.");
    return { error: "Invalid URL" };
  }

  try {
    // Create an AbortController for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // Reduce to 15s for better UX

    const response = await fetch(url, {
      method: "POST",
      mode: "cors",
      cache: "no-cache",
      headers: {
        "Content-Type": "text/plain;charset=utf-8",
      },
      body: JSON.stringify({ action, data }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const text = await response.text();
    
    if (!text) {
      return { error: "Empty response from Google Sheets" };
    }

    try {
      return JSON.parse(text);
    } catch (e) {
      console.error("Failed to parse response from Google Sheets:", text);
      return { error: "Invalid JSON response: " + text.substring(0, 100) };
    }
  } catch (error: any) {
    if (error.name === 'AbortError') {
      console.error("Google Sheets request timed out");
      return { error: "Kết nối quá hạn (Timeout). Vui lòng thử lại hoặc kiểm tra tốc độ mạng." };
    }
    
    console.error("Error fetching from Google Sheets:", error.message || error);
    
    const errorMessage = error.message || String(error);
    
    // Check for common connection issues
    const isFailedToFetch = errorMessage.toLowerCase().includes("failed to fetch") || 
                           errorMessage.toLowerCase().includes("networkerror") ||
                           errorMessage.toLowerCase().includes("load failed");

    let userFriendlyMessage = `Lỗi kết nối: ${errorMessage}`;

    if (isFailedToFetch) {
      userFriendlyMessage = "KHÔNG THỂ KẾT NỐI VỚI GOOGLE SHEETS.\n\n" +
        "Nguyên nhân và cách khắc phục:\n" +
        "1. CHƯA CẤP QUYỀN TRUY CẬP: Khi Deploy Web App, bạn phải chọn 'Who has access: Anyone' (Ai cũng có quyền truy cập).\n" +
        "2. SAI URL: Hãy đảm bảo URL bắt đầu bằng 'https://script.google.com/macros/s/...' và kết thúc bằng '/exec'.\n" +
        "3. CHƯA DEPLOY MỚI: Mỗi khi sửa mã Apps Script, bạn PHẢI chọn 'Deploy' > 'New Deployment' và copy lại URL mới.\n" +
        "4. DÁN THỪA KHOẢNG TRẮNG: Hãy kiểm tra xem URL có bị dán thừa dấu cách ở đầu hoặc cuối không.\n\n" +
        "Vui lòng kiểm tra lại cấu hình trong phần Cài đặt Admin.";
    } else if (url.includes('/dev')) {
      userFriendlyMessage = "CẢNH BÁO: Bạn đang sử dụng URL kết thúc bằng /dev. Google Sheets sẽ chặn các yêu cầu từ ứng dụng bên ngoài đến URL /dev. Hãy sử dụng URL kết thúc bằng /exec từ bản Deploy chính thức (New Deployment).";
    } else if (error.name === 'AbortError') {
      userFriendlyMessage = "KẾT NỐI QUÁ HẠN (Timeout): Google Sheets không phản hồi sau 15 giây. Vui lòng kiểm tra lại mã Apps Script hoặc tốc độ mạng của bạn.";
    }

    return { error: userFriendlyMessage };
  }
}
