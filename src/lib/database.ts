import { supabase } from './supabase';
import type { Product } from '@/types/pos';

export async function fetchProducts(): Promise<Product[]> {
  try {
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

    return products.map((product: any) => {
      const storage_stock = product.product_storage?.[0]?.storage_stock || 0;
      const cashier_stock: Record<string, number> = {};
      
      if (product.cashier_stock) {
        product.cashier_stock.forEach((stock: any) => {
          cashier_stock[stock.cashier_id] = stock.stock;
        });
      }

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

    const { initial_stock, ...productData } = product;

    if (!productData.name || !productData.sku || productData.price < 0) {
      throw new Error('Data produk tidak valid. Pastikan nama, SKU, dan harga diisi dengan benar.');
    }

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

    const { error: storageError } = await supabase
      .from('product_storage')
      .insert({
        product_id: newProduct.id,
        storage_stock: initial_stock || 0
      })
      .select()
      .single();

    if (storageError) {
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
      total_stock: initial_stock || 0
    };
  } catch (error) {
    console.error('Error adding product:', error);
    throw error instanceof Error 
      ? error 
      : new Error('Gagal menambahkan produk');
  }
}