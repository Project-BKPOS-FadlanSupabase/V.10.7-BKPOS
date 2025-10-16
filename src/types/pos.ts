export interface Product {
  id: string;
  name: string;
  sku: string;
  price: number;
  category?: string;
  description?: string;
  storage_stock: number;
  cashier_stock: Record<string, number>;
  total_stock: number;
  initial_stock?: number;
  created_at?: string;
  updated_at?: string;
}

export interface StockAdjustment {
  type: 'add' | 'subtract';
  quantity: number;
  reason?: string;
}

export interface CashierStock {
  id: string;
  product_id: string;
  cashier_id: string;
  stock: number;
  created_at?: string;
  updated_at?: string;
}