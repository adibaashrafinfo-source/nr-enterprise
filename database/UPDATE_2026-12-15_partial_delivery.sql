-- NR Enterprise OPC: partial deliveries on delivery challans.
-- Optional: the site creates this table by itself on first use. Safe to run more than once.

CREATE TABLE IF NOT EXISTS delivery_challan_items (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  challan_id       BIGINT UNSIGNED NOT NULL,
  invoice_item_id  BIGINT UNSIGNED NOT NULL,
  quantity         DECIMAL(14,3) NOT NULL,
  PRIMARY KEY (id),
  KEY idx_dci_challan (challan_id),
  KEY idx_dci_item (invoice_item_id),
  CONSTRAINT fk_dci_challan FOREIGN KEY (challan_id) REFERENCES delivery_challans(id) ON DELETE CASCADE,
  CONSTRAINT fk_dci_item FOREIGN KEY (invoice_item_id) REFERENCES invoice_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
