export const FENG_SHUI_AREAS = [
  'bedroom',
  'entrance',
  'study',
  'living',
  'workstation',
  'kitchen',
  'bathroom',
  'dining',
  'hallway',
  'garden',
  'office',
] as const;

export const FENG_SHUI_DIRECTIONS = [
  'north',
  'northEast',
  'east',
  'southEast',
  'south',
  'southWest',
  'west',
  'northWest',
  'center',
  'unknown',
] as const;

export const FENG_SHUI_ELEMENTS = ['🔥', '🌊', '🌬️', '🌍', '🪵'] as const;

export const FENG_SHUI_ELEMENT_LABELS: Record<FengShuiElementEmoji, string> = {
  '🔥': 'Fire',
  '🌊': 'Water',
  '🌬️': 'Metal',
  '🌍': 'Earth',
  '🪵': 'Wood',
};

export type FengShuiAreaId = (typeof FENG_SHUI_AREAS)[number];
export type CompassDirection = (typeof FENG_SHUI_DIRECTIONS)[number];
export type FengShuiElementEmoji = (typeof FENG_SHUI_ELEMENTS)[number];

export const FENG_SHUI_AREA_LABELS: Record<FengShuiAreaId, string> = {
  bedroom: 'Master Bedroom',
  entrance: 'Entrance',
  study: 'Study',
  living: 'Living Room',
  workstation: 'Workstation',
  kitchen: 'Kitchen',
  bathroom: 'Bathroom',
  dining: 'Dining Room',
  hallway: 'Hallway',
  garden: 'Garden / Balcony',
  office: 'Office',
};

export const FENG_SHUI_AREA_IMAGES: Record<FengShuiAreaId, string> = {
  bedroom: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=800&q=80',
  entrance: 'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=800&q=80',
  study: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=800&q=80',
  living: 'https://images.unsplash.com/photo-1505691723518-36a5ac3be353?auto=format&fit=crop&w=800&q=80',
  workstation: 'https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=800&q=80',
  kitchen: 'https://images.unsplash.com/photo-1474620549416-1a1c03d2508c?auto=format&fit=crop&w=800&q=80',
  bathroom: 'https://images.unsplash.com/photo-1505691723518-36a5ac3be353?auto=format&fit=crop&w=800&q=80&sat=-20',
  dining: 'https://images.unsplash.com/photo-1493666438817-866a91353ca9?auto=format&fit=crop&w=800&q=80',
  hallway: 'https://images.unsplash.com/photo-1489515217757-5fd1be406fef?auto=format&fit=crop&w=800&q=80',
  garden: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=800&q=80',
  office: 'https://images.unsplash.com/photo-1545239351-1141bd82e8a6?auto=format&fit=crop&w=800&q=80',
};

export const PARTNER_SHARED_AREAS: ReadonlySet<FengShuiAreaId> = new Set([
  'bedroom',
  'living',
  'dining',
  'garden',
]);
