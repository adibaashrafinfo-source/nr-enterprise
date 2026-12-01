-- CMS: editable website content (run once in phpMyAdmin)
CREATE TABLE IF NOT EXISTS site_content (
  content_key    VARCHAR(80) NOT NULL,
  content_value  MEDIUMTEXT NULL,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (content_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
