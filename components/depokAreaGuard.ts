import { SERVICE_HUB_PRESETS, haversineKm, type ServiceHubPreset } from "@/lib/geo";

export type ServiceCityPreset = ServiceHubPreset;
export const SERVICE_CITY_PRESETS: ServiceCityPreset[] = SERVICE_HUB_PRESETS;

export interface DepokServiceAreaPreset {
  id: string;
  label: string;
  area: string;
  address: string;
  coords: { lat: number; lng: number };
}

export const DEPOK_SERVICE_AREAS: DepokServiceAreaPreset[] = [
  {
    id: "kukusan",
    label: "Kukusan",
    area: "Kukusan, Depok",
    address: "Jl. Kukusan Raya No. 18, Beji, Depok",
    coords: { lat: -6.3645, lng: 106.824 },
  },
  {
    id: "margonda",
    label: "Margonda",
    area: "Margonda Raya, Depok",
    address: "Jl. Margonda Raya No. 214, Kemiri Muka, Depok",
    coords: { lat: -6.3698, lng: 106.8336 },
  },
  {
    id: "beji",
    label: "Beji",
    area: "Beji, Depok",
    address: "Jl. Nusantara Raya No. 42, Beji, Depok",
    coords: { lat: -6.3742, lng: 106.8145 },
  },
  {
    id: "pondok-cina",
    label: "Pondok Cina",
    area: "Pondok Cina, Depok",
    address: "Jl. Pondok Cina No. 9, Beji, Depok",
    coords: { lat: -6.3728, lng: 106.8322 },
  },
  {
    id: "ui-campus",
    label: "UI Campus Area",
    area: "UI Campus Area, Depok",
    address: "Jl. Prof. DR. Miriam Budiardjo, Kukusan, Depok",
    coords: { lat: -6.3627, lng: 106.8272 },
  },
  {
    id: "kelapa-dua",
    label: "Kelapa Dua",
    area: "Kelapa Dua, Depok",
    address: "Jl. Akses UI No. 26, Kelapa Dua, Cimanggis, Depok",
    coords: { lat: -6.3547, lng: 106.8428 },
  },
];

interface DepokZoneCoord {
  key: string;
  lat: number;
  lng: number;
}

export const KNOWN_DEPOK_ZONES: DepokZoneCoord[] = [
  { key: "kukusan", lat: -6.3645, lng: 106.824 },
  { key: "margonda", lat: -6.3698, lng: 106.8336 },
  { key: "beji", lat: -6.3742, lng: 106.8145 },
  { key: "pondok cina", lat: -6.3728, lng: 106.8322 },
  { key: "ui campus", lat: -6.3627, lng: 106.8272 },
  { key: "kelapa dua", lat: -6.3547, lng: 106.8428 },
  { key: "sawangan", lat: -6.4026, lng: 106.7689 },
  { key: "bojongsari", lat: -6.3971, lng: 106.7429 },
  { key: "cinere", lat: -6.3408, lng: 106.7825 },
  { key: "limo", lat: -6.3642, lng: 106.7745 },
  { key: "cipayung", lat: -6.4167, lng: 106.8031 },
  { key: "cilodong", lat: -6.4258, lng: 106.8442 },
  { key: "tapos", lat: -6.4281, lng: 106.8856 },
  { key: "sukmajaya", lat: -6.3924, lng: 106.8453 },
  { key: "pancoran mas", lat: -6.3941, lng: 106.8149 },
  { key: "cimanggis", lat: -6.3692, lng: 106.8669 },
  { key: "citayam", lat: -6.4472, lng: 106.8025 },
  { key: "depok timur", lat: -6.3895, lng: 106.8461 },
  { key: "depok lama", lat: -6.4024, lng: 106.8195 },
  { key: "tanah baru", lat: -6.3702, lng: 106.8032 },
  { key: "kemiri muka", lat: -6.3736, lng: 106.8331 },
  { key: "cibubur", lat: -6.3724, lng: 106.8992 },
  // Bandung
  { key: "dago", lat: -6.8852, lng: 107.6138 },
  { key: "coblong", lat: -6.8964, lng: 107.6152 },
  { key: "ganesha", lat: -6.8915, lng: 107.6107 },
  { key: "cihampelas", lat: -6.8935, lng: 107.6042 },
  { key: "dipatiukur", lat: -6.8891, lng: 107.6184 },
  { key: "cisitu", lat: -6.8818, lng: 107.6092 },
  { key: "tamansari", lat: -6.8988, lng: 107.6085 },
  { key: "bandung", lat: -6.8915, lng: 107.6107 },
  // Jabodetabek
  { key: "kemang", lat: -6.2607, lng: 106.8133 },
  { key: "tebet", lat: -6.2305, lng: 106.8492 },
  { key: "kebayoran", lat: -6.2442, lng: 106.8006 },
  { key: "jakarta selatan", lat: -6.2615, lng: 106.8106 },
  { key: "pajajaran", lat: -6.5944, lng: 106.8062 },
  { key: "baranangsiang", lat: -6.6052, lng: 106.8118 },
  { key: "bogor", lat: -6.5971, lng: 106.806 },
  { key: "bintaro", lat: -6.2768, lng: 106.7224 },
  { key: "bsd", lat: -6.3018, lng: 106.6525 },
  { key: "tangerang", lat: -6.2835, lng: 106.712 },
  { key: "galaxy", lat: -6.2672, lng: 106.9735 },
  { key: "summarecon", lat: -6.2248, lng: 107.0012 },
  { key: "bekasi", lat: -6.2672, lng: 106.9735 },
  // Cianjur
  { key: "cianjur", lat: -6.8168, lng: 107.1425 },
  { key: "cipanas", lat: -6.7328, lng: 107.0432 },
  { key: "solokpandan", lat: -6.8204, lng: 107.1392 },
  { key: "pamoyanan", lat: -6.8132, lng: 107.1476 },
];

function matchZones(text: string): DepokZoneCoord[] {
  const normalized = text.toLowerCase();
  return KNOWN_DEPOK_ZONES.filter((zone) => {
    const escaped = zone.key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "i");
    return regex.test(normalized);
  });
}

export function isAddressFarFromGps({
  gpsActive,
  gpsCoords,
  gpsAreaLabel,
  typedAddress,
}: {
  gpsActive: boolean;
  gpsCoords: { lat: number; lng: number } | null;
  gpsAreaLabel: string | null;
  typedAddress: string;
}): boolean {
  if (!gpsActive || !gpsCoords || !typedAddress.trim()) {
    return false;
  }

  const typedZones = matchZones(typedAddress);
  if (typedZones.length === 0) {
    return false;
  }

  const exceedsDistance = typedZones.some(
    (zone) => haversineKm(gpsCoords.lat, gpsCoords.lng, zone.lat, zone.lng) > 3
  );
  if (exceedsDistance) {
    return true;
  }

  if (gpsAreaLabel) {
    const gpsZones = matchZones(gpsAreaLabel);
    if (gpsZones.length > 0) {
      const gpsKeys = new Set(gpsZones.map((z) => z.key));
      const mentionsGpsZone = typedZones.some((z) => gpsKeys.has(z.key));
      if (!mentionsGpsZone) {
        return true;
      }
    }
  }

  return false;
}
