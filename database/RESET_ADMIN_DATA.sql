-- =====================================================================
-- NR Enterprise OPC — FRESH START for the admin panel
-- !!! THIS DELETES DATA AND CANNOT BE UNDONE. Export a backup first:
--     phpMyAdmin -> your database -> Export -> Go.
-- Run in phpMyAdmin -> your database -> SQL tab.
--
-- PART A (always runs): removes customers, suppliers, sales orders,
--   invoices, challans, payments, purchases, stock history, enquiries,
--   activity log, login/reset tokens and restarts document numbers
--   (INV-0001, SO-0001 ...).
-- KEPT: admin users + passwords, company settings, website content (CMS),
--   clients, certifications, units, categories, products, variants, photos.
--
-- PART B (optional): remove the product catalogue too. Remove the two
--   "-- " in front of the lines under PART B to run it.
-- =====================================================================
SET FOREIGN_KEY_CHECKS = 0;

-- PART A
TRUNCATE TABLE payments;
TRUNCATE TABLE invoice_items;
TRUNCATE TABLE delivery_challan_items;
TRUNCATE TABLE delivery_challans;
TRUNCATE TABLE invoices;
TRUNCATE TABLE sales_order_items;
TRUNCATE TABLE sales_orders;
TRUNCATE TABLE supplier_payments;
TRUNCATE TABLE purchase_order_items;
TRUNCATE TABLE purchase_orders;
TRUNCATE TABLE stock_movements;
TRUNCATE TABLE supplier_products;
TRUNCATE TABLE suppliers;
TRUNCATE TABLE customers;
TRUNCATE TABLE enquiries;
TRUNCATE TABLE activity_log;
TRUNCATE TABLE login_attempts;
TRUNCATE TABLE password_resets;
UPDATE doc_counters SET last_number = 0;

-- PART B (optional: wipes ALL products, variants, costs and photos)
-- TRUNCATE TABLE variant_costs; TRUNCATE TABLE product_variants; TRUNCATE TABLE product_images; TRUNCATE TABLE products;

SET FOREIGN_KEY_CHECKS = 1;
