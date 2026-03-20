export interface ComboItem {
  menu_item_id: number;
  quantity: number;
}

export interface Combo {
  id: number;
  name: string;
  description: string;
  price: number;
  image_url: string;
  items: ComboItem[];
  is_available: number;
}

export interface MenuItem {
  id: number;
  name: string;
  description: string;
  price: number;
  image_url: string;
  category: string;
  is_available: number;
  is_combo?: boolean;
  combo_items?: string[];
}

export interface Topping {
  id: number;
  name: string;
  description?: string;
  price: number;
  category: string;
  is_available: number;
}

export interface OrderItem {
  id: number;
  order_id: number;
  menu_item_id: number;
  quantity: number;
  price_at_time: number;
  item_notes?: string;
  item_name?: string;
  selected_toppings?: Topping[];
  combo_details?: string[];
}

export interface Order {
  id: number | string;
  total_amount: number;
  status: 'pending' | 'preparing' | 'completed' | 'cancelled';
  created_at: string;
  notes?: string;
  items?: OrderItem[];
  staff?: string;
}
