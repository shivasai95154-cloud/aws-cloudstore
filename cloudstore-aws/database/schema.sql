CREATE DATABASE IF NOT EXISTS cloudstore
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE cloudstore;

CREATE TABLE IF NOT EXISTS products (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(160) NOT NULL,
  category VARCHAR(80) NOT NULL,
  description TEXT,
  price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  stock INT NOT NULL DEFAULT 0,
  image_url VARCHAR(500),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_products_category (category),
  INDEX idx_products_name (name)
) ENGINE=InnoDB;

INSERT INTO products (name, category, description, price, stock, image_url) VALUES
('Studio Wireless Headphones', 'Audio', 'Comfortable over-ear headphones with rich, balanced sound.', 129.99, 24, 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=900'),
('Mechanical Keyboard', 'Accessories', 'Tactile mechanical keyboard for focused work and play.', 89.50, 18, 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=900'),
('Smart Fitness Watch', 'Wearables', 'Everyday activity tracking with a bright, crisp display.', 149.00, 31, 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900'),
('Minimal Desk Lamp', 'Home Office', 'Warm adjustable lighting for your desk setup.', 45.00, 42, 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=900'),
('Portable Bluetooth Speaker', 'Audio', 'Compact speaker with clear sound for your everyday carry.', 59.99, 27, 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=900'),
('Everyday Backpack', 'Lifestyle', 'Clean, durable backpack with room for your essentials.', 74.95, 15, 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=900'),
('USB-C Hub', 'Accessories', 'Multi-port USB-C hub for a tidy workstation.', 39.99, 50, 'https://images.unsplash.com/photo-1625842268584-8f3296236760?w=900'),
('Running Sneakers', 'Lifestyle', 'Lightweight everyday trainers with a cushioned sole.', 110.00, 12, 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=900')
ON DUPLICATE KEY UPDATE name = VALUES(name);
