import { createClient } from '@supabase/supabase-js';
import { Product } from '@/types/pos';

export interface StorageStock {
  product_id: string;
  storage_stock: number;
}

export interface CashierStock {
  product_id: string;
  cashier_id: string;
  stock: number;
}

export async function fetchProducts(): Promise<Product[]> {
  try {
    // Fetch products with storage stocks using join
    const { data: products, error: productsError } = await supabase
      .from('products')
      .select(`
        *,
        product_storage (
          storage_stock
        ),
        cashier_stock (
          cashier_id,
          stock
        )
      `);

    if (productsError) throw productsError;
    if (!products) return [];

    // Fetch cashier stocks
    const { data: cashierStocks, error: cashierError } = await supabase
      .from('cashier_stock')
      .select('product_id, cashier_id, stock');

    if (cashierError) throw cashierError;

    // Transform the data
    return products.map((product: any) => {
      // Get storage stock
      const storage_stock = product.product_storage?.[0]?.storage_stock || 0;
      
      // Create cashier_stock map
      const cashier_stock: Record<string, number> = {};
      if (product.cashier_stock) {
        product.cashier_stock.forEach((stock: any) => {
          cashier_stock[stock.cashier_id] = stock.stock;
        });
      }

      // Return formatted product
      return {
        id: product.id,
        name: product.name,
        sku: product.sku,
        price: product.price,
        category: product.category,
        description: product.description,
        storage_stock,
        cashier_stock,
        total_stock: storage_stock,
        created_at: product.created_at,
        updated_at: product.updated_at
      };
    });
  } catch (error) {
    console.error('Error fetching products:', error);
    throw error instanceof Error 
      ? error 
      : new Error('Gagal mengambil data produk');
  }
}

import { supabase } from './supabase';
import type { Product } from '@/types/pos';

export async function addProduct(product: {
  name: string;
  sku: string;
  price: number;
  category?: string;
  description?: string;
  initial_stock?: number;
}): Promise<Product> {
  try {
    const { data: { session }, error: authError } = await supabase.auth.getSession();
    if (authError || !session) throw new Error('Anda harus login terlebih dahulu');

    // Prepare product data
    const { initial_stock, ...productData } = product;

    // Validate product data
    if (!productData.name || !productData.sku || productData.price < 0) {
      throw new Error('Data produk tidak valid. Pastikan nama, SKU, dan harga diisi dengan benar.');
    }

    // Insert product first
    const { data: newProduct, error: insertError } = await supabase
      .from('products')
      .insert(productData)
      .select('*')
      .single();

    if (insertError) {
      console.error('Error inserting product:', insertError);
      throw new Error('Gagal menambahkan produk: ' + insertError.message);
    }
    if (!newProduct) throw new Error('Gagal menambahkan produk: Data tidak ditemukan');

    // Add initial stock to product_storage
    const { error: storageError } = await supabase
      .from('product_storage')
      .insert({
        product_id: newProduct.id,
        storage_stock: initial_stock || 0
      })
      .select()
      .single();

    if (storageError) {
      // If error occurs, delete the product we just created
      await supabase
        .from('products')
        .delete()
        .eq('id', newProduct.id);
      console.error('Error adding initial stock:', storageError);
      throw new Error('Gagal menambahkan stok awal: ' + storageError.message);
    }

    return {
      ...newProduct,
      storage_stock: initial_stock || 0,
      cashier_stock: {},
      total_stock: initial_stock || 0,
      created_at: newProduct.created_at,
      updated_at: newProduct.updated_at
    };
  } catch (error) {
    console.error('Error adding product:', error);
    throw error instanceof Error 
      ? error 
      : new Error('Gagal menambahkan produk');
  }
}
    };
  } catch (error) {
    console.error('Error adding product:', error);
    throw error instanceof Error 
      ? error 
      : new Error('Terjadi kesalahan saat menambahkan produk');
  }
}