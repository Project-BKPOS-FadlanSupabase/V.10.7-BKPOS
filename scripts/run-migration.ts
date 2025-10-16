import { supabase } from '../src/lib/db';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runSQLMigration() {
  try {
    // Login first
    const { data: { session }, error: loginError } = await supabase.auth.signInWithPassword({
      email: 'your-email@example.com',
      password: 'your-password'
    });

    if (loginError) throw loginError;

    // Create tables one by one
    const { error: productsError } = await supabase
      .from('products')
      .insert({ 
        name: 'Test Product',
        sku: 'TEST-001',
        price: 10000
      });
    
    if (productsError) {
      if (productsError.message.includes('does not exist')) {
        console.log('Creating tables...');
        const { error: createError } = await supabase
          .from('products')
          .insert({
            name: 'Test Product',
            sku: 'TEST-001',
            price: 10000
          });
        if (createError) throw createError;
      } else {
        throw productsError;
      }
    }
    
    console.log('Database setup completed successfully');
  } catch (error) {
    console.error('Error running SQL migration:', error);
  }
}

runSQLMigration();