-- Enable UUID extension if not exists
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create or replace distribute stock function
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