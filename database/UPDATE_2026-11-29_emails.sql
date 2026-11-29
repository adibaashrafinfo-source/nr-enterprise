-- Run once in phpMyAdmin: updates the company emails shown in footer/invoices.
UPDATE company_settings SET emails='["info@nrenterpriseopc.com", "razwan@nrenterpriseopc.com", "Shathi@nrenterpriseopc.com", "cs@nrenterpriseopc.com", "saymun@nrenterpriseopc.com", "nazmul@nrenterpriseopc.com"]' WHERE id=1;
