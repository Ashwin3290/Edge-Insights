INSERT INTO products (product_name, category, price, specifications, warranty_months) VALUES
('UltraView 4K Monitor 27"', 'Monitors', 349.99, '4K Resolution, IPS Panel, 144Hz, HDR10', 36),
('TechPro Gaming Laptop', 'Laptops', 1299.99, 'Intel i7, 16GB RAM, RTX 4060, 1TB SSD', 24),
('SmartHome Hub Pro', 'IoT Devices', 149.99, 'WiFi 6, Zigbee, Z-Wave, Voice Control', 12),
('Wireless Mechanical Keyboard', 'Peripherals', 89.99, 'RGB Backlit, Cherry MX Switches, USB-C', 24),
('Pro Webcam 1080p', 'Peripherals', 79.99, 'Full HD, Auto Focus, Noise Cancellation', 18),
('PowerStation Battery Bank', 'Accessories', 199.99, '50000mAh, Fast Charge, Solar Panel', 24),
('Studio Headphones Pro', 'Audio', 249.99, 'Active Noise Cancelling, 40mm Drivers, Wireless', 24),
('Smart LED Bulb 4-Pack', 'IoT Devices', 39.99, '16M Colors, WiFi, Voice Control, Dimmable', 12),
('USB-C Docking Station', 'Accessories', 129.99, 'Dual 4K Display, 100W Power Delivery, 10 Ports', 36),
('Ergonomic Mouse Wireless', 'Peripherals', 49.99, 'Vertical Design, 6 Buttons, 2400 DPI', 18),
('Smart Security Camera', 'IoT Devices', 99.99, '1080p, Night Vision, Motion Detection, Cloud Storage', 24),
('Portable SSD 2TB', 'Storage', 189.99, 'USB 3.2, 1050MB/s Read, Shock Resistant', 60),
('Bluetooth Speaker Waterproof', 'Audio', 69.99, '360° Sound, IPX7, 20hr Battery, USB-C', 12),
('Cable Management Kit', 'Accessories', 24.99, '50pc Set, Adhesive Clips, Cable Sleeves', 6),
('Desktop Microphone USB', 'Audio', 119.99, 'Cardioid Pattern, Pop Filter, Shock Mount', 24);

INSERT INTO customers (customer_name, email, phone, company, address, city, country, customer_type) VALUES
('John Smith', 'john.smith@email.com', '+1-555-0101', 'TechStart Inc', '123 Tech Lane', 'San Francisco', 'USA', 'Business'),
('Sarah Johnson', 'sarah.j@email.com', '+1-555-0102', NULL, '456 Home St', 'Austin', 'USA', 'Individual'),
('Michael Chen', 'm.chen@corp.com', '+1-555-0103', 'Global Solutions Ltd', '789 Business Blvd', 'New York', 'USA', 'Business'),
('Emily Rodriguez', 'emily.r@email.com', '+1-555-0104', NULL, '321 Maple Ave', 'Seattle', 'USA', 'Individual'),
('David Kim', 'david.kim@startup.io', '+1-555-0105', 'InnovateTech', '654 Innovation Dr', 'Boston', 'USA', 'Business'),
('Lisa Anderson', 'l.anderson@email.com', '+1-555-0106', NULL, '987 Oak Street', 'Denver', 'USA', 'Individual'),
('Robert Taylor', 'robert.t@enterprise.com', '+1-555-0107', 'MegaCorp Industries', '147 Corporate Way', 'Chicago', 'USA', 'Business'),
('Jennifer White', 'jen.white@email.com', '+1-555-0108', NULL, '258 Pine Road', 'Portland', 'USA', 'Individual'),
('James Wilson', 'j.wilson@tech.com', '+1-555-0109', 'Digital Dynamics', '369 Tech Plaza', 'San Jose', 'USA', 'Business'),
('Amanda Martinez', 'amanda.m@email.com', '+1-555-0110', NULL, '741 Elm Circle', 'Miami', 'USA', 'Individual'),
('Christopher Lee', 'chris.lee@solutions.net', '+1-555-0111', 'Smart Solutions Co', '852 Business Center', 'Atlanta', 'USA', 'Business'),
('Michelle Brown', 'michelle.b@email.com', '+1-555-0112', NULL, '963 Cedar Lane', 'Phoenix', 'USA', 'Individual');

INSERT INTO suppliers (supplier_name, contact_person, email, phone, address, city, country, product_categories, rating, partnership_since) VALUES
('ComponentTech Global', 'Alice Wang', 'alice.wang@componenttech.com', '+86-555-1001', '88 Electronics Park', 'Shenzhen', 'China', 'Monitors, Laptops, Peripherals', 4.7, '2020-03-15'),
('SmartDevices Ltd', 'Bob Kumar', 'bob.kumar@smartdevices.in', '+91-555-2001', 'Tech Hub Building 5', 'Bangalore', 'India', 'IoT Devices, Smart Home', 4.5, '2021-06-22'),
('AudioElectronics Inc', 'Carlos Rivera', 'carlos.r@audioelec.com', '+1-555-3001', '456 Sound Avenue', 'Los Angeles', 'USA', 'Audio, Headphones, Speakers', 4.8, '2019-01-10'),
('PowerSupply Solutions', 'Diana Chen', 'diana.chen@powersupply.tw', '+886-555-4001', 'Industrial Zone 7', 'Taipei', 'Taiwan', 'Accessories, Power Banks, Cables', 4.6, '2020-11-30'),
('DataStorage Masters', 'Erik Hansen', 'erik.hansen@datastoragem.dk', '+45-555-5001', 'Innovation Street 23', 'Copenhagen', 'Denmark', 'Storage, SSDs, Memory', 4.9, '2018-07-14'),
('PeripheralPro Manufacturing', 'Fatima Ali', 'fatima.ali@peripheralpro.ae', '+971-555-6001', 'Tech Free Zone', 'Dubai', 'UAE', 'Keyboards, Mice, Webcams', 4.4, '2021-09-05'),
('DisplayTech Corporation', 'George Park', 'george.park@displaytech.kr', '+82-555-7001', 'Digital Complex 99', 'Seoul', 'South Korea', 'Monitors, Displays, Screens', 4.8, '2019-04-18');

INSERT INTO inventory (product_id, warehouse_location, quantity_available, quantity_reserved, reorder_level, last_restocked) VALUES
-- Product 1 - UltraView 4K Monitor 27"
(1, 'Warehouse A - East', 245, 12, 50, '2024-09-15 10:30:00'),
(1, 'Warehouse B - West', 189, 8, 40, '2024-08-22 14:15:00'),

-- Product 2 - TechPro Gaming Laptop
(2, 'Warehouse A - East', 156, 25, 30, '2024-09-28 09:45:00'),
(2, 'Warehouse C - Central', 203, 15, 35, '2024-09-10 16:20:00'),

-- Product 3 - SmartHome Hub Pro
(3, 'Warehouse B - West', 312, 18, 60, '2024-08-30 11:10:00'),
(3, 'Warehouse C - Central', 278, 22, 55, '2024-09-05 13:25:00'),

-- Product 4 - Wireless Mechanical Keyboard
(4, 'Warehouse A - East', 167, 9, 45, '2024-09-12 08:30:00'),
(4, 'Warehouse B - West', 234, 14, 50, '2024-08-18 15:40:00'),

-- Product 5 - Pro Webcam 1080p
(5, 'Warehouse A - East', 198, 11, 40, '2024-09-20 12:15:00'),
(5, 'Warehouse C - Central', 145, 7, 35, '2024-08-25 10:50:00'),

-- Product 6 - PowerStation Battery Bank
(6, 'Warehouse B - West', 289, 19, 65, '2024-09-08 14:30:00'),
(6, 'Warehouse C - Central', 156, 13, 45, '2024-08-14 09:20:00'),

-- Product 7 - Studio Headphones Pro
(7, 'Warehouse A - East', 223, 16, 55, '2024-09-25 11:45:00'),
(7, 'Warehouse B - West', 178, 10, 40, '2024-08-28 16:10:00'),

-- Product 8 - Smart LED Bulb 4-Pack
(8, 'Warehouse A - East', 345, 28, 75, '2024-09-18 13:20:00'),
(8, 'Warehouse C - Central', 267, 21, 60, '2024-08-20 15:35:00'),

-- Product 9 - USB-C Docking Station
(9, 'Warehouse B - West', 134, 8, 30, '2024-09-22 10:15:00'),
(9, 'Warehouse C - Central', 189, 12, 40, '2024-08-16 14:25:00'),

-- Product 10 - Ergonomic Mouse Wireless
(10, 'Warehouse A - East', 298, 24, 70, '2024-09-14 12:40:00'),
(10, 'Warehouse B - West', 156, 11, 35, '2024-08-26 09:55:00'),

-- Product 11 - Smart Security Camera
(11, 'Warehouse A - East', 167, 13, 45, '2024-09-30 11:30:00'),
(11, 'Warehouse C - Central', 234, 18, 55, '2024-08-12 16:45:00'),

-- Product 12 - Portable SSD 2TB
(12, 'Warehouse B - West', 145, 9, 35, '2024-09-16 14:10:00'),
(12, 'Warehouse C - Central', 198, 15, 50, '2024-08-24 10:25:00'),

-- Product 13 - Bluetooth Speaker Waterproof
(13, 'Warehouse A - East', 278, 22, 65, '2024-09-11 13:50:00'),
(13, 'Warehouse B - West', 189, 14, 45, '2024-08-19 15:15:00'),

-- Product 14 - Cable Management Kit
(14, 'Warehouse A - East', 456, 35, 90, '2024-09-26 09:40:00'),
(14, 'Warehouse C - Central', 323, 27, 75, '2024-08-21 12:05:00'),

-- Product 15 - Desktop Microphone USB
(15, 'Warehouse B - West', 167, 12, 40, '2024-09-13 16:30:00'),
(15, 'Warehouse C - Central', 234, 19, 55, '2024-08-17 11:20:00');


INSERT INTO orders (customer_id, product_id, quantity, total_amount, order_status, order_date, shipped_date, delivery_date) VALUES
-- Recent orders (various statuses)
(1, 2, 1, 1299.99, 'Delivered', '2024-08-15 10:30:00', '2024-08-17 14:20:00', '2024-08-22 16:45:00'),
(3, 1, 2, 699.98, 'Delivered', '2024-08-20 09:15:00', '2024-08-22 11:30:00', '2024-08-28 13:20:00'),
(5, 7, 1, 249.99, 'Shipped', '2024-09-25 14:45:00', '2024-09-27 10:15:00', NULL),
(2, 8, 3, 119.97, 'Processing', '2024-09-28 11:20:00', NULL, NULL),
(7, 12, 1, 189.99, 'Pending', '2024-09-30 16:30:00', NULL, NULL),

(4, 4, 2, 179.98, 'Delivered', '2024-08-10 13:25:00', '2024-08-12 09:40:00', '2024-08-18 15:10:00'),
(6, 6, 1, 199.99, 'Delivered', '2024-08-25 08:50:00', '2024-08-27 12:15:00', '2024-09-02 14:30:00'),
(9, 3, 2, 299.98, 'Shipped', '2024-09-22 15:40:00', '2024-09-24 11:25:00', NULL),
(11, 11, 1, 99.99, 'Processing', '2024-09-26 10:10:00', NULL, NULL),
(8, 15, 1, 119.99, 'Delivered', '2024-08-30 12:35:00', '2024-09-01 14:50:00', '2024-09-07 16:20:00'),

(12, 5, 2, 159.98, 'Cancelled', '2024-09-05 09:20:00', NULL, NULL),
(10, 9, 1, 129.99, 'Delivered', '2024-08-18 16:15:00', '2024-08-20 13:30:00', '2024-08-26 11:45:00'),
(1, 13, 3, 209.97, 'Shipped', '2024-09-20 14:25:00', '2024-09-22 16:40:00', NULL),
(3, 14, 5, 124.95, 'Processing', '2024-09-29 11:55:00', NULL, NULL),
(5, 10, 4, 199.96, 'Pending', '2024-10-01 08:30:00', NULL, NULL),

(2, 1, 1, 349.99, 'Delivered', '2024-08-12 15:20:00', '2024-08-14 10:35:00', '2024-08-20 12:50:00'),
(7, 2, 1, 1299.99, 'Delivered', '2024-08-28 13:45:00', '2024-08-30 15:10:00', '2024-09-05 17:25:00'),
(4, 7, 2, 499.98, 'Shipped', '2024-09-18 10:40:00', '2024-09-20 12:55:00', NULL),
(9, 12, 1, 189.99, 'Processing', '2024-09-24 16:05:00', NULL, NULL),
(6, 3, 1, 149.99, 'Delivered', '2024-08-22 11:30:00', '2024-08-24 14:45:00', '2024-08-30 16:10:00'),

(11, 6, 2, 399.98, 'Cancelled', '2024-09-08 09:15:00', NULL, NULL),
(8, 4, 1, 89.99, 'Delivered', '2024-08-16 14:50:00', '2024-08-18 11:20:00', '2024-08-24 13:35:00'),
(12, 8, 4, 159.96, 'Shipped', '2024-09-15 12:25:00', '2024-09-17 15:40:00', NULL),
(10, 11, 2, 199.98, 'Processing', '2024-09-27 10:35:00', NULL, NULL),
(1, 15, 1, 119.99, 'Pending', '2024-09-30 17:20:00', NULL, NULL),

(3, 5, 3, 239.97, 'Delivered', '2024-08-14 08:45:00', '2024-08-16 12:10:00', '2024-08-22 14:25:00'),
(5, 9, 2, 259.98, 'Delivered', '2024-08-26 16:30:00', '2024-08-28 13:45:00', '2024-09-03 15:55:00'),
(2, 13, 1, 69.99, 'Shipped', '2024-09-19 11:15:00', '2024-09-21 14:30:00', NULL),
(7, 14, 3, 74.97, 'Processing', '2024-09-25 15:50:00', NULL, NULL),
(4, 10, 2, 99.98, 'Delivered', '2024-08-19 13:40:00', '2024-08-21 16:55:00', '2024-08-27 18:10:00');