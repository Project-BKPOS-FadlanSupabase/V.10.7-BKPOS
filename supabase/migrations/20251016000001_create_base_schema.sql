-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create base tables if not exists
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

-- Create product storage table if not exists
CREATE TABLE IF NOT EXISTS product_storage (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    product_id UUID REFERENCES products(id),
    storage_stock INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(product_id)
);

-- Create cashier stock table if not exists
CREATE TABLE IF NOT EXISTS cashier_stock (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    product_id UUID REFERENCES products(id),
    cashier_id UUID NOT NULL,
    stock INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(product_id, cashier_id)
);

-- Create stock distribution function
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
        RAISE EXCEPTION 'Stok di gudang tidak mencukupi. Tersedia: %, Diminta: %', 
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