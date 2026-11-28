-- Demo users: 1 homeowner ("Rani") + 6 verified Depok pilot technicians
INSERT INTO profiles (id, role, full_name, email, phone, consent_at)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'homeowner',  'Rani',           'rani@toolmate.demo',   '+6281210000001', NOW()),
  ('11111111-1111-4111-8111-111111111102', 'technician', 'Pak Budi',       'budi@toolmate.demo',   '+6281210000002', NOW()),
  ('11111111-1111-4111-8111-111111111103', 'technician', 'Mas Andi',       'andi@toolmate.demo',   '+6281210000003', NOW()),
  ('11111111-1111-4111-8111-111111111104', 'technician', 'Agus Santoso',   'agus@toolmate.demo',   '+6281210000004', NOW()),
  ('11111111-1111-4111-8111-111111111105', 'technician', 'Dedi Kurniawan', 'dedi@toolmate.demo',   '+6281210000005', NOW()),
  ('11111111-1111-4111-8111-111111111106', 'technician', 'Rizal Hidayat',  'rizal@toolmate.demo',  '+6281210000006', NOW()),
  ('11111111-1111-4111-8111-111111111107', 'technician', 'Yusuf Rahman',   'yusuf@toolmate.demo',  '+6281210000007', NOW())
ON CONFLICT (id) DO UPDATE SET
  role = EXCLUDED.role,
  full_name = EXCLUDED.full_name,
  email = EXCLUDED.email,
  phone = EXCLUDED.phone,
  consent_at = COALESCE(profiles.consent_at, EXCLUDED.consent_at);

-- 6 verified Depok pilot technicians (2 AC, 2 plumbing, 2 electrical) — Rp 35,000 flat inspection fee
INSERT INTO technicians (
  id, user_id, trade_category, is_verified, rating, location,
  base_inspection_fee, specialty, area, jobs_count, weekly_hours, map_pin_x, map_pin_y
)
VALUES
  (
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111102',
    'ac', TRUE, 4.90,
    ST_GeogFromText('SRID=4326;POINT(106.8335 -6.3676)'),
    35000, 'AC Specialist', 'Margonda, Depok', 42, 'Mon–Sat · 08:00 – 18:00', 132, 52
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    '11111111-1111-4111-8111-111111111103',
    'ac', TRUE, 4.80,
    ST_GeogFromText('SRID=4326;POINT(106.8350 -6.3785)'),
    35000, 'AC & Cooling Tech', 'Pondok Cina, Depok', 35, 'Mon–Sat · 08:00 – 18:00', 268, 151
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    '11111111-1111-4111-8111-111111111104',
    'plumbing', TRUE, 4.85,
    ST_GeogFromText('SRID=4326;POINT(106.8130 -6.3735)'),
    35000, 'Plumbing Specialist', 'Beji, Depok', 31, 'Mon–Sat · 08:00 – 18:00', 145, 68
  ),
  (
    '22222222-2222-4222-8222-222222222204',
    '11111111-1111-4111-8111-111111111105',
    'plumbing', TRUE, 4.75,
    ST_GeogFromText('SRID=4326;POINT(106.8055 -6.3780)'),
    35000, 'Pipe & Drain Tech', 'Kukusan, Depok', 24, 'Mon–Sat · 08:00 – 18:00', 246, 148
  ),
  (
    '22222222-2222-4222-8222-222222222205',
    '11111111-1111-4111-8111-111111111106',
    'electrical', TRUE, 4.95,
    ST_GeogFromText('SRID=4326;POINT(106.8155 -6.3560)'),
    35000, 'Electrical Specialist', 'Cinere, Depok', 51, 'Mon–Sat · 08:00 – 18:00', 136, 60
  ),
  (
    '22222222-2222-4222-8222-222222222206',
    '11111111-1111-4111-8111-111111111107',
    'electrical', TRUE, 4.80,
    ST_GeogFromText('SRID=4326;POINT(106.8425 -6.3810)'),
    35000, 'MCB & Wiring Tech', 'Pondok Cina, Depok', 27, 'Mon–Sat · 08:00 – 18:00', 256, 158
  )
ON CONFLICT (id) DO UPDATE SET
  user_id = EXCLUDED.user_id,
  trade_category = EXCLUDED.trade_category,
  is_verified = EXCLUDED.is_verified,
  rating = EXCLUDED.rating,
  location = EXCLUDED.location,
  base_inspection_fee = EXCLUDED.base_inspection_fee,
  specialty = EXCLUDED.specialty,
  area = EXCLUDED.area,
  jobs_count = EXCLUDED.jobs_count,
  weekly_hours = EXCLUDED.weekly_hours,
  map_pin_x = EXCLUDED.map_pin_x,
  map_pin_y = EXCLUDED.map_pin_y;

-- 12 clean 2-hour availability slots (2 per technician, tomorrow in Asia/Jakarta)
INSERT INTO availability_slots (id, technician_id, slot_start, slot_end, is_locked, travel_buffer_minutes)
VALUES
  (
    '33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222201',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '11 hours') AT TIME ZONE 'Asia/Jakarta',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '13 hours') AT TIME ZONE 'Asia/Jakarta',
    FALSE, 30
  ),
  (
    '33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222201',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '13 hours') AT TIME ZONE 'Asia/Jakarta',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '15 hours') AT TIME ZONE 'Asia/Jakarta',
    FALSE, 30
  ),
  (
    '33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222202',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '11 hours') AT TIME ZONE 'Asia/Jakarta',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '13 hours') AT TIME ZONE 'Asia/Jakarta',
    FALSE, 30
  ),
  (
    '33333333-3333-4333-8333-333333333304', '22222222-2222-4222-8222-222222222202',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '13 hours') AT TIME ZONE 'Asia/Jakarta',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '15 hours') AT TIME ZONE 'Asia/Jakarta',
    FALSE, 30
  ),
  (
    '33333333-3333-4333-8333-333333333305', '22222222-2222-4222-8222-222222222203',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '11 hours') AT TIME ZONE 'Asia/Jakarta',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '13 hours') AT TIME ZONE 'Asia/Jakarta',
    FALSE, 30
  ),
  (
    '33333333-3333-4333-8333-333333333306', '22222222-2222-4222-8222-222222222203',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '13 hours') AT TIME ZONE 'Asia/Jakarta',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '15 hours') AT TIME ZONE 'Asia/Jakarta',
    FALSE, 30
  ),
  (
    '33333333-3333-4333-8333-333333333307', '22222222-2222-4222-8222-222222222204',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '11 hours') AT TIME ZONE 'Asia/Jakarta',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '13 hours') AT TIME ZONE 'Asia/Jakarta',
    FALSE, 30
  ),
  (
    '33333333-3333-4333-8333-333333333308', '22222222-2222-4222-8222-222222222204',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '13 hours') AT TIME ZONE 'Asia/Jakarta',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '15 hours') AT TIME ZONE 'Asia/Jakarta',
    FALSE, 30
  ),
  (
    '33333333-3333-4333-8333-333333333309', '22222222-2222-4222-8222-222222222205',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '11 hours') AT TIME ZONE 'Asia/Jakarta',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '13 hours') AT TIME ZONE 'Asia/Jakarta',
    FALSE, 30
  ),
  (
    '33333333-3333-4333-8333-333333333310', '22222222-2222-4222-8222-222222222205',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '13 hours') AT TIME ZONE 'Asia/Jakarta',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '15 hours') AT TIME ZONE 'Asia/Jakarta',
    FALSE, 30
  ),
  (
    '33333333-3333-4333-8333-333333333311', '22222222-2222-4222-8222-222222222206',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '11 hours') AT TIME ZONE 'Asia/Jakarta',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '13 hours') AT TIME ZONE 'Asia/Jakarta',
    FALSE, 30
  ),
  (
    '33333333-3333-4333-8333-333333333312', '22222222-2222-4222-8222-222222222206',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '13 hours') AT TIME ZONE 'Asia/Jakarta',
    (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '15 hours') AT TIME ZONE 'Asia/Jakarta',
    FALSE, 30
  )
ON CONFLICT (id) DO UPDATE SET
  technician_id = EXCLUDED.technician_id,
  slot_start = EXCLUDED.slot_start,
  slot_end = EXCLUDED.slot_end,
  is_locked = FALSE,
  travel_buffer_minutes = EXCLUDED.travel_buffer_minutes;
