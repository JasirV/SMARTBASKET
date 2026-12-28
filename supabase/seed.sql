-- =============================================================================
-- SmartBasket UAE - Demonstration seed data
-- =============================================================================
-- DEMONSTRATION DATA ONLY.
-- Every supermarket, branch, product, price, offer, flyer, cart, and map row in
-- this file is fictional sample data for local development and UI work.
--
-- These are NOT live supermarket prices. No price or offer row here has a
-- price_verified_at timestamp, and every row points to the "demo-seed" data
-- source. Do not use these prices as real information.
--
-- Base roles and permissions are NOT in this file. They live in migration
-- 0009_reference_roles.sql so every environment has them.
--
-- Run with: supabase db reset   (runs migrations, then this file)
-- This seed is safe to re-run: it clears demo tables first, then inserts rows.
-- =============================================================================

begin;

-- Clear previous demo rows. Roles, permissions, and user profiles are kept.
truncate table
  public.audit_logs,
  public.navigation_edges,
  public.navigation_nodes,
  public.product_locations,
  public.store_sections,
  public.store_maps,
  public.cart_items,
  public.guest_carts,
  public.offers,
  public.flyer_pages,
  public.flyers,
  public.price_history,
  public.product_prices,
  public.data_import_jobs,
  public.products,
  public.categories,
  public.branches,
  public.supermarkets,
  public.data_sources
restart identity cascade;

-- -----------------------------------------------------------------------------
-- Data source: every demo row points here
-- -----------------------------------------------------------------------------

insert into public.data_sources (id, slug, name, description, source_type, is_active)
values (
  '10000000-0000-4000-8000-000000000001',
  'demo-seed',
  'Demonstration seed data (not live prices)',
  'Fictional sample records created by supabase/seed.sql for development only.',
  'seed',
  true
);

-- -----------------------------------------------------------------------------
-- Supermarkets (demo-named on purpose)
-- -----------------------------------------------------------------------------

insert into public.supermarkets (id, slug, name_en, name_ar, description_en, description_ar, display_order, is_active)
values
  (
    '20000000-0000-4000-8000-000000000001',
    'demo-fresh-market',
    'Demo Fresh Market',
    'ديمو فريش ماركت (تجريبي)',
    'Sample supermarket for development. Not a real chain.',
    'سوبرماركت تجريبي للتطوير فقط. ليس سلسلة حقيقية.',
    1,
    true
  ),
  (
    '20000000-0000-4000-8000-000000000002',
    'demo-value-grocers',
    'Demo Value Grocers',
    'ديمو فالي جروسرز (تجريبي)',
    'Sample supermarket for development. Not a real chain.',
    'سوبرماركت تجريبي للتطوير فقط. ليس سلسلة حقيقية.',
    2,
    true
  );

-- -----------------------------------------------------------------------------
-- Branches
-- -----------------------------------------------------------------------------

insert into public.branches (
  id, supermarket_id, slug, name_en, name_ar, emirate, area, address_line,
  latitude, longitude, is_active
)
values
  (
    '30000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    'al-barsha-demo',
    'Al Barsha (Demo)',
    'البرشاء (تجريبي)',
    'Dubai',
    'Al Barsha',
    'Demo address, Al Barsha, Dubai',
    25.112000, 55.199000, true
  ),
  (
    '30000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000001',
    'al-nahda-demo',
    'Al Nahda (Demo)',
    'النهدة (تجريبي)',
    'Sharjah',
    'Al Nahda',
    'Demo address, Al Nahda, Sharjah',
    25.295000, 55.360000, true
  ),
  (
    '30000000-0000-4000-8000-000000000003',
    '20000000-0000-4000-8000-000000000002',
    'al-reem-demo',
    'Al Reem Island (Demo)',
    'جزيرة الريم (تجريبي)',
    'Abu Dhabi',
    'Al Reem Island',
    'Demo address, Al Reem Island, Abu Dhabi',
    24.499000, 54.401000, true
  ),
  (
    '30000000-0000-4000-8000-000000000004',
    '20000000-0000-4000-8000-000000000002',
    'deira-demo',
    'Deira (Demo)',
    'ديرة (تجريبي)',
    'Dubai',
    'Deira',
    'Demo address, Deira, Dubai',
    25.269000, 55.309000, true
  );

-- -----------------------------------------------------------------------------
-- Categories (a small tree: rice-pasta belongs to pantry)
-- -----------------------------------------------------------------------------

insert into public.categories (id, parent_id, slug, name_en, name_ar, icon, display_order, is_active)
values
  ('40000000-0000-4000-8000-000000000001', null, 'dairy', 'Dairy', 'الألبان', 'milk', 1, true),
  ('40000000-0000-4000-8000-000000000002', null, 'bakery', 'Bakery', 'المخبوزات', 'croissant', 2, true),
  ('40000000-0000-4000-8000-000000000003', null, 'pantry', 'Pantry', 'البقالة الجافة', 'package', 3, true),
  ('40000000-0000-4000-8000-000000000004', null, 'beverages', 'Beverages', 'المشروبات', 'cup-soda', 4, true),
  ('40000000-0000-4000-8000-000000000005', null, 'produce', 'Produce', 'الخضروات والفواكه', 'carrot', 5, true),
  ('40000000-0000-4000-8000-000000000006', '40000000-0000-4000-8000-000000000003', 'rice-pasta', 'Rice and Pasta', 'الأرز والمعكرونة', 'wheat', 6, true);

-- -----------------------------------------------------------------------------
-- Products (barcodes are fake demo numbers, not real product codes)
-- -----------------------------------------------------------------------------

insert into public.products (
  id, category_id, slug, name_en, name_ar, brand, barcode, unit, quantity, is_active
)
values
  ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001',
   'demo-full-cream-milk-1l', 'Full Cream Milk 1 L', 'حليب كامل الدسم ١ لتر', 'Demo Dairy', '6290000000011', 'l', 1, true),
  ('50000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001',
   'demo-labneh-400g', 'Labneh 400 g', 'لبنة ٤٠٠ غرام', 'Demo Dairy', '6290000000028', 'g', 400, true),
  ('50000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000001',
   'demo-greek-yogurt-500g', 'Greek Yogurt 500 g', 'روب يوناني ٥٠٠ غرام', 'Demo Dairy', '6290000000035', 'g', 500, true),
  ('50000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000002',
   'demo-brown-bread-600g', 'Brown Bread 600 g', 'خبز أسمر ٦٠٠ غرام', 'Demo Bakery', '6290000000042', 'g', 600, true),
  ('50000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000001',
   'demo-eggs-30', 'Eggs 30 Pieces', 'بيض ٣٠ حبة', 'Demo Farm', '6290000000059', 'piece', 30, true),
  ('50000000-0000-4000-8000-000000000006', '40000000-0000-4000-8000-000000000006',
   'demo-basmati-rice-5kg', 'Basmati Rice 5 kg', 'أرز بسمتي ٥ كيلو', 'Demo Pantry', '6290000000066', 'kg', 5, true),
  ('50000000-0000-4000-8000-000000000007', '40000000-0000-4000-8000-000000000003',
   'demo-olive-oil-750ml', 'Extra Virgin Olive Oil 750 ml', 'زيت زيتون بكر ممتاز ٧٥٠ مل', 'Demo Pantry', '6290000000073', 'ml', 750, true),
  ('50000000-0000-4000-8000-000000000008', '40000000-0000-4000-8000-000000000004',
   'demo-drinking-water-1-5l', 'Drinking Water 1.5 L', 'مياه شرب ١.٥ لتر', 'Demo Spring', '6290000000080', 'l', 1.5, true),
  ('50000000-0000-4000-8000-000000000009', '40000000-0000-4000-8000-000000000005',
   'demo-tomatoes-1kg', 'Tomatoes 1 kg', 'طماطم ١ كيلو', null, '6290000000097', 'kg', 1, true),
  ('50000000-0000-4000-8000-000000000010', '40000000-0000-4000-8000-000000000005',
   'demo-onions-500g', 'Onions 500 g', 'بصل ٥٠٠ غرام', 'Demo Farm', '6290000000103', 'g', 500, true),
  ('50000000-0000-4000-8000-000000000011', '40000000-0000-4000-8000-000000000005',
   'demo-onions-1kg', 'Onions 1 kg', 'بصل ١ كيلو', 'Demo Farm', '6290000000110', 'kg', 1, true),
  ('50000000-0000-4000-8000-000000000012', '40000000-0000-4000-8000-000000000003',
   'demo-sunflower-oil-1-8l', 'Sunflower Oil 1.8 L', 'زيت دوار الشمس ١.٨ لتر', 'Demo Pantry', '6290000000127', 'l', 1.8, true);

-- -----------------------------------------------------------------------------
-- Product prices
-- branch_id NULL means the price applies to all branches of the supermarket.
-- price_verified_at is NULL: these are demonstration prices, not live quotes.
-- The trigger product_prices_record_history adds a "created" history row for
-- each insert below.
-- -----------------------------------------------------------------------------

insert into public.product_prices (
  id, product_id, supermarket_id, branch_id, price, currency, is_in_stock,
  source_id, price_verified_at, notes
)
values
  ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001',
   '20000000-0000-4000-8000-000000000001', null, 7.50, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.'),
  ('60000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001',
   '20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000004', 6.95, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.'),
  ('60000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000002',
   '20000000-0000-4000-8000-000000000001', null, 9.25, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.'),
  ('60000000-0000-4000-8000-000000000004', '50000000-0000-4000-8000-000000000004',
   '20000000-0000-4000-8000-000000000001', null, 5.00, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.'),
  ('60000000-0000-4000-8000-000000000005', '50000000-0000-4000-8000-000000000005',
   '20000000-0000-4000-8000-000000000002', null, 21.50, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.'),
  ('60000000-0000-4000-8000-000000000006', '50000000-0000-4000-8000-000000000006',
   '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', 54.00, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.'),
  ('60000000-0000-4000-8000-000000000007', '50000000-0000-4000-8000-000000000007',
   '20000000-0000-4000-8000-000000000002', null, 32.75, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.'),
  ('60000000-0000-4000-8000-000000000008', '50000000-0000-4000-8000-000000000008',
   '20000000-0000-4000-8000-000000000001', null, 2.25, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.'),
  ('60000000-0000-4000-8000-000000000009', '50000000-0000-4000-8000-000000000009',
   '20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000003', 4.95, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.'),
  ('60000000-0000-4000-8000-000000000010', '50000000-0000-4000-8000-000000000001',
   '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 7.95, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.'),
  ('60000000-0000-4000-8000-000000000011', '50000000-0000-4000-8000-000000000010',
   '20000000-0000-4000-8000-000000000001', null, 2.75, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.'),
  ('60000000-0000-4000-8000-000000000012', '50000000-0000-4000-8000-000000000010',
   '20000000-0000-4000-8000-000000000002', null, 2.50, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.'),
  ('60000000-0000-4000-8000-000000000013', '50000000-0000-4000-8000-000000000011',
   '20000000-0000-4000-8000-000000000001', null, 4.75, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.'),
  ('60000000-0000-4000-8000-000000000014', '50000000-0000-4000-8000-000000000011',
   '20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000004', 4.50, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.'),
  ('60000000-0000-4000-8000-000000000015', '50000000-0000-4000-8000-000000000012',
   '20000000-0000-4000-8000-000000000001', null, 16.50, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.'),
  ('60000000-0000-4000-8000-000000000016', '50000000-0000-4000-8000-000000000012',
   '20000000-0000-4000-8000-000000000002', null, 15.75, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.'),
  ('60000000-0000-4000-8000-000000000017', '50000000-0000-4000-8000-000000000003',
   '20000000-0000-4000-8000-000000000001', null, 11.25, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.'),
  ('60000000-0000-4000-8000-000000000018', '50000000-0000-4000-8000-000000000003',
   '20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000003', 10.50, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.'),
  ('60000000-0000-4000-8000-000000000019', '50000000-0000-4000-8000-000000000009',
   '20000000-0000-4000-8000-000000000001', null, 5.25, 'AED', true,
   '10000000-0000-4000-8000-000000000001', null, 'Demonstration price - not a live quote.');

-- Extra older history rows for milk at Demo Fresh Market (chain-wide price).
-- Together with the trigger-created rows, this shows how price history grows.
insert into public.price_history (
  product_price_id, product_id, supermarket_id, branch_id, price, currency,
  is_in_stock, source_id, change_type, recorded_at, price_verified_at
)
values
  ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001',
   '20000000-0000-4000-8000-000000000001', null, 6.95, 'AED', true,
   '10000000-0000-4000-8000-000000000001', 'updated', now() - interval '45 days', null),
  ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001',
   '20000000-0000-4000-8000-000000000001', null, 7.25, 'AED', true,
   '10000000-0000-4000-8000-000000000001', 'updated', now() - interval '20 days', null);

-- -----------------------------------------------------------------------------
-- Flyers
-- 0001: published and valid now        -> public
-- 0002: published but expired          -> hidden from public
-- 0003: draft and in the future        -> hidden from public
-- -----------------------------------------------------------------------------

insert into public.flyers (
  id, supermarket_id, title_en, title_ar, description_en, description_ar,
  status, valid_from, valid_to, source_id, published_at
)
values
  (
    '70000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    'Demo Fresh Market - Weekly Saver (Demo)',
    'ديمو فريش ماركت - عروض الأسبوع (تجريبي)',
    'Sample flyer for development. Not a real promotion.',
    'نشرة تجريبية للتطوير فقط. ليست عرضاً حقيقياً.',
    'published', now() - interval '3 days', now() + interval '7 days',
    '10000000-0000-4000-8000-000000000001', now() - interval '4 days'
  ),
  (
    '70000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000002',
    'Demo Value Grocers - Last Week (Demo, expired)',
    'ديمو فالي جروسرز - الأسبوع الماضي (تجريبي، منتهي)',
    'Expired sample flyer. Shows that expired content is hidden.',
    'نشرة تجريبية منتهية. توضح إخفاء المحتوى المنتهي.',
    'published', now() - interval '20 days', now() - interval '6 days',
    '10000000-0000-4000-8000-000000000001', now() - interval '21 days'
  ),
  (
    '70000000-0000-4000-8000-000000000003',
    '20000000-0000-4000-8000-000000000002',
    'Demo Value Grocers - Coming Soon (Demo, draft)',
    'ديمو فالي جروسرز - قريباً (تجريبي، مسودة)',
    'Draft sample flyer for future dates.',
    'مسودة نشرة تجريبية لتواريخ قادمة.',
    'draft', now() + interval '2 days', now() + interval '9 days',
    '10000000-0000-4000-8000-000000000001', null
  );

insert into public.flyer_pages (id, flyer_id, page_number, width_px, height_px)
values
  ('71000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000001', 1, 1200, 1700),
  ('71000000-0000-4000-8000-000000000002', '70000000-0000-4000-8000-000000000001', 2, 1200, 1700),
  ('71000000-0000-4000-8000-000000000003', '70000000-0000-4000-8000-000000000002', 1, 1200, 1700),
  ('71000000-0000-4000-8000-000000000004', '70000000-0000-4000-8000-000000000003', 1, 1200, 1700);

-- -----------------------------------------------------------------------------
-- Offers
-- 0001, 0002, 0006, 0007, 0008: active now  -> shown by active_offers
-- 0003: expired time window                  -> not active
-- 0004: future window inside a draft flyer   -> not active
-- 0005: is_active = false (paused)           -> not active
-- -----------------------------------------------------------------------------

insert into public.offers (
  id, flyer_id, flyer_page_id, product_id, supermarket_id, branch_id,
  title_en, title_ar, offer_price, regular_price, currency,
  valid_from, valid_to, is_active, source_id, price_verified_at
)
values
  (
    '72000000-0000-4000-8000-000000000001',
    '70000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', null,
    'Weekly saver (Demo)', 'عرض الأسبوع (تجريبي)', 5.95, 7.50, 'AED',
    now() - interval '3 days', now() + interval '7 days', true,
    '10000000-0000-4000-8000-000000000001', null
  ),
  (
    '72000000-0000-4000-8000-000000000002',
    '70000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000002',
    '50000000-0000-4000-8000-000000000007', '20000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    'Al Barsha branch special (Demo)', 'عرض فرع البرشاء (تجريبي)', 24.95, 32.75, 'AED',
    now() - interval '3 days', now() + interval '7 days', true,
    '10000000-0000-4000-8000-000000000001', null
  ),
  (
    '72000000-0000-4000-8000-000000000003',
    '70000000-0000-4000-8000-000000000002', '71000000-0000-4000-8000-000000000003',
    '50000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000002', null,
    'Expired rice deal (Demo)', 'عرض أرز منتهي (تجريبي)', 44.00, 54.00, 'AED',
    now() - interval '20 days', now() - interval '6 days', true,
    '10000000-0000-4000-8000-000000000001', null
  ),
  (
    '72000000-0000-4000-8000-000000000004',
    '70000000-0000-4000-8000-000000000003', '71000000-0000-4000-8000-000000000004',
    '50000000-0000-4000-8000-000000000008', '20000000-0000-4000-8000-000000000002', null,
    'Upcoming water deal (Demo)', 'عرض مياه قادم (تجريبي)', 1.75, 2.25, 'AED',
    now() + interval '2 days', now() + interval '9 days', true,
    '10000000-0000-4000-8000-000000000001', null
  ),
  (
    '72000000-0000-4000-8000-000000000005',
    '70000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000001', null,
    'Paused eggs deal (Demo)', 'عرض بيض متوقف (تجريبي)', 18.50, 21.50, 'AED',
    now() - interval '3 days', now() + interval '7 days', false,
    '10000000-0000-4000-8000-000000000001', null
  ),
  (
    '72000000-0000-4000-8000-000000000006',
    '70000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000011', '20000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    'Al Barsha onion special (Demo)', 'عرض بصل فرع البرشاء (تجريبي)', 3.75, 4.75, 'AED',
    now() - interval '3 days', now() + interval '7 days', true,
    '10000000-0000-4000-8000-000000000001', null
  ),
  (
    '72000000-0000-4000-8000-000000000007',
    null, null,
    '50000000-0000-4000-8000-000000000012', '20000000-0000-4000-8000-000000000002', null,
    'Sunflower oil deal (Demo)', 'عرض زيت دوار الشمس (تجريبي)', 12.95, 15.75, 'AED',
    now() - interval '2 days', now() + interval '5 days', true,
    '10000000-0000-4000-8000-000000000001', null
  ),
  (
    '72000000-0000-4000-8000-000000000008',
    '70000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000002',
    '50000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', null,
    'Greek yogurt deal (Demo)', 'عرض روب يوناني (تجريبي)', 8.95, 11.25, 'AED',
    now() - interval '3 days', now() + interval '7 days', true,
    '10000000-0000-4000-8000-000000000001', null
  );

-- -----------------------------------------------------------------------------
-- Guest cart (server-only table; token is a demo secret)
-- -----------------------------------------------------------------------------

insert into public.guest_carts (id, token, status, currency)
values (
  '80000000-0000-4000-8000-000000000001',
  '8a000000-0000-4000-8000-000000000001',
  'active',
  'AED'
);

insert into public.cart_items (id, cart_id, product_id, quantity)
values
  ('81000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', 2),
  ('81000000-0000-4000-8000-000000000002', '80000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000004', 1);

-- -----------------------------------------------------------------------------
-- Store map, sections, product locations, and navigation graph
-- (for Demo Fresh Market - Al Barsha branch)
-- -----------------------------------------------------------------------------

insert into public.store_maps (id, branch_id, name_en, name_ar, width_m, height_m, is_active, floor_plan_url)
values (
  '90000000-0000-4000-8000-000000000001',
  '30000000-0000-4000-8000-000000000001',
  'Ground Floor (Demo)', 'الطابق الأرضي (تجريبي)', 40.00, 30.00, true,
  '/maps/sample-floor-plan.svg'
);

insert into public.store_sections (
  id, store_map_id, category_id, name_en, name_ar, code, section_type,
  x, y, width, height, display_order
)
values
  ('91000000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000001',
   '40000000-0000-4000-8000-000000000001', 'Dairy aisle', 'ممر الألبان', 'A1', 'aisle', 2.00, 4.00, 12.00, 3.00, 1),
  ('91000000-0000-4000-8000-000000000002', '90000000-0000-4000-8000-000000000001',
   '40000000-0000-4000-8000-000000000002', 'Bakery corner', 'ركن المخبوزات', 'B1', 'aisle', 16.00, 4.00, 10.00, 3.00, 2),
  ('91000000-0000-4000-8000-000000000003', '90000000-0000-4000-8000-000000000001',
   '40000000-0000-4000-8000-000000000005', 'Fresh produce', 'الخضروات والفواكه', 'C1', 'department', 2.00, 12.00, 14.00, 5.00, 3),
  ('91000000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000001',
   null, 'Checkout', 'الدفع', 'CHK', 'checkout', 30.00, 20.00, 6.00, 4.00, 4);

insert into public.product_locations (id, product_id, store_section_id, shelf_label, is_primary)
values
  ('92000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001',
   '91000000-0000-4000-8000-000000000001', 'Shelf 1', true),
  ('92000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000004',
   '91000000-0000-4000-8000-000000000002', 'Shelf 2', true),
  ('92000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000009',
   '91000000-0000-4000-8000-000000000003', null, true);

insert into public.navigation_nodes (id, store_map_id, store_section_id, node_type, label, x, y)
values
  ('93000000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000001',
   null, 'entrance', 'Entrance', 0.50, 0.50),
  ('93000000-0000-4000-8000-000000000002', '90000000-0000-4000-8000-000000000001',
   null, 'junction', 'Dairy corner', 8.00, 8.00),
  ('93000000-0000-4000-8000-000000000003', '90000000-0000-4000-8000-000000000001',
   null, 'junction', 'Produce corner', 8.00, 16.00),
  ('93000000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000001',
   '91000000-0000-4000-8000-000000000004', 'checkout', 'Checkout', 32.00, 22.00),
  ('93000000-0000-4000-8000-000000000005', '90000000-0000-4000-8000-000000000001',
   '91000000-0000-4000-8000-000000000001', 'section', 'Dairy aisle', 8.00, 5.50),
  ('93000000-0000-4000-8000-000000000006', '90000000-0000-4000-8000-000000000001',
   '91000000-0000-4000-8000-000000000002', 'section', 'Bakery corner', 21.00, 5.50),
  ('93000000-0000-4000-8000-000000000007', '90000000-0000-4000-8000-000000000001',
   '91000000-0000-4000-8000-000000000003', 'section', 'Fresh produce', 9.00, 14.50);

insert into public.navigation_edges (
  id, store_map_id, from_node_id, to_node_id, distance_m, is_bidirectional, is_accessible
)
values
  ('94000000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000001',
   '93000000-0000-4000-8000-000000000001', '93000000-0000-4000-8000-000000000002', 9.00, true, true),
  ('94000000-0000-4000-8000-000000000002', '90000000-0000-4000-8000-000000000001',
   '93000000-0000-4000-8000-000000000002', '93000000-0000-4000-8000-000000000003', 8.00, true, true),
  ('94000000-0000-4000-8000-000000000003', '90000000-0000-4000-8000-000000000001',
   '93000000-0000-4000-8000-000000000003', '93000000-0000-4000-8000-000000000004', 24.70, true, true),
  ('94000000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000001',
   '93000000-0000-4000-8000-000000000002', '93000000-0000-4000-8000-000000000005', 2.50, true, true),
  ('94000000-0000-4000-8000-000000000005', '90000000-0000-4000-8000-000000000001',
   '93000000-0000-4000-8000-000000000005', '93000000-0000-4000-8000-000000000006', 13.00, true, true),
  ('94000000-0000-4000-8000-000000000006', '90000000-0000-4000-8000-000000000001',
   '93000000-0000-4000-8000-000000000003', '93000000-0000-4000-8000-000000000007', 1.80, true, true);

-- -----------------------------------------------------------------------------
-- Data import job (demo record of an import run; no real data was fetched)
-- -----------------------------------------------------------------------------

insert into public.data_import_jobs (
  id, source_id, job_type, status, started_at, finished_at,
  records_total, records_processed, records_failed, metadata
)
values (
  'a0000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  'other',
  'succeeded',
  now() - interval '1 hour',
  now() - interval '55 minutes',
  10, 10, 0,
  '{"note": "Demonstration import job. No real data was fetched."}'::jsonb
);

-- The triggers above logged audit rows for the seed inserts. Clear them so the
-- demo database starts with an empty audit log. TRUNCATE does not fire the
-- row-level append-only trigger.
truncate table public.audit_logs restart identity;

commit;
