import { supabase } from '../src/lib/db';

async function setupDatabase() {
  try {
    // Create products table
    const { error: productsError } = await supabase.rpc('create_products_table');
    if (productsError) throw productsError;
    console.log('Products table created successfully');

    // Create product_storage table
    const { error: storageError } = await supabase.rpc('create_product_storage_table');
    if (storageError) throw storageError;
    console.log('Product storage table created successfully');

    // Create cashier_stock table
    const { error: cashierError } = await supabase.rpc('create_cashier_stock_table');
    if (cashierError) throw cashierError;
    console.log('Cashier stock table created successfully');

    // Create distribute stock function
    const { error: functionError } = await supabase.rpc('create_distribute_stock_function');
    if (functionError) throw functionError;
    console.log('Distribute stock function created successfully');

  } catch (error) {
    console.error('Error setting up database:', error);
  }
}

setupDatabase();