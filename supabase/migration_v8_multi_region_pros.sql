-- ToolMate Idempotent Migration v8: Multi-Region Verified Technicians
-- Adds 18 verified technicians + 36 availability slots across Bandung (ITB/Dago/Coblong/Cihampelas),
-- Jabodetabek (Jakarta Selatan, Tangerang, Bekasi, Bogor), and Cianjur (Solokpandan, Cipanas, Pamoyanan).
-- Preserves all 6 original Depok pilot technicians (2222...2201..2206) and their 12 slots (3333...3301..3312).

INSERT INTO public.profiles (id, role, full_name, email, phone, consent_at)
VALUES
  -- Bandung
  ('11111111-1111-4111-8111-111111111111', 'technician', 'Kang Dadan',  'dadan.bdg@toolmate.demo',  '+6281220000011', NOW()),
  ('11111111-1111-4111-8111-111111111112', 'technician', 'Kang Asep',   'asep.bdg@toolmate.demo',   '+6281220000012', NOW()),
  ('11111111-1111-4111-8111-111111111113', 'technician', 'Pak Hendra',  'hendra.bdg@toolmate.demo', '+6281220000013', NOW()),
  ('11111111-1111-4111-8111-111111111114', 'technician', 'Kang Rian',   'rian.bdg@toolmate.demo',   '+6281220000014', NOW()),
  ('11111111-1111-4111-8111-111111111115', 'technician', 'Pak Taufik',  'taufik.bdg@toolmate.demo', '+6281220000015', NOW()),
  ('11111111-1111-4111-8111-111111111116', 'technician', 'Kang Ilham',  'ilham.bdg@toolmate.demo',  '+6281220000016', NOW()),
  -- Jabodetabek (Jakarta Selatan, Tangerang, Bekasi, Bogor)
  ('11111111-1111-4111-8111-111111111117', 'technician', 'Bang Irfan',  'irfan.jks@toolmate.demo',  '+6281220000017', NOW()),
  ('11111111-1111-4111-8111-111111111118', 'technician', 'Pak Wahyu',   'wahyu.jks@toolmate.demo',  '+6281220000018', NOW()),
  ('11111111-1111-4111-8111-111111111119', 'technician', 'Mas Fajar',   'fajar.tgr@toolmate.demo',  '+6281220000019', NOW()),
  ('11111111-1111-4111-8111-111111111120', 'technician', 'Pak Slamet',  'slamet.tgr@toolmate.demo', '+6281220000020', NOW()),
  ('11111111-1111-4111-8111-111111111121', 'technician', 'Bang Roni',   'roni.bks@toolmate.demo',   '+6281220000021', NOW()),
  ('11111111-1111-4111-8111-111111111122', 'technician', 'Mas Eko',     'eko.bks@toolmate.demo',    '+6281220000022', NOW()),
  ('11111111-1111-4111-8111-111111111123', 'technician', 'Kang Ujang',  'ujang.bgr@toolmate.demo',  '+6281220000023', NOW()),
  ('11111111-1111-4111-8111-111111111124', 'technician', 'Pak Maman',   'maman.bgr@toolmate.demo',  '+6281220000024', NOW()),
  ('11111111-1111-4111-8111-111111111125', 'technician', 'Kang Cecep',  'cecep.bgr@toolmate.demo',  '+6281220000025', NOW()),
  -- Cianjur
  ('11111111-1111-4111-8111-111111111126', 'technician', 'Kang Ridwan', 'ridwan.cjr@toolmate.demo', '+6281220000026', NOW()),
  ('11111111-1111-4111-8111-111111111127', 'technician', 'Pak Yayan',   'yayan.cjr@toolmate.demo',  '+6281220000027', NOW()),
  ('11111111-1111-4111-8111-111111111128', 'technician', 'Kang Deni',   'deni.cjr@toolmate.demo',   '+6281220000028', NOW())
ON CONFLICT (id) DO UPDATE SET
  role = EXCLUDED.role,
  full_name = EXCLUDED.full_name,
  email = EXCLUDED.email,
  phone = EXCLUDED.phone,
  consent_at = COALESCE(public.profiles.consent_at, EXCLUDED.consent_at);

INSERT INTO public.technicians (
  id, user_id, trade_category, is_verified, verification_tier, verification_profile, rating, location,
  base_inspection_fee, specialty, area, jobs_count, weekly_hours, map_pin_x, map_pin_y
)
VALUES
  -- Bandung (ITB / Dago / Coblong / Cihampelas / Dipatiukur / Cisitu / Tamansari)
  (
    '22222222-2222-4222-8222-222222222207', '11111111-1111-4111-8111-111111111111', 'ac', TRUE, 3,
    '{"tier1_identity":{"ktp_verified":true,"domicile_area":"Dago, Bandung","verified_at":"2026-01-14T08:00:00Z"},"tier2_competency":{"tool_kit_verified":true,"tool_kit_items":["Manifold Gauge R32/R410A","Digital Clamp Meter","High-Pressure AC Jet Cleaner","Vacuum Pump 1/4 HP"],"local_vouch_source":"Pengelola Kos Dago Asri & Bengkel AC Coblong Bandung","trade_screening_score":95,"trade_screening_passed":true,"bnsp_certified":true,"certificate_label":"BNSP Teknisi Tata Udara Level II"},"tier3_track_record":{"completed_jobs":48,"dispute_free_rate":98.8,"avg_response_minutes":6}}'::jsonb,
    4.90, ST_GeogFromText('SRID=4326;POINT(107.6138 -6.8852)'), 35000, 'AC Specialist', 'Dago, Bandung', 48, 'Mon–Sat · 08:00 – 18:00', 160, 80
  ),
  (
    '22222222-2222-4222-8222-222222222208', '11111111-1111-4111-8111-111111111112', 'ac', TRUE, 3,
    '{"tier1_identity":{"ktp_verified":true,"domicile_area":"Coblong, Bandung","verified_at":"2026-01-22T09:15:00Z"},"tier2_competency":{"tool_kit_verified":true,"tool_kit_items":["Manifold Gauge Dual","Infrared Thermometer","Flaring & Swaging Kit","AC Steam Cover"],"local_vouch_source":"Ketua RT 03/RW 06 Lebak Gede & Toko Sparepart AC Ganesha","trade_screening_score":92,"trade_screening_passed":true,"bnsp_certified":false,"certificate_label":"BLK Kota Bandung — Servis AC Split"},"tier3_track_record":{"completed_jobs":39,"dispute_free_rate":97.4,"avg_response_minutes":7}}'::jsonb,
    4.85, ST_GeogFromText('SRID=4326;POINT(107.6152 -6.8964)'), 35000, 'AC & Cooling Tech', 'Coblong, Bandung', 39, 'Mon–Sat · 08:00 – 18:00', 210, 120
  ),
  (
    '22222222-2222-4222-8222-222222222209', '11111111-1111-4111-8111-111111111113', 'plumbing', TRUE, 3,
    '{"tier1_identity":{"ktp_verified":true,"domicile_area":"Cihampelas, Bandung","verified_at":"2026-01-19T10:00:00Z"},"tier2_competency":{"tool_kit_verified":true,"tool_kit_items":["Pipe Wrench 14-inch","Drain Auger 10m","PPR Pipe Welder","Water Pressure Gauge"],"local_vouch_source":"Pengurus RW 05 Cipaganti & TB Bangunan Cihampelas","trade_screening_score":93,"trade_screening_passed":true,"bnsp_certified":true,"certificate_label":"BNSP Pelaksana Pekerjaan Plambing"},"tier3_track_record":{"completed_jobs":34,"dispute_free_rate":97.1,"avg_response_minutes":8}}'::jsonb,
    4.85, ST_GeogFromText('SRID=4326;POINT(107.6042 -6.8935)'), 35000, 'Plumbing Specialist', 'Cihampelas, Bandung', 34, 'Mon–Sat · 08:00 – 18:00', 130, 110
  ),
  (
    '22222222-2222-4222-8222-222222222210', '11111111-1111-4111-8111-111111111114', 'plumbing', TRUE, 3,
    '{"tier1_identity":{"ktp_verified":true,"domicile_area":"Dipatiukur, Bandung","verified_at":"2026-02-01T08:30:00Z"},"tier2_competency":{"tool_kit_verified":true,"tool_kit_items":["PVC Pipe Cutter","Flexible Drain Snake 5m","Sealant & Teflon Kit","Submersible Test Pump"],"local_vouch_source":"Pengelola Kos Sekeloa & Paguyuban Tukang Dipatiukur","trade_screening_score":89,"trade_screening_passed":true,"bnsp_certified":false,"certificate_label":null},"tier3_track_record":{"completed_jobs":28,"dispute_free_rate":96.4,"avg_response_minutes":9}}'::jsonb,
    4.80, ST_GeogFromText('SRID=4326;POINT(107.6184 -6.8891)'), 35000, 'Pipe & Drain Tech', 'Dipatiukur, Bandung', 28, 'Mon–Sat · 08:00 – 18:00', 240, 95
  ),
  (
    '22222222-2222-4222-8222-222222222211', '11111111-1111-4111-8111-111111111115', 'electrical', TRUE, 3,
    '{"tier1_identity":{"ktp_verified":true,"domicile_area":"Cisitu, Bandung","verified_at":"2026-01-11T07:45:00Z"},"tier2_competency":{"tool_kit_verified":true,"tool_kit_items":["True-RMS Digital Multimeter","Insulation Resistance Tester (Megger)","Insulated VDE Screwdriver Set","Non-Contact Voltage Detector"],"local_vouch_source":"Paguyuban Teknisi Listrik Coblong & Ketua RW 10 Cisitu","trade_screening_score":96,"trade_screening_passed":true,"bnsp_certified":true,"certificate_label":"BNSP Teknisi Instalasi Pemanfaatan Tenaga Listrik"},"tier3_track_record":{"completed_jobs":53,"dispute_free_rate":99.1,"avg_response_minutes":5}}'::jsonb,
    4.95, ST_GeogFromText('SRID=4326;POINT(107.6092 -6.8818)'), 35000, 'Electrical Specialist', 'Cisitu, Bandung', 53, 'Mon–Sat · 08:00 – 18:00', 155, 62
  ),
  (
    '22222222-2222-4222-8222-222222222212', '11111111-1111-4111-8111-111111111116', 'electrical', TRUE, 3,
    '{"tier1_identity":{"ktp_verified":true,"domicile_area":"Tamansari, Bandung","verified_at":"2026-02-04T09:00:00Z"},"tier2_competency":{"tool_kit_verified":true,"tool_kit_items":["Digital Clamp Meter","Earth Loop / Socket Tester","Crimping Ferrule & Lug Kit","Thermal Spot Checker"],"local_vouch_source":"Toko Listrik Tamansari & Pengelola Kos Balubur","trade_screening_score":91,"trade_screening_passed":true,"bnsp_certified":false,"certificate_label":"BLK Jawa Barat — Instalasi Listrik Bangunan"},"tier3_track_record":{"completed_jobs":31,"dispute_free_rate":96.8,"avg_response_minutes":8}}'::jsonb,
    4.85, ST_GeogFromText('SRID=4326;POINT(107.6085 -6.8988)'), 35000, 'MCB & Wiring Tech', 'Tamansari, Bandung', 31, 'Mon–Sat · 08:00 – 18:00', 175, 145
  ),
  -- Jabodetabek (Jakarta Selatan, Tangerang, Bekasi, Bogor)
  (
    '22222222-2222-4222-8222-222222222213', '11111111-1111-4111-8111-111111111117', 'ac', TRUE, 3,
    '{"tier1_identity":{"ktp_verified":true,"domicile_area":"Kemang, Jakarta Selatan","verified_at":"2026-01-16T08:00:00Z"},"tier2_competency":{"tool_kit_verified":true,"tool_kit_items":["Manifold Gauge R32/R410A","Clamp Meter Digital","AC Jet Washer","Vacuum Pump"],"local_vouch_source":"Asosiasi Teknisi Pendingin Jakarta Selatan","trade_screening_score":94,"trade_screening_passed":true,"bnsp_certified":true,"certificate_label":"BNSP Teknisi Tata Udara Level II"},"tier3_track_record":{"completed_jobs":44,"dispute_free_rate":98.2,"avg_response_minutes":7}}'::jsonb,
    4.90, ST_GeogFromText('SRID=4326;POINT(106.8133 -6.2607)'), 35000, 'AC Specialist', 'Kemang, Jakarta Selatan', 44, 'Mon–Sat · 08:00 – 18:00', 148, 88
  ),
  (
    '22222222-2222-4222-8222-222222222214', '11111111-1111-4111-8111-111111111118', 'electrical', TRUE, 3,
    '{"tier1_identity":{"ktp_verified":true,"domicile_area":"Tebet, Jakarta Selatan","verified_at":"2026-01-15T09:00:00Z"},"tier2_competency":{"tool_kit_verified":true,"tool_kit_items":["True-RMS Multimeter","Insulation Tester","VDE Insulated Driver Set","Voltage Detector"],"local_vouch_source":"Paguyuban Instalatur Listrik Tebet & Ketua RW 04","trade_screening_score":95,"trade_screening_passed":true,"bnsp_certified":true,"certificate_label":"BNSP Teknisi Instalasi Tenaga Listrik"},"tier3_track_record":{"completed_jobs":47,"dispute_free_rate":98.9,"avg_response_minutes":6}}'::jsonb,
    4.90, ST_GeogFromText('SRID=4326;POINT(106.8492 -6.2305)'), 35000, 'Electrical Specialist', 'Tebet, Jakarta Selatan', 47, 'Mon–Sat · 08:00 – 18:00', 205, 74
  ),
  (
    '22222222-2222-4222-8222-222222222215', '11111111-1111-4111-8111-111111111119', 'plumbing', TRUE, 3,
    '{"tier1_identity":{"ktp_verified":true,"domicile_area":"Bintaro, Tangerang","verified_at":"2026-01-21T08:45:00Z"},"tier2_competency":{"tool_kit_verified":true,"tool_kit_items":["Pipe Wrench 14-inch","Drain Auger 10m","PPR Pipe Welder","Pressure Gauge"],"local_vouch_source":"TB Bangunan Sektor 9 Bintaro & Pengurus Cluster","trade_screening_score":92,"trade_screening_passed":true,"bnsp_certified":true,"certificate_label":"BNSP Pelaksana Pekerjaan Plambing"},"tier3_track_record":{"completed_jobs":36,"dispute_free_rate":97.5,"avg_response_minutes":8}}'::jsonb,
    4.85, ST_GeogFromText('SRID=4326;POINT(106.7224 -6.2768)'), 35000, 'Plumbing Specialist', 'Bintaro, Tangerang', 36, 'Mon–Sat · 08:00 – 18:00', 118, 126
  ),
  (
    '22222222-2222-4222-8222-222222222216', '11111111-1111-4111-8111-111111111120', 'ac', TRUE, 3,
    '{"tier1_identity":{"ktp_verified":true,"domicile_area":"BSD City, Tangerang","verified_at":"2026-01-27T10:15:00Z"},"tier2_competency":{"tool_kit_verified":true,"tool_kit_items":["Manifold Gauge Dual","Digital Clamp Meter","AC Jet Cleaner","Flaring Kit"],"local_vouch_source":"Bengkel Pendingin Serpong & Pengelola Ruko BSD","trade_screening_score":90,"trade_screening_passed":true,"bnsp_certified":false,"certificate_label":"BLK Tangerang Selatan — Servis AC"},"tier3_track_record":{"completed_jobs":30,"dispute_free_rate":96.7,"avg_response_minutes":9}}'::jsonb,
    4.80, ST_GeogFromText('SRID=4326;POINT(106.6525 -6.3018)'), 35000, 'AC & Cooling Tech', 'BSD City, Tangerang', 30, 'Mon–Sat · 08:00 – 18:00', 96, 142
  ),
  (
    '22222222-2222-4222-8222-222222222217', '11111111-1111-4111-8111-111111111121', 'electrical', TRUE, 3,
    '{"tier1_identity":{"ktp_verified":true,"domicile_area":"Galaxy, Bekasi","verified_at":"2026-01-24T08:20:00Z"},"tier2_competency":{"tool_kit_verified":true,"tool_kit_items":["Digital Clamp Meter","Earth Loop Tester","Insulated VDE Set","Crimping Lug Kit"],"local_vouch_source":"Paguyuban Teknisi Listrik Bekasi Selatan","trade_screening_score":93,"trade_screening_passed":true,"bnsp_certified":true,"certificate_label":"BNSP Teknisi Instalasi Listrik"},"tier3_track_record":{"completed_jobs":38,"dispute_free_rate":97.9,"avg_response_minutes":7}}'::jsonb,
    4.85, ST_GeogFromText('SRID=4326;POINT(106.9735 -6.2672)'), 35000, 'MCB & Wiring Tech', 'Galaxy, Bekasi', 38, 'Mon–Sat · 08:00 – 18:00', 242, 104
  ),
  (
    '22222222-2222-4222-8222-222222222218', '11111111-1111-4111-8111-111111111122', 'plumbing', TRUE, 3,
    '{"tier1_identity":{"ktp_verified":true,"domicile_area":"Summarecon, Bekasi","verified_at":"2026-02-03T09:10:00Z"},"tier2_competency":{"tool_kit_verified":true,"tool_kit_items":["PVC Pipe Cutter","Drain Auger 10m","Sealant & Teflon Kit","Water Pressure Gauge"],"local_vouch_source":"TB Mitra Bangunan Bekasi Utara","trade_screening_score":90,"trade_screening_passed":true,"bnsp_certified":false,"certificate_label":null},"tier3_track_record":{"completed_jobs":29,"dispute_free_rate":96.5,"avg_response_minutes":8}}'::jsonb,
    4.80, ST_GeogFromText('SRID=4326;POINT(107.0012 -6.2248)'), 35000, 'Pipe & Drain Tech', 'Summarecon, Bekasi', 29, 'Mon–Sat · 08:00 – 18:00', 262, 84
  ),
  (
    '22222222-2222-4222-8222-222222222219', '11111111-1111-4111-8111-111111111123', 'ac', TRUE, 3,
    '{"tier1_identity":{"ktp_verified":true,"domicile_area":"Pajajaran, Bogor","verified_at":"2026-01-17T08:00:00Z"},"tier2_competency":{"tool_kit_verified":true,"tool_kit_items":["Manifold Gauge R32/R410A","Digital Clamp Meter","High-Pressure AC Washer","Vacuum Pump 1/4 HP"],"local_vouch_source":"Bengkel AC Pajajaran & Pengelola Kos Baranangsiang","trade_screening_score":94,"trade_screening_passed":true,"bnsp_certified":true,"certificate_label":"BNSP Teknisi Tata Udara Level II"},"tier3_track_record":{"completed_jobs":41,"dispute_free_rate":98.0,"avg_response_minutes":6}}'::jsonb,
    4.90, ST_GeogFromText('SRID=4326;POINT(106.8062 -6.5944)'), 35000, 'AC Specialist', 'Pajajaran, Bogor', 41, 'Mon–Sat · 08:00 – 18:00', 158, 108
  ),
  (
    '22222222-2222-4222-8222-222222222220', '11111111-1111-4111-8111-111111111124', 'plumbing', TRUE, 3,
    '{"tier1_identity":{"ktp_verified":true,"domicile_area":"Tanah Sareal, Bogor","verified_at":"2026-01-26T09:30:00Z"},"tier2_competency":{"tool_kit_verified":true,"tool_kit_items":["Pipe Wrench 14-inch","Drain Auger 10m","PPR Pipe Welder","Submersible Test Pump"],"local_vouch_source":"Ketua RW 05 Tanah Sareal & TB Jaya Bogor","trade_screening_score":91,"trade_screening_passed":true,"bnsp_certified":false,"certificate_label":"BLK Kota Bogor — Plambing & Pompa Air"},"tier3_track_record":{"completed_jobs":33,"dispute_free_rate":97.0,"avg_response_minutes":8}}'::jsonb,
    4.80, ST_GeogFromText('SRID=4326;POINT(106.7985 -6.5712)'), 35000, 'Plumbing Specialist', 'Tanah Sareal, Bogor', 33, 'Mon–Sat · 08:00 – 18:00', 138, 78
  ),
  (
    '22222222-2222-4222-8222-222222222221', '11111111-1111-4111-8111-111111111125', 'electrical', TRUE, 3,
    '{"tier1_identity":{"ktp_verified":true,"domicile_area":"Baranangsiang, Bogor","verified_at":"2026-01-23T08:15:00Z"},"tier2_competency":{"tool_kit_verified":true,"tool_kit_items":["True-RMS Multimeter","Insulation Tester","VDE Insulated Screwdrivers","Non-Contact Voltage Detector"],"local_vouch_source":"Paguyuban Teknisi Listrik Bogor Timur","trade_screening_score":94,"trade_screening_passed":true,"bnsp_certified":true,"certificate_label":"BNSP Teknisi Instalasi Pemanfaatan Tenaga Listrik"},"tier3_track_record":{"completed_jobs":37,"dispute_free_rate":98.4,"avg_response_minutes":7}}'::jsonb,
    4.85, ST_GeogFromText('SRID=4326;POINT(106.8118 -6.6052)'), 35000, 'Electrical Specialist', 'Baranangsiang, Bogor', 37, 'Mon–Sat · 08:00 – 18:00', 184, 132
  ),
  -- Cianjur
  (
    '22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111126', 'ac', TRUE, 3,
    '{"tier1_identity":{"ktp_verified":true,"domicile_area":"Solokpandan, Cianjur","verified_at":"2026-01-25T08:30:00Z"},"tier2_competency":{"tool_kit_verified":true,"tool_kit_items":["Manifold Gauge R32/R410A","Clamp Meter Digital","AC Jet Washer","AC Steam Cover"],"local_vouch_source":"Bengkel AC Siliwangi & Ketua RT 02 Solokpandan","trade_screening_score":92,"trade_screening_passed":true,"bnsp_certified":true,"certificate_label":"BNSP Teknisi Tata Udara Level II"},"tier3_track_record":{"completed_jobs":32,"dispute_free_rate":97.8,"avg_response_minutes":7}}'::jsonb,
    4.85, ST_GeogFromText('SRID=4326;POINT(107.1392 -6.8204)'), 35000, 'AC Specialist', 'Solokpandan, Cianjur', 32, 'Mon–Sat · 08:00 – 18:00', 162, 112
  ),
  (
    '22222222-2222-4222-8222-222222222223', '11111111-1111-4111-8111-111111111127', 'plumbing', TRUE, 3,
    '{"tier1_identity":{"ktp_verified":true,"domicile_area":"Cipanas, Cianjur","verified_at":"2026-02-02T09:00:00Z"},"tier2_competency":{"tool_kit_verified":true,"tool_kit_items":["Pipe Wrench 14-inch","Drain Auger 10m","PVC Pipe Cutter","Water Pressure Gauge"],"local_vouch_source":"TB Bangunan Cipanas & Pengurus Villa Cipanas","trade_screening_score":90,"trade_screening_passed":true,"bnsp_certified":false,"certificate_label":"BLK Cianjur — Plambing & Instalasi Air"},"tier3_track_record":{"completed_jobs":27,"dispute_free_rate":96.9,"avg_response_minutes":9}}'::jsonb,
    4.80, ST_GeogFromText('SRID=4326;POINT(107.0432 -6.7328)'), 35000, 'Plumbing Specialist', 'Cipanas, Cianjur', 27, 'Mon–Sat · 08:00 – 18:00', 115, 66
  ),
  (
    '22222222-2222-4222-8222-222222222224', '11111111-1111-4111-8111-111111111128', 'electrical', TRUE, 3,
    '{"tier1_identity":{"ktp_verified":true,"domicile_area":"Pamoyanan, Cianjur","verified_at":"2026-01-28T08:00:00Z"},"tier2_competency":{"tool_kit_verified":true,"tool_kit_items":["True-RMS Digital Multimeter","Insulation Resistance Tester","Insulated VDE Screwdriver Set","Non-Contact Voltage Detector"],"local_vouch_source":"Paguyuban Teknisi Listrik Cianjur & Toko Listrik Pamoyanan","trade_screening_score":95,"trade_screening_passed":true,"bnsp_certified":true,"certificate_label":"BNSP Teknisi Instalasi Pemanfaatan Tenaga Listrik"},"tier3_track_record":{"completed_jobs":35,"dispute_free_rate":98.6,"avg_response_minutes":6}}'::jsonb,
    4.90, ST_GeogFromText('SRID=4326;POINT(107.1476 -6.8132)'), 35000, 'Electrical Specialist', 'Pamoyanan, Cianjur', 35, 'Mon–Sat · 08:00 – 18:00', 196, 98
  )
ON CONFLICT (id) DO UPDATE SET
  user_id = EXCLUDED.user_id,
  trade_category = EXCLUDED.trade_category,
  is_verified = EXCLUDED.is_verified,
  verification_tier = EXCLUDED.verification_tier,
  verification_profile = EXCLUDED.verification_profile,
  rating = EXCLUDED.rating,
  location = EXCLUDED.location,
  base_inspection_fee = EXCLUDED.base_inspection_fee,
  specialty = EXCLUDED.specialty,
  area = EXCLUDED.area,
  jobs_count = EXCLUDED.jobs_count,
  weekly_hours = EXCLUDED.weekly_hours,
  map_pin_x = EXCLUDED.map_pin_x,
  map_pin_y = EXCLUDED.map_pin_y;

-- 36 clean 2-hour availability slots (2 per new technician, tomorrow 11:00–13:00 and 13:00–15:00 WIB)
WITH slot_pairs(slot1_id, slot2_id, tech_id) AS (
  VALUES
    ('33333333-3333-4333-8333-333333333313'::uuid, '33333333-3333-4333-8333-333333333314'::uuid, '22222222-2222-4222-8222-222222222207'::uuid),
    ('33333333-3333-4333-8333-333333333315'::uuid, '33333333-3333-4333-8333-333333333316'::uuid, '22222222-2222-4222-8222-222222222208'::uuid),
    ('33333333-3333-4333-8333-333333333317'::uuid, '33333333-3333-4333-8333-333333333318'::uuid, '22222222-2222-4222-8222-222222222209'::uuid),
    ('33333333-3333-4333-8333-333333333319'::uuid, '33333333-3333-4333-8333-333333333320'::uuid, '22222222-2222-4222-8222-222222222210'::uuid),
    ('33333333-3333-4333-8333-333333333321'::uuid, '33333333-3333-4333-8333-333333333322'::uuid, '22222222-2222-4222-8222-222222222211'::uuid),
    ('33333333-3333-4333-8333-333333333323'::uuid, '33333333-3333-4333-8333-333333333324'::uuid, '22222222-2222-4222-8222-222222222212'::uuid),
    ('33333333-3333-4333-8333-333333333325'::uuid, '33333333-3333-4333-8333-333333333326'::uuid, '22222222-2222-4222-8222-222222222213'::uuid),
    ('33333333-3333-4333-8333-333333333327'::uuid, '33333333-3333-4333-8333-333333333328'::uuid, '22222222-2222-4222-8222-222222222214'::uuid),
    ('33333333-3333-4333-8333-333333333329'::uuid, '33333333-3333-4333-8333-333333333330'::uuid, '22222222-2222-4222-8222-222222222215'::uuid),
    ('33333333-3333-4333-8333-333333333331'::uuid, '33333333-3333-4333-8333-333333333332'::uuid, '22222222-2222-4222-8222-222222222216'::uuid),
    ('33333333-3333-4333-8333-333333333333'::uuid, '33333333-3333-4333-8333-333333333334'::uuid, '22222222-2222-4222-8222-222222222217'::uuid),
    ('33333333-3333-4333-8333-333333333335'::uuid, '33333333-3333-4333-8333-333333333336'::uuid, '22222222-2222-4222-8222-222222222218'::uuid),
    ('33333333-3333-4333-8333-333333333337'::uuid, '33333333-3333-4333-8333-333333333338'::uuid, '22222222-2222-4222-8222-222222222219'::uuid),
    ('33333333-3333-4333-8333-333333333339'::uuid, '33333333-3333-4333-8333-333333333340'::uuid, '22222222-2222-4222-8222-222222222220'::uuid),
    ('33333333-3333-4333-8333-333333333341'::uuid, '33333333-3333-4333-8333-333333333342'::uuid, '22222222-2222-4222-8222-222222222221'::uuid),
    ('33333333-3333-4333-8333-333333333343'::uuid, '33333333-3333-4333-8333-333333333344'::uuid, '22222222-2222-4222-8222-222222222222'::uuid),
    ('33333333-3333-4333-8333-333333333345'::uuid, '33333333-3333-4333-8333-333333333346'::uuid, '22222222-2222-4222-8222-222222222223'::uuid),
    ('33333333-3333-4333-8333-333333333347'::uuid, '33333333-3333-4333-8333-333333333348'::uuid, '22222222-2222-4222-8222-222222222224'::uuid)
)
INSERT INTO public.availability_slots (id, technician_id, slot_start, slot_end, is_locked, travel_buffer_minutes)
SELECT
  slot1_id,
  tech_id,
  (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '11 hours') AT TIME ZONE 'Asia/Jakarta',
  (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '13 hours') AT TIME ZONE 'Asia/Jakarta',
  FALSE,
  30
FROM slot_pairs
UNION ALL
SELECT
  slot2_id,
  tech_id,
  (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '13 hours') AT TIME ZONE 'Asia/Jakarta',
  (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta') + INTERVAL '1 day' + INTERVAL '15 hours') AT TIME ZONE 'Asia/Jakarta',
  FALSE,
  30
FROM slot_pairs
ON CONFLICT (id) DO UPDATE SET
  technician_id = EXCLUDED.technician_id,
  slot_start = EXCLUDED.slot_start,
  slot_end = EXCLUDED.slot_end,
  is_locked = FALSE,
  travel_buffer_minutes = EXCLUDED.travel_buffer_minutes;
