-- ============================================================================
-- PROSIX SPORTS - POSTGRESQL DATABASE SCHEMA (prosix_db)
-- Scope: products, inquiries, admin_users, categories
-- ============================================================================

-- 1. Categories Table
CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Products Table
CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    sku VARCHAR(50) UNIQUE,
    price NUMERIC(10, 2) NOT NULL DEFAULT 120.00,
    sport VARCHAR(100) DEFAULT '7v7 Football',
    category VARCHAR(100) DEFAULT 'New Arrivals',
    image TEXT DEFAULT '',
    description TEXT,
    sizes_available JSONB DEFAULT '["Youth S","Youth M","Youth L","Adult S","Adult M","Adult L","Adult XL","Adult 2XL","Adult 3XL"]',
    type VARCHAR(50) DEFAULT 'model',
    is_featured BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Customer Inquiries & Leads Table
CREATE TABLE IF NOT EXISTS inquiries (
    id SERIAL PRIMARY KEY,
    type VARCHAR(50) DEFAULT 'Contact Form',
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(100),
    sport VARCHAR(100),
    subject VARCHAR(255),
    message TEXT NOT NULL,
    project_details TEXT,
    budget_range VARCHAR(100),
    status VARCHAR(50) DEFAULT 'new',
    reply_notes TEXT,
    replied_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Admin Users Table
CREATE TABLE IF NOT EXISTS admin_users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'superadmin',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Storefront Hero Slides Table
CREATE TABLE IF NOT EXISTS storefront_hero (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    subtitle TEXT,
    btn_text VARCHAR(100) DEFAULT 'Shop The Collection',
    btn_link VARCHAR(255) DEFAULT 'catalogue.html',
    banner_image TEXT DEFAULT '',
    athlete_image TEXT DEFAULT '',
    slide_order INT DEFAULT 1,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Storefront Season Special Offers Table (Main Section Heading)
CREATE TABLE IF NOT EXISTS storefront_offers (
    id SERIAL PRIMARY KEY,
    heading VARCHAR(255) DEFAULT 'SEASON SPECIAL OFFERS',
    subheading TEXT DEFAULT 'Save up to 40% on select bulk team packages and seasonal uniform designs',
    featured_title VARCHAR(255) DEFAULT 'PRO TEAM STARTER KIT',
    featured_desc TEXT DEFAULT 'Includes home & away custom jerseys, team hoodies, and matching shorts.',
    featured_btn_text VARCHAR(100) DEFAULT 'GET PACKAGE QUOTE',
    featured_btn_link VARCHAR(255) DEFAULT 'placeorder.html',
    featured_image TEXT DEFAULT '',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6b. Storefront Multiple Featured Deal Banners Table
CREATE TABLE IF NOT EXISTS storefront_featured_banners (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL DEFAULT 'PRO TEAM STARTER KIT',
    description TEXT DEFAULT 'Includes home & away custom jerseys, team hoodies, and matching shorts.',
    btn_text VARCHAR(100) DEFAULT 'GET PACKAGE QUOTE',
    btn_link VARCHAR(255) DEFAULT 'placeorder.html',
    banner_image TEXT DEFAULT '',
    banner_order INT DEFAULT 1,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Storefront Special Deal Cards Table (The 6 Deals)
CREATE TABLE IF NOT EXISTS storefront_deal_cards (
    id SERIAL PRIMARY KEY,
    badge VARCHAR(50) NOT NULL,
    title VARCHAR(255) DEFAULT 'Deal Jersey',
    image TEXT NOT NULL,
    link_url VARCHAR(255) DEFAULT 'catalogue.html',
    card_order INT DEFAULT 1,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. Customer Orders & Shipments Table
CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    order_number VARCHAR(50) UNIQUE NOT NULL,
    customer_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(100),
    team_name VARCHAR(255),
    sport VARCHAR(100) DEFAULT 'General Sportswear',
    delivery_date DATE,
    items_count INT DEFAULT 1,
    total NUMERIC(10, 2) DEFAULT 0.00,
    status VARCHAR(50) DEFAULT 'Order Received',
    tracking_carrier VARCHAR(100) DEFAULT 'FedEx Priority Freight',
    tracking_number VARCHAR(100) DEFAULT '',
    tracking_status_text TEXT DEFAULT '',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. Custom Artwork Requests Table
CREATE TABLE IF NOT EXISTS artwork_requests (
    id SERIAL PRIMARY KEY,
    request_number VARCHAR(50) UNIQUE NOT NULL,
    customer_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(100),
    team_name VARCHAR(255),
    sport VARCHAR(100),
    aesthetic VARCHAR(100) DEFAULT 'Custom',
    products_needed TEXT DEFAULT 'Jerseys',
    notes TEXT,
    status VARCHAR(50) DEFAULT 'Designer Assigned',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 10. Site Settings (Footer, Contacts, Timings, About Info)
CREATE TABLE IF NOT EXISTS site_settings (
    id INT PRIMARY KEY DEFAULT 1,
    site_name VARCHAR(255) DEFAULT 'Snowtop Sports',
    phone VARCHAR(100) DEFAULT '+92 304 0999605',
    whatsapp VARCHAR(100) DEFAULT '+92 304 0999605',
    email VARCHAR(255) DEFAULT 'snowtopsports@gmail.com',
    address TEXT DEFAULT 'Defence Road, Near GEPCO Office, Sialkot, Pakistan',
    worldwide_shipping TEXT DEFAULT 'Worldwide Express Delivery (USA, UK, Europe, Australia)',
    working_hours_weekday VARCHAR(255) DEFAULT 'Monday – Saturday: 09:00 – 20:00 PKT',
    working_hours_weekend VARCHAR(255) DEFAULT 'Sunday: Production Only',
    support_hours VARCHAR(255) DEFAULT 'WhatsApp Support: 24/7 Available',
    dispatch_info VARCHAR(255) DEFAULT 'Order Dispatch: Worldwide Daily',
    about_text TEXT DEFAULT 'Premier manufacturer & exporter of 100% bespoke sublimated sports uniforms, compression wear, rashguards, and tournament teamwear direct from our Sialkot factory floor.',
    turnaround_badge VARCHAR(100) DEFAULT '10-14 Days Turnaround',
    factory_badge VARCHAR(100) DEFAULT 'Factory Direct',
    proofs_badge VARCHAR(100) DEFAULT 'Free 3D Proofs',
    copyright_text VARCHAR(255) DEFAULT '© 2026 Snowtop Sports. All Rights Reserved. Precision Custom Sportswear & Sublimated Teamwear.',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_products_sport ON products(sport);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_inquiries_status ON inquiries(status);
CREATE INDEX IF NOT EXISTS idx_inquiries_type ON inquiries(type);
CREATE INDEX IF NOT EXISTS idx_categories_name ON categories(name);
CREATE INDEX IF NOT EXISTS idx_deal_cards_order ON storefront_deal_cards(card_order);
CREATE INDEX IF NOT EXISTS idx_hero_order ON storefront_hero(slide_order);
CREATE INDEX IF NOT EXISTS idx_orders_order_number ON orders(order_number);
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(email);

-- Initial Base Records (Safe on conflict)
INSERT INTO site_settings (id, site_name, phone, whatsapp, email, address, worldwide_shipping, working_hours_weekday, working_hours_weekend, support_hours, dispatch_info, about_text, turnaround_badge, factory_badge, proofs_badge, copyright_text)
VALUES (1, 'Snowtop Sports', '+92 304 0999605', '+92 304 0999605', 'snowtopsports@gmail.com', 'Defence Road, Near GEPCO Office, Sialkot, Pakistan', 'Worldwide Express Delivery (USA, UK, Europe, Australia)', 'Monday – Saturday: 09:00 – 20:00 PKT', 'Sunday: Production Only', 'WhatsApp Support: 24/7 Available', 'Order Dispatch: Worldwide Daily', 'Premier manufacturer & exporter of 100% bespoke sublimated sports uniforms, compression wear, rashguards, and tournament teamwear direct from our Sialkot factory floor.', '10-14 Days Turnaround', 'Factory Direct', 'Free 3D Proofs', '© 2026 Snowtop Sports. All Rights Reserved. Precision Custom Sportswear & Sublimated Teamwear.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO orders (order_number, customer_name, email, phone, team_name, sport, delivery_date, items_count, total, status, tracking_carrier, tracking_number, tracking_status_text, notes)
VALUES ('PO-394812', 'Coach Marcus Clark', 'coach@raptors.com', '+1 (555) 431-8910', 'Texas Raptors 7v7', '7v7 Football', '2026-10-28', 24, 2880.00, 'In Transit', 'FedEx Priority Freight', '783921049281', 'Your shipment has departed the distribution hub in Dallas, TX. Estimated delivery on Tuesday by 4:30 PM.', 'Home & Away Sublimated Compression Tops & Shorts')
ON CONFLICT (order_number) DO NOTHING;
INSERT INTO storefront_offers (id, heading, subheading, featured_title, featured_desc, featured_btn_text, featured_btn_link, featured_image)
VALUES (1, 'SEASON SPECIAL OFFERS', 'Save up to 40% on select bulk team packages and seasonal uniform designs', '', '', 'GET PACKAGE QUOTE', 'placeorder.html', '')
ON CONFLICT (id) DO NOTHING;

INSERT INTO categories (name, slug, description)
VALUES 
  ('Best Sellers', 'best-sellers', 'Top performing uniform sets'),
  ('New Arrivals', 'new-arrivals', 'Latest uniform releases'),
  ('Compression Wear', 'compression-wear', 'High-flex compression shirts & tights'),
  ('Team Uniforms', 'team-uniforms', 'Custom team kits & practice uniforms'),
  ('Outerwear & Warmups', 'outerwear-warmups', 'Sideline jackets, hoodies & tracksuits')
ON CONFLICT (name) DO NOTHING;

INSERT INTO admin_users (username, email, password_hash, role)
VALUES ('murtza', 'murtza@gmail.com', 'c256808d6a23e034b0f70dba55e16e5e:e3b6a7b46bc948f662720f8adbef6a7de6e30013691f2e1ff7a23f900a1a2f6a53651d6b7314dcbb3f0d2787f791f7ab9d0df5e968669e0d2f6f32b1a1726aaa', 'superadmin')
ON CONFLICT (username) DO UPDATE SET email = EXCLUDED.email, password_hash = EXCLUDED.password_hash;
ON CONFLICT (username) DO NOTHING;

