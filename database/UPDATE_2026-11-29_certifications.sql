-- Run in phpMyAdmin on the live database (after holder_confirmed column exists; it is in NRE_mysql_schema.sql).
-- Safe to run once: replaces the 6 certification rows with logo + description, published.
ALTER TABLE certifications ADD COLUMN IF NOT EXISTS holder_confirmed TINYINT(1) NOT NULL DEFAULT 0;
DELETE FROM certifications;
INSERT INTO certifications (name,description,logo_url,sort_order,is_published,holder_confirmed) VALUES
('OEKO-TEX Standard 100','Our labels are tested for harmful substances and are harmless to humans in ecological terms.','/assets/certs/oeko-tex.png',1,1,1),
('Forest Stewardship Council (FSC)','FSC certified paper made with materials from sustainably managed forests and/or recycled sources.','/assets/certs/fsc.png',2,1,1),
('Global Recycled Standard (GRS)','Certification that verifies the origins of recycled materials, supporting transparency and traceability.','/assets/certs/grs.png',3,1,1),
('amfori BSCI','Social compliance certification that assesses workplace standards across the entire supply chain.','/assets/certs/amfori-bsci.png',4,1,1),
('ISO 9001:2015 (QMS)','The international quality management system standard for consistently meeting customer and regulatory requirements.','/assets/certs/iso-9001.svg',5,1,1),
('SEDEX / SMETA','Sedex Members Ethical Trade Audit, one of the most widely used ethical audit formats in the world.','/assets/certs/sedex.png',6,1,1);
