-- SANJA DREAM DESIGN DATABASE SCHEMA

-- Drop existing tables if they exist (in correct order due to foreign keys)
DROP TABLE IF EXISTS order_tracking_epoxy CASCADE;
DROP TABLE IF EXISTS order_items_epoxy CASCADE;
DROP TABLE IF EXISTS orders_epoxy CASCADE;
DROP TABLE IF EXISTS cart_items_epoxy CASCADE;
DROP TABLE IF EXISTS wishlist_epoxy CASCADE;
DROP TABLE IF EXISTS product_images_epoxy CASCADE;
DROP TABLE IF EXISTS products_epoxy CASCADE;
DROP TABLE IF EXISTS subcategories_epoxy CASCADE;
DROP TABLE IF EXISTS categories_epoxy CASCADE;
DROP TABLE IF EXISTS loyalty_points_epoxy CASCADE;
DROP TABLE IF EXISTS users_epoxy CASCADE;

-- Users table
CREATE TABLE users_epoxy (
    user_id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    role VARCHAR(20) DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
    loyalty_points INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Loyalty points history
CREATE TABLE loyalty_points_epoxy (
    points_id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users_epoxy(user_id) ON DELETE CASCADE,
    points_earned INTEGER NOT NULL,
    points_spent INTEGER DEFAULT 0,
    reason VARCHAR(255),
    order_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Categories table
CREATE TABLE categories_epoxy (
    category_id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    icon VARCHAR(50),
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Subcategories table
CREATE TABLE subcategories_epoxy (
    subcategory_id SERIAL PRIMARY KEY,
    category_id INTEGER REFERENCES categories_epoxy(category_id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    icon VARCHAR(50),
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Products table
CREATE TABLE products_epoxy (
    product_id SERIAL PRIMARY KEY,
    subcategory_id INTEGER REFERENCES subcategories_epoxy(subcategory_id),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) NOT NULL,
    sale_price DECIMAL(10, 2),
    stock_quantity INTEGER DEFAULT 0,
    is_featured BOOLEAN DEFAULT false,
    is_new BOOLEAN DEFAULT false,
    is_on_sale BOOLEAN DEFAULT false,
    views_count INTEGER DEFAULT 0,
    rating DECIMAL(3, 2) DEFAULT 0,
    reviews_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Product images table
CREATE TABLE product_images_epoxy (
    image_id SERIAL PRIMARY KEY,
    product_id INTEGER REFERENCES products_epoxy(product_id) ON DELETE CASCADE,
    image_url VARCHAR(500) NOT NULL,
    is_primary BOOLEAN DEFAULT false,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Wishlist table
CREATE TABLE wishlist_epoxy (
    wishlist_id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users_epoxy(user_id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products_epoxy(product_id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, product_id)
);

-- Cart items table
CREATE TABLE cart_items_epoxy (
    cart_id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users_epoxy(user_id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products_epoxy(product_id) ON DELETE CASCADE,
    quantity INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, product_id)
);

-- Orders table
CREATE TABLE orders_epoxy (
    order_id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users_epoxy(user_id),
    order_number VARCHAR(50) UNIQUE NOT NULL,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled')),
    total_amount DECIMAL(10, 2) NOT NULL,
    discount_amount DECIMAL(10, 2) DEFAULT 0,
    points_used INTEGER DEFAULT 0,
    points_earned INTEGER DEFAULT 0,
    
    -- Shipping information
    shipping_first_name VARCHAR(100) NOT NULL,
    shipping_last_name VARCHAR(100) NOT NULL,
    shipping_address VARCHAR(255) NOT NULL,
    shipping_city VARCHAR(100) NOT NULL,
    shipping_postal_code VARCHAR(20) NOT NULL,
    shipping_phone VARCHAR(20) NOT NULL,
    shipping_email VARCHAR(255),
    
    -- Additional info
    notes TEXT,
    payment_method VARCHAR(50) DEFAULT 'cash_on_delivery',
    tracking_number VARCHAR(100),
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Order items table
CREATE TABLE order_items_epoxy (
    order_item_id SERIAL PRIMARY KEY,
    order_id INTEGER REFERENCES orders_epoxy(order_id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products_epoxy(product_id),
    product_name VARCHAR(255) NOT NULL,
    quantity INTEGER NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Order tracking table (Real-time tracking)
CREATE TABLE order_tracking_epoxy (
    tracking_id SERIAL PRIMARY KEY,
    order_id INTEGER REFERENCES orders_epoxy(order_id) ON DELETE CASCADE,
    status VARCHAR(50) NOT NULL,
    location VARCHAR(255),
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for better performance
CREATE INDEX idx_products_subcategory ON products_epoxy(subcategory_id);
CREATE INDEX idx_products_featured ON products_epoxy(is_featured);
CREATE INDEX idx_products_sale ON products_epoxy(is_on_sale);
CREATE INDEX idx_orders_user ON orders_epoxy(user_id);
CREATE INDEX idx_orders_status ON orders_epoxy(status);
CREATE INDEX idx_cart_user ON cart_items_epoxy(user_id);
CREATE INDEX idx_wishlist_user ON wishlist_epoxy(user_id);
CREATE INDEX idx_loyalty_user ON loyalty_points_epoxy(user_id);
CREATE INDEX idx_tracking_order ON order_tracking_epoxy(order_id);

-- Insert initial categories
INSERT INTO categories_epoxy (name, slug, description, icon, display_order) VALUES
('Nakit', 'nakit', 'Ručno izrađen epoxy nakit - minđuše, narukvice, ogrlice i prstenje', '💍', 1),
('Kućna Dekoracija', 'kucna-dekoracija', 'Dekorativni komadi za vaš dom - podmetači, svećnjaci i ukrasni elementi', '🏠', 2),
('Privesci', 'privesci', 'Personalizovani privesci za ključeve, torbe i više', '🔑', 3);

-- Insert subcategories for Nakit
INSERT INTO subcategories_epoxy (category_id, name, slug, description, icon, display_order) VALUES
(1, 'Minđuše', 'mindjuse', 'Elegantne minđuše u različitim stilovima', '✨', 1),
(1, 'Narukvice', 'narukvice', 'Prelepe narukvice za svaku priliku', '📿', 2),
(1, 'Ogrlice', 'ogrlice', 'Moderne ogrlice sa epoxy detaljima', '🌙', 3),
(1, 'Prstenje', 'prstenje', 'Unikatni prstenovi', '💎', 4);

-- Insert subcategories for Kućna Dekoracija
INSERT INTO subcategories_epoxy (category_id, name, slug, description, icon, display_order) VALUES
(2, 'Podmetači', 'podmetaci', 'Funkcionalni i dekorativni podmetači', '🍵', 1),
(2, 'Svećnjaci', 'svecnjaci', 'Elegantni svećnjaci', '🕯️', 2),
(2, 'Ukrasni Elementi', 'ukrasni-elementi', 'Razni dekorativni komadi', '🎨', 3);

-- Insert subcategories for Privesci
INSERT INTO subcategories_epoxy (category_id, name, slug, description, icon, display_order) VALUES
(3, 'Za Ključeve', 'za-kljuceve', 'Privesci za ključeve', '🔑', 1),
(3, 'Za Torbe', 'za-torbe', 'Privesci za torbe', '👜', 2),
(3, 'Personalizovani', 'personalizovani', 'Privesci po želji', '✏️', 3);

-- Insert sample products
INSERT INTO products_epoxy (subcategory_id, name, slug, description, price, sale_price, stock_quantity, is_featured, is_new, is_on_sale) VALUES
-- Minđuše
(1, 'Cvetne minđuše sa zlatnim listićima', 'cvetne-mindjuse-zlatni-listici', 'Prelepe cvetne minđuše ručno rađene sa epoxy smolom i zlatnim listićima. Svaki par je jedinstven.', 14.99, NULL, 15, true, true, false),
(1, 'Ocean wave minđuše', 'ocean-wave-mindjuse', 'Inspirisane talasima mora, ove minđuše donose mir i eleganciju.', 16.99, 13.99, 10, true, false, true),
(1, 'Lila lavanda minđuše', 'lila-lavanda-mindjuse', 'Minđuše u bojama lavande sa srebrnim detaljima.', 12.99, NULL, 20, false, true, false),

-- Narukvice
(2, 'Ocean wave narukvica', 'ocean-wave-narukvica', 'Narukvica sa talasima mora zarobljenim u epoxy smoli.', 12.99, NULL, 18, true, false, false),
(2, 'Sakura narukvica', 'sakura-narukvica', 'Prelepa narukvica sa cvetovima japanske trešnje.', 15.99, NULL, 12, false, true, false),

-- Ogrlice
(3, 'Leptir ogrlica u lavandi', 'leptir-ogrlica-lavanda', 'Nežna ogrlica sa epoxy leptirićem u lavanda nijansama.', 19.99, 15.99, 8, true, false, true),
(3, 'Mesečeva ogrlica', 'meseceva-ogrlica', 'Mistična ogrlica sa mesečinom i zvezdama.', 22.99, NULL, 10, true, true, false),

-- Prstenje
(4, 'Zvezdana prašina prsten', 'zvezdana-prasina-prsten', 'Prsten sa zvezdanom prašinom zarobljenom u epoxy smoli.', 11.99, NULL, 25, true, true, false),
(4, 'Rosa prsten', 'rosa-prsten', 'Elegantni prsten u boji rose gold sa detaljima.', 13.99, NULL, 15, false, false, false);

-- Insert sample product images (placeholder URLs)
INSERT INTO product_images_epoxy (product_id, image_url, is_primary, display_order) VALUES
(1, '/images/products/mindjuse-1-main.jpg', true, 1),
(1, '/images/products/mindjuse-1-alt1.jpg', false, 2),
(2, '/images/products/mindjuse-2-main.jpg', true, 1),
(3, '/images/products/mindjuse-3-main.jpg', true, 1),
(4, '/images/products/narukvica-1-main.jpg', true, 1),
(5, '/images/products/narukvica-2-main.jpg', true, 1),
(6, '/images/products/ogrlica-1-main.jpg', true, 1),
(7, '/images/products/ogrlica-2-main.jpg', true, 1),
(8, '/images/products/prsten-1-main.jpg', true, 1),
(9, '/images/products/prsten-2-main.jpg', true, 1);

-- Create admin user (password: admin123 - change this in production!)
-- Password hash for 'admin123' using bcrypt
INSERT INTO users_epoxy (email, password_hash, first_name, last_name, role) VALUES
('admin@sanjadreamdesign.com', '$2a$10$xCQ4PZQH7YVhZYNZJnPmN.QX4JZKZJJLmJ5L5L5L5L5L5L5L5L5L5.', 'Admin', 'Sanja', 'admin');

-- Note: Replace the password hash above with actual bcrypt hash of your admin password

-- Email verification table
CREATE TABLE IF NOT EXISTS email_verifications_epoxy (
  verification_id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users_epoxy(user_id) ON DELETE CASCADE,
  verification_code VARCHAR(6) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Add email_verified column to users
ALTER TABLE users_epoxy ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT FALSE;

-- Password reset tokens table
CREATE TABLE IF NOT EXISTS password_resets_epoxy (
  reset_id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users_epoxy(user_id) ON DELETE CASCADE,
  reset_token VARCHAR(255) NOT NULL UNIQUE,
  expires_at TIMESTAMP NOT NULL,
  used BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_password_resets_token ON password_resets_epoxy(reset_token);
CREATE INDEX IF NOT EXISTS idx_email_verifications_user ON email_verifications_epoxy(user_id);
