-- Demo users: 1 homeowner ("Rani"), 1 primary technician ("Pak Budi"),
-- plus 5 technician user profiles backing the remaining pilot technicians.
INSERT INTO users (id, role, full_name, email, phone, consent_at)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'homeowner',  'Rani',          'rani@toolmate.demo',  '+6281210000001', NOW()),
  ('11111111-1111-4111-8111-111111111102', 'technician', 'Pak Budi',      'budi@toolmate.demo',  '+6281210000002', NOW()),
  ('11111111-1111-4111-8111-111111111103', 'technician', 'Hendro Wijaya', 'hendro@toolmate.demo','+6281210000003', NOW()),
  ('11111111-1111-4111-8111-111111111104', 'technician', 'Agus Santoso',  'agus@toolmate.demo',  '+6281210000004', NOW()),
  ('11111111-1111-4111-8111-111111111105', 'technician', 'Dedi Kurniawan','dedi@toolmate.demo',  '+6281210000005', NOW()),
  ('11111111-1111-4111-8111-111111111106', 'technician', 'Rizal Hidayat', 'rizal@toolmate.demo', '+6281210000006', NOW()),
  ('11111111-1111-4111-8111-111111111107', 'technician', 'Yusuf Rahman',  'yusuf@toolmate.demo', '+6281210000007', NOW())
ON CONFLICT (id) DO NOTHING;

-- 6 verified pilot technicians around Depok / Jakarta (2 AC, 2 plumbing, 2 electrical)
INSERT INTO technicians (id, user_id, trade_category, is_verified, rating, location, base_inspection_fee)
VALUES
  -- AC: Margonda Depok (Pak Budi) & Kemang South Jakarta
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111102', 'ac',         TRUE, 4.90, ST_GeogFromText('SRID=4326;POINT(106.8326 -6.3676)'), 65000),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111103', 'ac',         TRUE, 4.80, ST_GeogFromText('SRID=4326;POINT(106.8145 -6.2733)'), 75000),
  -- Plumbing: Beji Depok & Tebet South Jakarta
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111104', 'plumbing',   TRUE, 4.85, ST_GeogFromText('SRID=4326;POINT(106.8128 -6.3735)'), 60000),
  ('22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111105', 'plumbing',   TRUE, 4.75, ST_GeogFromText('SRID=4326;POINT(106.8512 -6.2297)'), 70000),
  -- Electrical: Cinere Depok & Menteng Central Jakarta
  ('22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111106', 'electrical', TRUE, 4.95, ST_GeogFromText('SRID=4326;POINT(106.7985 -6.3510)'), 65000),
  ('22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111107', 'electrical', TRUE, 4.80, ST_GeogFromText('SRID=4326;POINT(106.8342 -6.1944)'), 80000)
ON CONFLICT (id) DO NOTHING;

-- Sample upcoming 2-hour availability slots (2 per technician)
INSERT INTO availability_slots (id, technician_id, slot_start, slot_end, is_locked, travel_buffer_minutes)
VALUES
  ('33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222201', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '9 hours',  DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '11 hours', FALSE, 30),
  ('33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222201', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '13 hours', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '15 hours', FALSE, 30),
  ('33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222202', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '10 hours', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '12 hours', FALSE, 30),
  ('33333333-3333-4333-8333-333333333304', '22222222-2222-4222-8222-222222222202', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '14 hours', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '16 hours', FALSE, 30),
  ('33333333-3333-4333-8333-333333333305', '22222222-2222-4222-8222-222222222203', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '9 hours',  DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '11 hours', FALSE, 30),
  ('33333333-3333-4333-8333-333333333306', '22222222-2222-4222-8222-222222222203', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '13 hours', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '15 hours', FALSE, 30),
  ('33333333-3333-4333-8333-333333333307', '22222222-2222-4222-8222-222222222204', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '10 hours', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '12 hours', FALSE, 30),
  ('33333333-3333-4333-8333-333333333308', '22222222-2222-4222-8222-222222222204', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '15 hours', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '17 hours', FALSE, 30),
  ('33333333-3333-4333-8333-333333333309', '22222222-2222-4222-8222-222222222205', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '9 hours',  DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '11 hours', FALSE, 30),
  ('33333333-3333-4333-8333-333333333310', '22222222-2222-4222-8222-222222222205', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '13 hours', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '15 hours', FALSE, 30),
  ('33333333-3333-4333-8333-333333333311', '22222222-2222-4222-8222-222222222206', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '10 hours', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '12 hours', FALSE, 30),
  ('33333333-3333-4333-8333-333333333312', '22222222-2222-4222-8222-222222222206', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '14 hours', DATE_TRUNC('day', NOW() + INTERVAL '1 day') + INTERVAL '16 hours', FALSE, 30)
ON CONFLICT (id) DO NOTHING;
