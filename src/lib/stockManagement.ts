import { supabase } from './supabase';

export async function distributeStock(
  productId: string, 
  cashierId: string, 
  quantity: number,
  distributedBy: string
): Promise<boolean> {
  try {
    const { error } = await supabase.rpc('distribute_stock_to_cashier', {
      p_product_id: productId,
      p_cashier_id: cashierId,
      p_quantity: quantity
    });

    if (error) throw error;

    // Log distribution
    const { error: logError } = await supabase
      .from('stock_distributions')
      .insert({
        product_id: productId,
        cashier_id: cashierId,
        quantity,
        distributed_by: distributedBy,
        distributed_at: new Date().toISOString()
      });

    if (logError) throw logError;

    return true;
  } catch (error) {
    console.error('Error distributing stock:', error);
    throw error instanceof Error 
      ? error 
      : new Error('Gagal mendistribusikan stok');
  }
}

export async function getWarehouseStock(productId: string): Promise<number> {
  try {
    const { data, error } = await supabase
      .from('product_storage')
      .select('storage_stock')
      .eq('product_id', productId)
      .single();

    if (error) throw error;
    return data?.storage_stock || 0;
  } catch (error) {
    console.error('Error getting warehouse stock:', error);
    throw error instanceof Error 
      ? error 
      : new Error('Gagal mengambil data stok gudang');
  }
}

export const distributeStock = async (
  productId: string,
  cashierId: string,
  quantity: number
): Promise<{success: boolean; error?: string}> => {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Anda harus login terlebih dahulu');

    // Get current storage stock
    const { data: storage, error: storageError } = await supabase
      .from('product_storage')
      .select('storage_stock')
      .eq('product_id', productId)
      .single();

    if (storageError) throw storageError;
    if (!storage) throw new Error('Stok produk tidak ditemukan');
    if (storage.storage_stock < quantity) {
      throw new Error(`Stok tidak mencukupi. Tersedia: ${storage.storage_stock}, Diminta: ${quantity}`);
    }

    // Begin transaction using RPC
    const { data: result, error: rpcError } = await supabase.rpc('distribute_stock_to_cashier', {
      p_product_id: productId,
      p_cashier_id: cashierId,
      p_quantity: quantity
    });

    if (rpcError) throw rpcError;

    // Record the distribution in history if needed
    const { error: historyError } = await supabase
      .from('stock_history')
      .insert({
        product_id: productId,
        quantity: quantity,
        type: 'distribution',
        from_storage: true,
        to_cashier: cashierId,
        created_by: user.id
      });

    if (historyError) {
      console.error('Error recording history:', historyError);
      // Don't throw here, as the main operation succeeded
    }

    return { success: true };
  } catch (error) {
    console.error('Error distributing stock:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Gagal mendistribusikan stok'
    };
  }
};

export const adjustStock = async (
  productId: string,
  adjustment: StockAdjustment
): Promise<{success: boolean; new_stock: number; error?: string}> => {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Anda harus login terlebih dahulu');

    const quantity = adjustment.type === 'add' ? adjustment.quantity : -adjustment.quantity;

    // Update storage stock
    const { data, error: updateError } = await supabase
      .from('product_storage')
      .update({ 
        storage_stock: quantity,
        updated_at: new Date().toISOString()
      })
      .eq('product_id', productId)
      .select('storage_stock')
      .single();

    if (updateError) throw updateError;
    if (!data) throw new Error('Gagal mengupdate stok');

    // Record adjustment in history
    const { error: historyError } = await supabase
      .from('stock_history')
      .insert({
        product_id: productId,
        quantity: quantity,
        type: 'adjustment',
        reason: adjustment.reason,
        created_by: user.id
      });

    if (historyError) {
      console.error('Error recording history:', historyError);
      // Don't throw here, as the main operation succeeded
    }

    return { 
      success: true, 
      new_stock: data.storage_stock
    };
  } catch (error) {
    console.error('Error adjusting stock:', error);
    return { 
      success: false,
      new_stock: 0,
      error: error instanceof Error ? error.message : 'Gagal menyesuaikan stok'
    };
  }
};