import type { TradeCategory, VerificationProfile } from "@/types/database";
import { TECH_AVATAR_BY_ID } from "@/lib/avatars";
import { DEFAULT_PILOT_TECH_RADIUS_KM } from "@/lib/technicianLocation";

export interface MultiRegionProfileSeed {
  id: string;
  role: "technician";
  full_name: string;
  email: string;
  phone: string;
}

export interface MultiRegionTechnicianSeed {
  id: string;
  user_id: string;
  name: string;
  initials: string;
  avatar_url?: string;
  service_radius_km?: number;
  trade_category: TradeCategory;
  is_verified: true;
  rating: number;
  lat: number;
  lng: number;
  location: string;
  base_inspection_fee: number;
  specialty: string;
  area: string;
  jobs_count: number;
  weekly_hours: string;
  map_pin_x: number;
  map_pin_y: number;
  slot_ids: [string, string];
  verification_tier: number;
  verification_profile: VerificationProfile;
}

export interface MultiRegionReviewSeed {
  id: string;
  reviewerName: string;
  area: string;
  rating: number;
  dateLabel: string;
  tags: string[];
  comment: string;
}

const INSPECTION_FEE = 35000;
const HOURS = "Mon–Sat · 08:00 – 18:00";

function makeProfile(
  domicile: string,
  verifiedAt: string,
  tools: string[],
  vouch: string,
  score: number,
  bnsp: boolean,
  cert: string | null,
  jobs: number,
  disputeFree: number,
  avgResp: number
): VerificationProfile {
  return {
    tier1_identity: {
      ktp_verified: true,
      domicile_area: domicile,
      verified_at: verifiedAt,
    },
    tier2_competency: {
      tool_kit_verified: true,
      tool_kit_items: tools,
      local_vouch_source: vouch,
      trade_screening_score: score,
      trade_screening_passed: true,
      bnsp_certified: bnsp,
      certificate_label: cert,
    },
    tier3_track_record: {
      completed_jobs: jobs,
      dispute_free_rate: disputeFree,
      avg_response_minutes: avgResp,
    },
  };
}

export const MULTI_REGION_PROFILES: readonly MultiRegionProfileSeed[] = [
  // Bandung (Dago / Coblong / Cihampelas / Dipatiukur / Cisitu / Tamansari)
  {
    id: "11111111-1111-4111-8111-111111111111",
    role: "technician",
    full_name: "Kang Dadan",
    email: "dadan.bdg@toolmate.demo",
    phone: "+6281220000011",
  },
  {
    id: "11111111-1111-4111-8111-111111111112",
    role: "technician",
    full_name: "Kang Asep",
    email: "asep.bdg@toolmate.demo",
    phone: "+6281220000012",
  },
  {
    id: "11111111-1111-4111-8111-111111111113",
    role: "technician",
    full_name: "Pak Hendra",
    email: "hendra.bdg@toolmate.demo",
    phone: "+6281220000013",
  },
  {
    id: "11111111-1111-4111-8111-111111111114",
    role: "technician",
    full_name: "Kang Rian",
    email: "rian.bdg@toolmate.demo",
    phone: "+6281220000014",
  },
  {
    id: "11111111-1111-4111-8111-111111111115",
    role: "technician",
    full_name: "Pak Taufik",
    email: "taufik.bdg@toolmate.demo",
    phone: "+6281220000015",
  },
  {
    id: "11111111-1111-4111-8111-111111111116",
    role: "technician",
    full_name: "Kang Ilham",
    email: "ilham.bdg@toolmate.demo",
    phone: "+6281220000016",
  },
  // Jabodetabek (Jakarta Selatan, Tangerang, Bekasi, Bogor)
  {
    id: "11111111-1111-4111-8111-111111111117",
    role: "technician",
    full_name: "Bang Irfan",
    email: "irfan.jks@toolmate.demo",
    phone: "+6281220000017",
  },
  {
    id: "11111111-1111-4111-8111-111111111118",
    role: "technician",
    full_name: "Pak Wahyu",
    email: "wahyu.jks@toolmate.demo",
    phone: "+6281220000018",
  },
  {
    id: "11111111-1111-4111-8111-111111111119",
    role: "technician",
    full_name: "Mas Fajar",
    email: "fajar.tgr@toolmate.demo",
    phone: "+6281220000019",
  },
  {
    id: "11111111-1111-4111-8111-111111111120",
    role: "technician",
    full_name: "Pak Slamet",
    email: "slamet.tgr@toolmate.demo",
    phone: "+6281220000020",
  },
  {
    id: "11111111-1111-4111-8111-111111111121",
    role: "technician",
    full_name: "Bang Roni",
    email: "roni.bks@toolmate.demo",
    phone: "+6281220000021",
  },
  {
    id: "11111111-1111-4111-8111-111111111122",
    role: "technician",
    full_name: "Mas Eko",
    email: "eko.bks@toolmate.demo",
    phone: "+6281220000022",
  },
  {
    id: "11111111-1111-4111-8111-111111111123",
    role: "technician",
    full_name: "Kang Ujang",
    email: "ujang.bgr@toolmate.demo",
    phone: "+6281220000023",
  },
  {
    id: "11111111-1111-4111-8111-111111111124",
    role: "technician",
    full_name: "Pak Maman",
    email: "maman.bgr@toolmate.demo",
    phone: "+6281220000024",
  },
  {
    id: "11111111-1111-4111-8111-111111111125",
    role: "technician",
    full_name: "Kang Cecep",
    email: "cecep.bgr@toolmate.demo",
    phone: "+6281220000025",
  },
  // Cianjur (Pusat Kota & Cipanas)
  {
    id: "11111111-1111-4111-8111-111111111126",
    role: "technician",
    full_name: "Kang Ridwan",
    email: "ridwan.cjr@toolmate.demo",
    phone: "+6281220000026",
  },
  {
    id: "11111111-1111-4111-8111-111111111127",
    role: "technician",
    full_name: "Pak Yayan",
    email: "yayan.cjr@toolmate.demo",
    phone: "+6281220000027",
  },
  {
    id: "11111111-1111-4111-8111-111111111128",
    role: "technician",
    full_name: "Kang Deni",
    email: "deni.cjr@toolmate.demo",
    phone: "+6281220000028",
  },
];

const RAW_MULTI_REGION_TECHNICIANS: readonly MultiRegionTechnicianSeed[] = [
  // Bandung (6 pros)
  {
    id: "22222222-2222-4222-8222-222222222207",
    user_id: "11111111-1111-4111-8111-111111111111",
    name: "Kang Dadan",
    initials: "KD",
    trade_category: "ac",
    is_verified: true,
    rating: 4.9,
    lat: -6.8852,
    lng: 107.6138,
    location: "SRID=4326;POINT(107.6138 -6.8852)",
    base_inspection_fee: INSPECTION_FEE,
    specialty: "AC Specialist",
    area: "Dago, Bandung",
    jobs_count: 48,
    weekly_hours: HOURS,
    map_pin_x: 160,
    map_pin_y: 80,
    slot_ids: [
      "33333333-3333-4333-8333-333333333313",
      "33333333-3333-4333-8333-333333333314",
    ],
    verification_tier: 3,
    verification_profile: makeProfile(
      "Dago, Bandung",
      "2026-01-14T08:00:00Z",
      [
        "Manifold Gauge R32/R410A",
        "Digital Clamp Meter",
        "High-Pressure AC Jet Cleaner",
        "Vacuum Pump 1/4 HP",
      ],
      "Pengelola Kos Dago Asri & Bengkel AC Coblong Bandung",
      95,
      true,
      "BNSP Teknisi Tata Udara Level II",
      48,
      98.8,
      6
    ),
  },
  {
    id: "22222222-2222-4222-8222-222222222208",
    user_id: "11111111-1111-4111-8111-111111111112",
    name: "Kang Asep",
    initials: "KA",
    trade_category: "ac",
    is_verified: true,
    rating: 4.85,
    lat: -6.8964,
    lng: 107.6152,
    location: "SRID=4326;POINT(107.6152 -6.8964)",
    base_inspection_fee: INSPECTION_FEE,
    specialty: "AC & Cooling Tech",
    area: "Coblong, Bandung",
    jobs_count: 39,
    weekly_hours: HOURS,
    map_pin_x: 210,
    map_pin_y: 120,
    slot_ids: [
      "33333333-3333-4333-8333-333333333315",
      "33333333-3333-4333-8333-333333333316",
    ],
    verification_tier: 3,
    verification_profile: makeProfile(
      "Coblong, Bandung",
      "2026-01-22T09:15:00Z",
      [
        "Manifold Gauge Dual",
        "Infrared Thermometer",
        "Flaring & Swaging Kit",
        "AC Steam Cover",
      ],
      "Ketua RT 03/RW 06 Lebak Gede & Toko Sparepart AC Ganesha",
      92,
      false,
      "BLK Kota Bandung — Servis AC Split",
      39,
      97.4,
      7
    ),
  },
  {
    id: "22222222-2222-4222-8222-222222222209",
    user_id: "11111111-1111-4111-8111-111111111113",
    name: "Pak Hendra",
    initials: "PH",
    trade_category: "plumbing",
    is_verified: true,
    rating: 4.85,
    lat: -6.8935,
    lng: 107.6042,
    location: "SRID=4326;POINT(107.6042 -6.8935)",
    base_inspection_fee: INSPECTION_FEE,
    specialty: "Plumbing Specialist",
    area: "Cihampelas, Bandung",
    jobs_count: 34,
    weekly_hours: HOURS,
    map_pin_x: 130,
    map_pin_y: 110,
    slot_ids: [
      "33333333-3333-4333-8333-333333333317",
      "33333333-3333-4333-8333-333333333318",
    ],
    verification_tier: 3,
    verification_profile: makeProfile(
      "Cihampelas, Bandung",
      "2026-01-19T10:00:00Z",
      [
        "Pipe Wrench 14-inch",
        "Drain Auger 10m",
        "PPR Pipe Welder",
        "Water Pressure Gauge",
      ],
      "Pengurus RW 05 Cipaganti & TB Bangunan Cihampelas",
      93,
      true,
      "BNSP Pelaksana Pekerjaan Plambing",
      34,
      97.1,
      8
    ),
  },
  {
    id: "22222222-2222-4222-8222-222222222210",
    user_id: "11111111-1111-4111-8111-111111111114",
    name: "Kang Rian",
    initials: "KR",
    trade_category: "plumbing",
    is_verified: true,
    rating: 4.8,
    lat: -6.8891,
    lng: 107.6184,
    location: "SRID=4326;POINT(107.6184 -6.8891)",
    base_inspection_fee: INSPECTION_FEE,
    specialty: "Pipe & Drain Tech",
    area: "Dipatiukur, Bandung",
    jobs_count: 28,
    weekly_hours: HOURS,
    map_pin_x: 240,
    map_pin_y: 95,
    slot_ids: [
      "33333333-3333-4333-8333-333333333319",
      "33333333-3333-4333-8333-333333333320",
    ],
    verification_tier: 3,
    verification_profile: makeProfile(
      "Dipatiukur, Bandung",
      "2026-02-01T08:30:00Z",
      [
        "PVC Pipe Cutter",
        "Flexible Drain Snake 5m",
        "Sealant & Teflon Kit",
        "Submersible Test Pump",
      ],
      "Pengelola Kos Sekeloa & Paguyuban Tukang Dipatiukur",
      89,
      false,
      null,
      28,
      96.4,
      9
    ),
  },
  {
    id: "22222222-2222-4222-8222-222222222211",
    user_id: "11111111-1111-4111-8111-111111111115",
    name: "Pak Taufik",
    initials: "PT",
    trade_category: "electrical",
    is_verified: true,
    rating: 4.95,
    lat: -6.8818,
    lng: 107.6092,
    location: "SRID=4326;POINT(107.6092 -6.8818)",
    base_inspection_fee: INSPECTION_FEE,
    specialty: "Electrical Specialist",
    area: "Cisitu, Bandung",
    jobs_count: 53,
    weekly_hours: HOURS,
    map_pin_x: 155,
    map_pin_y: 62,
    slot_ids: [
      "33333333-3333-4333-8333-333333333321",
      "33333333-3333-4333-8333-333333333322",
    ],
    verification_tier: 3,
    verification_profile: makeProfile(
      "Cisitu, Bandung",
      "2026-01-11T07:45:00Z",
      [
        "True-RMS Digital Multimeter",
        "Insulation Resistance Tester (Megger)",
        "Insulated VDE Screwdriver Set",
        "Non-Contact Voltage Detector",
      ],
      "Paguyuban Teknisi Listrik Coblong & Ketua RW 10 Cisitu",
      96,
      true,
      "BNSP Teknisi Instalasi Pemanfaatan Tenaga Listrik",
      53,
      99.1,
      5
    ),
  },
  {
    id: "22222222-2222-4222-8222-222222222212",
    user_id: "11111111-1111-4111-8111-111111111116",
    name: "Kang Ilham",
    initials: "KI",
    trade_category: "electrical",
    is_verified: true,
    rating: 4.85,
    lat: -6.8988,
    lng: 107.6085,
    location: "SRID=4326;POINT(107.6085 -6.8988)",
    base_inspection_fee: INSPECTION_FEE,
    specialty: "MCB & Wiring Tech",
    area: "Tamansari, Bandung",
    jobs_count: 31,
    weekly_hours: HOURS,
    map_pin_x: 175,
    map_pin_y: 145,
    slot_ids: [
      "33333333-3333-4333-8333-333333333323",
      "33333333-3333-4333-8333-333333333324",
    ],
    verification_tier: 3,
    verification_profile: makeProfile(
      "Tamansari, Bandung",
      "2026-02-04T09:00:00Z",
      [
        "Digital Clamp Meter",
        "Earth Loop / Socket Tester",
        "Crimping Ferrule & Lug Kit",
        "Thermal Spot Checker",
      ],
      "Toko Listrik Tamansari & Pengelola Kos Balubur",
      91,
      false,
      "BLK Jawa Barat — Instalasi Listrik Bangunan",
      31,
      96.8,
      8
    ),
  },
  // Jabodetabek (9 pros: Jakarta Selatan, Tangerang, Bekasi, Bogor)
  {
    id: "22222222-2222-4222-8222-222222222213",
    user_id: "11111111-1111-4111-8111-111111111117",
    name: "Bang Irfan",
    initials: "BI",
    trade_category: "ac",
    is_verified: true,
    rating: 4.9,
    lat: -6.2607,
    lng: 106.8133,
    location: "SRID=4326;POINT(106.8133 -6.2607)",
    base_inspection_fee: INSPECTION_FEE,
    specialty: "AC Specialist",
    area: "Kemang, Jakarta Selatan",
    jobs_count: 44,
    weekly_hours: HOURS,
    map_pin_x: 148,
    map_pin_y: 88,
    slot_ids: [
      "33333333-3333-4333-8333-333333333325",
      "33333333-3333-4333-8333-333333333326",
    ],
    verification_tier: 3,
    verification_profile: makeProfile(
      "Kemang, Jakarta Selatan",
      "2026-01-16T08:00:00Z",
      [
        "Manifold Gauge R32/R410A",
        "Clamp Meter Digital",
        "AC Jet Washer",
        "Vacuum Pump",
      ],
      "Asosiasi Teknisi Pendingin Jakarta Selatan",
      94,
      true,
      "BNSP Teknisi Tata Udara Level II",
      44,
      98.2,
      7
    ),
  },
  {
    id: "22222222-2222-4222-8222-222222222214",
    user_id: "11111111-1111-4111-8111-111111111118",
    name: "Pak Wahyu",
    initials: "PW",
    trade_category: "electrical",
    is_verified: true,
    rating: 4.9,
    lat: -6.2305,
    lng: 106.8492,
    location: "SRID=4326;POINT(106.8492 -6.2305)",
    base_inspection_fee: INSPECTION_FEE,
    specialty: "Electrical Specialist",
    area: "Tebet, Jakarta Selatan",
    jobs_count: 47,
    weekly_hours: HOURS,
    map_pin_x: 205,
    map_pin_y: 74,
    slot_ids: [
      "33333333-3333-4333-8333-333333333327",
      "33333333-3333-4333-8333-333333333328",
    ],
    verification_tier: 3,
    verification_profile: makeProfile(
      "Tebet, Jakarta Selatan",
      "2026-01-15T09:00:00Z",
      [
        "True-RMS Multimeter",
        "Insulation Tester",
        "VDE Insulated Driver Set",
        "Voltage Detector",
      ],
      "Paguyuban Instalatur Listrik Tebet & Ketua RW 04",
      95,
      true,
      "BNSP Teknisi Instalasi Tenaga Listrik",
      47,
      98.9,
      6
    ),
  },
  {
    id: "22222222-2222-4222-8222-222222222215",
    user_id: "11111111-1111-4111-8111-111111111119",
    name: "Mas Fajar",
    initials: "MF",
    trade_category: "plumbing",
    is_verified: true,
    rating: 4.85,
    lat: -6.2768,
    lng: 106.7224,
    location: "SRID=4326;POINT(106.7224 -6.2768)",
    base_inspection_fee: INSPECTION_FEE,
    specialty: "Plumbing Specialist",
    area: "Bintaro, Tangerang",
    jobs_count: 36,
    weekly_hours: HOURS,
    map_pin_x: 118,
    map_pin_y: 126,
    slot_ids: [
      "33333333-3333-4333-8333-333333333329",
      "33333333-3333-4333-8333-333333333330",
    ],
    verification_tier: 3,
    verification_profile: makeProfile(
      "Bintaro, Tangerang",
      "2026-01-21T08:45:00Z",
      [
        "Pipe Wrench 14-inch",
        "Drain Auger 10m",
        "PPR Pipe Welder",
        "Pressure Gauge",
      ],
      "TB Bangunan Sektor 9 Bintaro & Pengurus Cluster",
      92,
      true,
      "BNSP Pelaksana Pekerjaan Plambing",
      36,
      97.5,
      8
    ),
  },
  {
    id: "22222222-2222-4222-8222-222222222216",
    user_id: "11111111-1111-4111-8111-111111111120",
    name: "Pak Slamet",
    initials: "PS",
    trade_category: "ac",
    is_verified: true,
    rating: 4.8,
    lat: -6.3018,
    lng: 106.6525,
    location: "SRID=4326;POINT(106.6525 -6.3018)",
    base_inspection_fee: INSPECTION_FEE,
    specialty: "AC & Cooling Tech",
    area: "BSD City, Tangerang",
    jobs_count: 30,
    weekly_hours: HOURS,
    map_pin_x: 96,
    map_pin_y: 142,
    slot_ids: [
      "33333333-3333-4333-8333-333333333331",
      "33333333-3333-4333-8333-333333333332",
    ],
    verification_tier: 3,
    verification_profile: makeProfile(
      "BSD City, Tangerang",
      "2026-01-27T10:15:00Z",
      [
        "Manifold Gauge Dual",
        "Digital Clamp Meter",
        "AC Jet Cleaner",
        "Flaring Kit",
      ],
      "Bengkel Pendingin Serpong & Pengelola Ruko BSD",
      90,
      false,
      "BLK Tangerang Selatan — Servis AC",
      30,
      96.7,
      9
    ),
  },
  {
    id: "22222222-2222-4222-8222-222222222217",
    user_id: "11111111-1111-4111-8111-111111111121",
    name: "Bang Roni",
    initials: "BR",
    trade_category: "electrical",
    is_verified: true,
    rating: 4.85,
    lat: -6.2672,
    lng: 106.9735,
    location: "SRID=4326;POINT(106.9735 -6.2672)",
    base_inspection_fee: INSPECTION_FEE,
    specialty: "MCB & Wiring Tech",
    area: "Galaxy, Bekasi",
    jobs_count: 38,
    weekly_hours: HOURS,
    map_pin_x: 242,
    map_pin_y: 104,
    slot_ids: [
      "33333333-3333-4333-8333-333333333333",
      "33333333-3333-4333-8333-333333333334",
    ],
    verification_tier: 3,
    verification_profile: makeProfile(
      "Galaxy, Bekasi",
      "2026-01-24T08:20:00Z",
      [
        "Digital Clamp Meter",
        "Earth Loop Tester",
        "Insulated VDE Set",
        "Crimping Lug Kit",
      ],
      "Paguyuban Teknisi Listrik Bekasi Selatan",
      93,
      true,
      "BNSP Teknisi Instalasi Listrik",
      38,
      97.9,
      7
    ),
  },
  {
    id: "22222222-2222-4222-8222-222222222218",
    user_id: "11111111-1111-4111-8111-111111111122",
    name: "Mas Eko",
    initials: "ME",
    trade_category: "plumbing",
    is_verified: true,
    rating: 4.8,
    lat: -6.2248,
    lng: 107.0012,
    location: "SRID=4326;POINT(107.0012 -6.2248)",
    base_inspection_fee: INSPECTION_FEE,
    specialty: "Pipe & Drain Tech",
    area: "Summarecon, Bekasi",
    jobs_count: 29,
    weekly_hours: HOURS,
    map_pin_x: 262,
    map_pin_y: 84,
    slot_ids: [
      "33333333-3333-4333-8333-333333333335",
      "33333333-3333-4333-8333-333333333336",
    ],
    verification_tier: 3,
    verification_profile: makeProfile(
      "Summarecon, Bekasi",
      "2026-02-03T09:10:00Z",
      [
        "PVC Pipe Cutter",
        "Drain Auger 10m",
        "Sealant & Teflon Kit",
        "Water Pressure Gauge",
      ],
      "TB Mitra Bangunan Bekasi Utara",
      90,
      false,
      null,
      29,
      96.5,
      8
    ),
  },
  {
    id: "22222222-2222-4222-8222-222222222219",
    user_id: "11111111-1111-4111-8111-111111111123",
    name: "Kang Ujang",
    initials: "KU",
    trade_category: "ac",
    is_verified: true,
    rating: 4.9,
    lat: -6.5944,
    lng: 106.8062,
    location: "SRID=4326;POINT(106.8062 -6.5944)",
    base_inspection_fee: INSPECTION_FEE,
    specialty: "AC Specialist",
    area: "Pajajaran, Bogor",
    jobs_count: 41,
    weekly_hours: HOURS,
    map_pin_x: 158,
    map_pin_y: 108,
    slot_ids: [
      "33333333-3333-4333-8333-333333333337",
      "33333333-3333-4333-8333-333333333338",
    ],
    verification_tier: 3,
    verification_profile: makeProfile(
      "Pajajaran, Bogor",
      "2026-01-17T08:00:00Z",
      [
        "Manifold Gauge R32/R410A",
        "Digital Clamp Meter",
        "High-Pressure AC Washer",
        "Vacuum Pump 1/4 HP",
      ],
      "Bengkel AC Pajajaran & Pengelola Kos Baranangsiang",
      94,
      true,
      "BNSP Teknisi Tata Udara Level II",
      41,
      98.0,
      6
    ),
  },
  {
    id: "22222222-2222-4222-8222-222222222220",
    user_id: "11111111-1111-4111-8111-111111111124",
    name: "Pak Maman",
    initials: "PM",
    trade_category: "plumbing",
    is_verified: true,
    rating: 4.8,
    lat: -6.5712,
    lng: 106.7985,
    location: "SRID=4326;POINT(106.7985 -6.5712)",
    base_inspection_fee: INSPECTION_FEE,
    specialty: "Plumbing Specialist",
    area: "Tanah Sareal, Bogor",
    jobs_count: 33,
    weekly_hours: HOURS,
    map_pin_x: 138,
    map_pin_y: 78,
    slot_ids: [
      "33333333-3333-4333-8333-333333333339",
      "33333333-3333-4333-8333-333333333340",
    ],
    verification_tier: 3,
    verification_profile: makeProfile(
      "Tanah Sareal, Bogor",
      "2026-01-26T09:30:00Z",
      [
        "Pipe Wrench 14-inch",
        "Drain Auger 10m",
        "PPR Pipe Welder",
        "Submersible Test Pump",
      ],
      "Ketua RW 05 Tanah Sareal & TB Jaya Bogor",
      91,
      false,
      "BLK Kota Bogor — Plambing & Pompa Air",
      33,
      97.0,
      8
    ),
  },
  {
    id: "22222222-2222-4222-8222-222222222221",
    user_id: "11111111-1111-4111-8111-111111111125",
    name: "Kang Cecep",
    initials: "KC",
    trade_category: "electrical",
    is_verified: true,
    rating: 4.85,
    lat: -6.6052,
    lng: 106.8118,
    location: "SRID=4326;POINT(106.8118 -6.6052)",
    base_inspection_fee: INSPECTION_FEE,
    specialty: "Electrical Specialist",
    area: "Baranangsiang, Bogor",
    jobs_count: 37,
    weekly_hours: HOURS,
    map_pin_x: 184,
    map_pin_y: 132,
    slot_ids: [
      "33333333-3333-4333-8333-333333333341",
      "33333333-3333-4333-8333-333333333342",
    ],
    verification_tier: 3,
    verification_profile: makeProfile(
      "Baranangsiang, Bogor",
      "2026-01-23T08:15:00Z",
      [
        "True-RMS Multimeter",
        "Insulation Tester",
        "VDE Insulated Screwdrivers",
        "Non-Contact Voltage Detector",
      ],
      "Paguyuban Teknisi Listrik Bogor Timur",
      94,
      true,
      "BNSP Teknisi Instalasi Pemanfaatan Tenaga Listrik",
      37,
      98.4,
      7
    ),
  },
  // Cianjur (3 pros: 1 AC, 1 Plumbing, 1 Electrical)
  {
    id: "22222222-2222-4222-8222-222222222222",
    user_id: "11111111-1111-4111-8111-111111111126",
    name: "Kang Ridwan",
    initials: "KR",
    trade_category: "ac",
    is_verified: true,
    rating: 4.85,
    lat: -6.8204,
    lng: 107.1392,
    location: "SRID=4326;POINT(107.1392 -6.8204)",
    base_inspection_fee: INSPECTION_FEE,
    specialty: "AC Specialist",
    area: "Solokpandan, Cianjur",
    jobs_count: 32,
    weekly_hours: HOURS,
    map_pin_x: 162,
    map_pin_y: 112,
    slot_ids: [
      "33333333-3333-4333-8333-333333333343",
      "33333333-3333-4333-8333-333333333344",
    ],
    verification_tier: 3,
    verification_profile: makeProfile(
      "Solokpandan, Cianjur",
      "2026-01-25T08:30:00Z",
      [
        "Manifold Gauge R32/R410A",
        "Clamp Meter Digital",
        "AC Jet Washer",
        "AC Steam Cover",
      ],
      "Bengkel AC Siliwangi & Ketua RT 02 Solokpandan",
      92,
      true,
      "BNSP Teknisi Tata Udara Level II",
      32,
      97.8,
      7
    ),
  },
  {
    id: "22222222-2222-4222-8222-222222222223",
    user_id: "11111111-1111-4111-8111-111111111127",
    name: "Pak Yayan",
    initials: "PY",
    trade_category: "plumbing",
    is_verified: true,
    rating: 4.8,
    lat: -6.7328,
    lng: 107.0432,
    location: "SRID=4326;POINT(107.0432 -6.7328)",
    base_inspection_fee: INSPECTION_FEE,
    specialty: "Plumbing Specialist",
    area: "Cipanas, Cianjur",
    jobs_count: 27,
    weekly_hours: HOURS,
    map_pin_x: 115,
    map_pin_y: 66,
    slot_ids: [
      "33333333-3333-4333-8333-333333333345",
      "33333333-3333-4333-8333-333333333346",
    ],
    verification_tier: 3,
    verification_profile: makeProfile(
      "Cipanas, Cianjur",
      "2026-02-02T09:00:00Z",
      [
        "Pipe Wrench 14-inch",
        "Drain Auger 10m",
        "PVC Pipe Cutter",
        "Water Pressure Gauge",
      ],
      "TB Bangunan Cipanas & Pengurus Villa Cipanas",
      90,
      false,
      "BLK Cianjur — Plambing & Instalasi Air",
      27,
      96.9,
      9
    ),
  },
  {
    id: "22222222-2222-4222-8222-222222222224",
    user_id: "11111111-1111-4111-8111-111111111128",
    name: "Kang Deni",
    initials: "KD",
    trade_category: "electrical",
    is_verified: true,
    rating: 4.9,
    lat: -6.8132,
    lng: 107.1476,
    location: "SRID=4326;POINT(107.1476 -6.8132)",
    base_inspection_fee: INSPECTION_FEE,
    specialty: "Electrical Specialist",
    area: "Pamoyanan, Cianjur",
    jobs_count: 35,
    weekly_hours: HOURS,
    map_pin_x: 196,
    map_pin_y: 98,
    slot_ids: [
      "33333333-3333-4333-8333-333333333347",
      "33333333-3333-4333-8333-333333333348",
    ],
    verification_tier: 3,
    verification_profile: makeProfile(
      "Pamoyanan, Cianjur",
      "2026-01-28T08:00:00Z",
      [
        "True-RMS Digital Multimeter",
        "Insulation Resistance Tester",
        "Insulated VDE Screwdriver Set",
        "Non-Contact Voltage Detector",
      ],
      "Paguyuban Teknisi Listrik Cianjur & Toko Listrik Pamoyanan",
      95,
      true,
      "BNSP Teknisi Instalasi Pemanfaatan Tenaga Listrik",
      35,
      98.6,
      6
    ),
  },
];

export const MULTI_REGION_TECHNICIANS: readonly MultiRegionTechnicianSeed[] =
  RAW_MULTI_REGION_TECHNICIANS.map((t) => ({
    ...t,
    avatar_url: t.avatar_url ?? TECH_AVATAR_BY_ID[t.id],
    service_radius_km: t.service_radius_km ?? DEFAULT_PILOT_TECH_RADIUS_KM,
  }));

export const MULTI_REGION_SLOT_IDS: readonly string[] =
  MULTI_REGION_TECHNICIANS.flatMap((t) => [...t.slot_ids]);

export const MULTI_REGION_COORDS_BY_ID: Record<
  string,
  { lat: number; lng: number }
> = Object.fromEntries(
  MULTI_REGION_TECHNICIANS.map((t) => [t.id, { lat: t.lat, lng: t.lng }])
);

export const MULTI_REGION_VERIFICATION_BY_TECH_ID: Record<
  string,
  { verification_tier: number; verification_profile: VerificationProfile }
> = Object.fromEntries(
  MULTI_REGION_TECHNICIANS.map((t) => [
    t.id,
    {
      verification_tier: t.verification_tier,
      verification_profile: t.verification_profile,
    },
  ])
);

export const MULTI_REGION_REVIEWS_BY_TECH_ID: Record<
  string,
  MultiRegionReviewSeed[]
> = {
  "22222222-2222-4222-8222-222222222207": [
    {
      id: "rev-dadan-1",
      reviewerName: "Naufal A.",
      area: "Dago, Bandung",
      rating: 5,
      dateLabel: "3 days ago",
      tags: ["On Time", "Transparent Price"],
      comment:
        "Arrived at our Dago boarding house in 15 minutes, flushed the blocked AC drain cleanly, and matched the upfront quote.",
    },
  ],
  "22222222-2222-4222-8222-222222222208": [
    {
      id: "rev-asep-1",
      reviewerName: "Tiara S.",
      area: "Coblong, Bandung",
      rating: 5,
      dateLabel: "1 week ago",
      tags: ["Clean Work", "Clear Explanation"],
      comment:
        "Brought a full wash cover near ITB Ganesha. Explained why the capacitor failed without pushing unnecessary freon.",
    },
  ],
  "22222222-2222-4222-8222-222222222209": [
    {
      id: "rev-hendra-1",
      reviewerName: "Bima R.",
      area: "Cihampelas, Bandung",
      rating: 5,
      dateLabel: "5 days ago",
      tags: ["Clean Work", "Transparent Price"],
      comment:
        "Replaced the leaking under-sink P-trap and tested water pressure before packing up.",
    },
  ],
  "22222222-2222-4222-8222-222222222211": [
    {
      id: "rev-taufik-1",
      reviewerName: "Alya K.",
      area: "Cisitu, Bandung",
      rating: 5,
      dateLabel: "4 days ago",
      tags: ["Clear Explanation", "On Time"],
      comment:
        "Isolated the tripping MCB breaker safely and verified grounding with his multimeter.",
    },
  ],
  "22222222-2222-4222-8222-222222222222": [
    {
      id: "rev-ridwan-1",
      reviewerName: "Rizky M.",
      area: "Solokpandan, Cianjur",
      rating: 5,
      dateLabel: "6 days ago",
      tags: ["On Time", "Transparent Price"],
      comment:
        "Quick AC coil wash and drain flush in central Cianjur. Neat work and fair price.",
    },
  ],
};
