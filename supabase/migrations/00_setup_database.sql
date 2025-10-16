-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create products table
CREATE TABLE IF NOT EXISTS products (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    sku VARCHAR(100) UNIQUE NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    category VARCHAR(100),
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Enable read access for all users" ON products;
DROP POLICY IF EXISTS "Enable insert for authenticated users" ON products;
DROP POLICY IF EXISTS "Enable update for authenticated users" ON products;
DROP POLICY IF EXISTS "Enable delete for authenticated users" ON products;

-- Create policies
CREATE POLICY "Enable read access for all users" ON products
    FOR SELECT USING (true);

CREATE POLICY "Enable insert for authenticated users" ON products
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Enable update for authenticated users" ON products
    FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Enable delete for authenticated users" ON products
    FOR DELETE USING (auth.role() = 'authenticated');

-- Create product_storage table
CREATE TABLE IF NOT EXISTS product_storage (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    product_id UUID REFERENCES products(id),
    storage_stock INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(product_id)
);

-- Enable RLS for product_storage
ALTER TABLE product_storage ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Enable read access for all users" ON product_storage;
DROP POLICY IF EXISTS "Enable insert for authenticated users" ON product_storage;
DROP POLICY IF EXISTS "Enable update for authenticated users" ON product_storage;
DROP POLICY IF EXISTS "Enable delete for authenticated users" ON product_storage;

-- Create policies for product_storage
CREATE POLICY "Enable read access for all users" ON product_storage
    FOR SELECT USING (true);

CREATE POLICY "Enable insert for authenticated users" ON product_storage
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Enable update for authenticated users" ON product_storage
    FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Enable delete for authenticated users" ON product_storage
    FOR DELETE USING (auth.role() = 'authenticated');

-- Create cashier_stock table
CREATE TABLE IF NOT EXISTS cashier_stock (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    product_id UUID REFERENCES products(id),
    cashier_id UUID NOT NULL,
    stock INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(product_id, cashier_id)
);

-- Enable RLS for cashier_stock
ALTER TABLE cashier_stock ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Enable read access for all users" ON cashier_stock;
DROP POLICY IF EXISTS "Enable insert for authenticated users" ON cashier_stock;
DROP POLICY IF EXISTS "Enable update for authenticated users" ON cashier_stock;
DROP POLICY IF EXISTS "Enable delete for authenticated users" ON cashier_stock;

-- Create policies for cashier_stock
CREATE POLICY "Enable read access for all users" ON cashier_stock
    FOR SELECT USING (true);

CREATE POLICY "Enable insert for authenticated users" ON cashier_stock
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Enable update for authenticated users" ON cashier_stock
    FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Enable delete for authenticated users" ON cashier_stock
    FOR DELETE USING (auth.role() = 'authenticated');

-- Drop existing function if exists
DROP FUNCTION IF EXISTS distribute_stock_to_cashier(UUID, UUID, INTEGER);

-- Create distribute_stock_to_cashier function
CREATE OR REPLACE FUNCTION distribute_stock_to_cashier(
    p_product_id UUID,
    p_cashier_id UUID,
    p_quantity INTEGER
)
RETURNS BOOLEAN AS $$
DECLARE
    v_storage_stock INTEGER;
BEGIN
    -- Check storage stock
    SELECT storage_stock INTO v_storage_stock
    FROM product_storage
    WHERE product_id = p_product_id;

    IF v_storage_stock IS NULL OR v_storage_stock < p_quantity THEN
        RAISE EXCEPTION 'Insufficient stock in storage. Available: %, Requested: %', 
            COALESCE(v_storage_stock, 0), p_quantity;
    END IF;

    -- Update storage stock
    UPDATE product_storage
    SET storage_stock = storage_stock - p_quantity,
        updated_at = NOW()
    WHERE product_id = p_product_id;

    -- Update or insert cashier stock
    INSERT INTO cashier_stock (product_id, cashier_id, stock)
    VALUES (p_product_id, p_cashier_id, p_quantity)
    ON CONFLICT (product_id, cashier_id)
    DO UPDATE SET 
        stock = cashier_stock.stock + EXCLUDED.stock,
        updated_at = NOW();

    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;