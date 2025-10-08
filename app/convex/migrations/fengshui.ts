import { CompassDirection, ElementEmoji, FengShuiAreaId } from '../schema';

type MigrationCtx = {
  db: {
    query(table: string): any;
    insert(table: string, doc: Record<string, any>): Promise<string>;
    patch(id: string, update: Record<string, any>): Promise<void>;
  };
  log?: {
    info?: (message: string, meta?: Record<string, any>) => void;
    warn?: (message: string, meta?: Record<string, any>) => void;
    error?: (message: string, meta?: Record<string, any>) => void;
  } | ((message: string, meta?: Record<string, any>) => void);
};

type LegacyRecoDoc = {
  _id: string;
  userId: string;
  areas?: any[];
  areaMetadata?: any[];
  rooms?: any[];
  recommendations?: any[];
  recos?: any[];
  items?: any[];
  generatedAt?: number;
  updatedAt?: number;
  _creationTime?: number;
  areasKey?: string;
};

type MigrationSummary = {
  processed: number;
  migratedAreas: number;
  migratedRecommendations: number;
  skipped: number;
};

type NormalizedReco = {
  action: string;
  explainer: string;
  element?: string;
  priority?: number;
};

const AREA_IDS = new Set(extractUnion(FengShuiAreaId));
const DIRECTION_IDS = new Set(extractUnion(CompassDirection));
const ELEMENT_IDS = new Set(extractUnion(ElementEmoji));

const AREA_ALIASES: Record<string, string> = {
  bedroom: 'bedroom',
  primarybedroom: 'bedroom',
  masterbedroom: 'bedroom',
  entrance: 'entrance',
  entryway: 'entrance',
  foyer: 'entrance',
  study: 'study',
  studyroom: 'study',
  office: 'office',
  homeoffice: 'workstation',
  workstation: 'workstation',
  desk: 'workstation',
  workspace: 'workstation',
  living: 'living',
  livingroom: 'living',
  livingarea: 'living',
  lounge: 'living',
  kitchen: 'kitchen',
  bathroom: 'bathroom',
  bath: 'bathroom',
  dining: 'dining',
  diningroom: 'dining',
  hallway: 'hallway',
  corridor: 'hallway',
  garden: 'garden',
  patio: 'garden',
};

const DIRECTION_ALIASES: Record<string, string> = {
  northeast: 'northEast',
  'north-east': 'northEast',
  ne: 'northEast',
  northwest: 'northWest',
  'north-west': 'northWest',
  nw: 'northWest',
  southeast: 'southEast',
  'south-east': 'southEast',
  se: 'southEast',
  southwest: 'southWest',
  'south-west': 'southWest',
  sw: 'southWest',
  north: 'north',
  south: 'south',
  east: 'east',
  west: 'west',
  center: 'center',
  middle: 'center',
};

const ELEMENT_ALIASES: Record<string, string> = {
  fire: '🔥',
  火: '🔥',
  water: '🌊',
  水: '🌊',
  wood: '🪵',
  木: '🪵',
  tree: '🪵',
  earth: '🌍',
  土: '🌍',
  soil: '🌍',
  metal: '🌬️',
  金: '🌬️',
  air: '🌬️',
  wind: '🌬️',
};

export async function backfillLegacyFengshui(ctx: MigrationCtx): Promise<MigrationSummary> {
  const summary: MigrationSummary = {
    processed: 0,
    migratedAreas: 0,
    migratedRecommendations: 0,
    skipped: 0,
  };

  const legacyDocs: LegacyRecoDoc[] = await ctx.db.query('fengshuiRecos').take(100_000);
  for (const doc of legacyDocs) {
    summary.processed += 1;
    try {
      const counts = await migrateSingleDoc(ctx, doc);
      summary.migratedAreas += counts.migratedAreas;
      summary.migratedRecommendations += counts.migratedRecommendations;
    } catch (error) {
      summary.skipped += 1;
      emit(ctx, 'warn', 'migration:fengshui.skip', {
        id: doc._id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return summary;
}

async function migrateSingleDoc(ctx: MigrationCtx, doc: LegacyRecoDoc) {
  const migrated = { migratedAreas: 0, migratedRecommendations: 0 };
  const areasKey = typeof doc.areasKey === 'string' && doc.areasKey.length > 0 ? doc.areasKey : '__legacy__';
  const timestamp = normalizeTimestamp(doc);
  const userId = doc.userId;
  if (!userId) throw new Error('legacy doc missing userId');

  const areaRecords = extractAreas(doc);
  const recRecords = extractRecos(doc);

  const areaIdByName = new Map<string, string>();

  for (const meta of areaRecords) {
    const areaName = normalizeAreaId(meta);
    if (!areaName) continue;
    const direction = normalizeDirection(meta?.direction);
    const label = normalizeLabel(meta?.label);

    const existing = await ctx.db
      .query('fengshuiAreas')
      .withIndex('by_user_area', (q: any) => q.eq('userId', userId).eq('area', areaName))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        direction,
        label,
        areasKey,
        updatedAt: timestamp,
      });
      areaIdByName.set(areaName, existing._id);
    } else {
      const areaId = await ctx.db.insert('fengshuiAreas', {
        userId,
        area: areaName,
        direction,
        label,
        areasKey,
        updatedAt: timestamp,
      });
      areaIdByName.set(areaName, areaId);
      migrated.migratedAreas += 1;
    }
  }

  const recosByArea = new Map<string, NormalizedReco[]>();

  for (const raw of recRecords) {
    const areaName = normalizeAreaId(raw);
    if (!areaName) continue;
    const action = normalizeSentence(raw?.action ?? raw?.recommendation ?? raw?.title ?? raw?.text);
    const explainer = normalizeSentence(raw?.explainer ?? raw?.rationale ?? raw?.reason ?? raw?.detail);
    if (!action || !explainer) continue;

    const element = normalizeElement(raw?.element ?? raw?.elementEmoji ?? raw?.elementType ?? raw?.elementTag);
    let priority: number | undefined;
    if (typeof raw?.priority === 'number' && Number.isFinite(raw.priority)) {
      priority = raw.priority;
    } else if (typeof raw?.priority === 'string' && raw.priority.trim().length > 0 && !Number.isNaN(Number(raw.priority))) {
      priority = Number(raw.priority);
    }

    const normalized: NormalizedReco = {
      action,
      explainer,
      element,
      priority,
    };

    const list = recosByArea.get(areaName) ?? [];
    list.push(normalized);
    recosByArea.set(areaName, list);
  }

  for (const [areaName, recos] of recosByArea) {
    let fallbackCounter = 1;
    let areaId = areaIdByName.get(areaName);
    if (!areaId) {
      const direction = 'unknown';
      const existing = await ctx.db
        .query('fengshuiAreas')
        .withIndex('by_user_area', (q: any) => q.eq('userId', userId).eq('area', areaName))
        .unique();
      if (existing) {
        areaId = existing._id as string;
      } else {
        const insertedId = await ctx.db.insert('fengshuiAreas', {
          userId,
          area: areaName,
          direction,
          areasKey,
          updatedAt: timestamp,
        });
        areaId = insertedId;
        migrated.migratedAreas += 1;
      }
      if (!areaId) continue;
      areaIdByName.set(areaName, areaId as string);
    }

    const resolvedAreaId = areaId as string;

    const normalized = recos
      .map((r) => ({ ...r }))
      .sort((a, b) => {
        if (a.priority === undefined && b.priority === undefined) return 0;
        if (a.priority === undefined) return 1;
        if (b.priority === undefined) return -1;
        return a.priority - b.priority;
      })
      .map((r) => ({ ...r, priority: r.priority ?? fallbackCounter++ }));

    for (const reco of normalized) {
      await ctx.db.insert('fengshuiRecommendations', {
        userId,
        areaId: resolvedAreaId,
        action: reco.action,
        explainer: reco.explainer,
        element: reco.element,
        priority: reco.priority!,
        createdAt: timestamp,
        areasKey,
      });
      migrated.migratedRecommendations += 1;
    }
  }

  emit(ctx, 'info', 'migration:fengshui.migrated', {
    id: doc._id,
    areas: recosByArea.size,
    recommendations: migrated.migratedRecommendations,
  });

  return migrated;
}

function extractAreas(doc: LegacyRecoDoc) {
  const candidates = [doc.areas, doc.areaMetadata, doc.rooms];
  for (const candidate of candidates) {
    if (Array.isArray(candidate) && candidate.length) {
      return candidate;
    }
  }
  return [] as any[];
}

function extractRecos(doc: LegacyRecoDoc) {
  const candidates = [doc.recommendations, doc.recos, doc.items];
  for (const candidate of candidates) {
    if (Array.isArray(candidate) && candidate.length) {
      return candidate;
    }
  }
  return [] as any[];
}

function normalizeAreaId(input: any): string | null {
  const candidate = typeof input === 'string' ? input : input?.area ?? input?.id ?? input?.location ?? input?.room ?? input?.target;
  if (typeof candidate !== 'string') return null;
  const trimmed = candidate.trim();
  if (AREA_IDS.has(trimmed)) return trimmed;
  const key = trimmed.toLowerCase().replace(/[^a-z]/g, '');
  if (AREA_IDS.has(key)) return key;
  const alias = AREA_ALIASES[key];
  if (alias && AREA_IDS.has(alias)) return alias;
  return null;
}

function normalizeDirection(input: any): string {
  if (typeof input !== 'string') return 'unknown';
  const trimmed = input.trim();
  if (!trimmed) return 'unknown';
  if (DIRECTION_IDS.has(trimmed)) return trimmed;
  const key = trimmed.toLowerCase().replace(/[^a-z]/g, '');
  const alias = DIRECTION_ALIASES[key];
  if (alias && DIRECTION_IDS.has(alias)) return alias;
  return DIRECTION_IDS.has(key) ? (key as string) : 'unknown';
}

function normalizeLabel(input: any): string | undefined {
  if (typeof input !== 'string') return undefined;
  const value = input.trim();
  return value.length > 0 ? value : undefined;
}

function normalizeElement(input: any): string | undefined {
  if (typeof input !== 'string') return undefined;
  const trimmed = input.trim();
  if (!trimmed) return undefined;
  if (ELEMENT_IDS.has(trimmed)) return trimmed;
  const key = trimmed.toLowerCase();
  const alias = ELEMENT_ALIASES[key];
  if (alias && ELEMENT_IDS.has(alias)) return alias;
  return undefined;
}

function normalizeSentence(input: any): string {
  if (typeof input !== 'string') return '';
  const value = input.trim();
  return value.length > 0 ? value : '';
}

function normalizeTimestamp(doc: LegacyRecoDoc): number {
  const raw = doc.generatedAt ?? doc.updatedAt ?? doc._creationTime;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  return Date.now();
}

function extractUnion(validator: any): string[] {
  const json = validator.json;
  if (json?.type !== 'union') return [];
  return Array.isArray(json.value) ? json.value.map((entry: any) => entry.value) : [];
}

function emit(ctx: MigrationCtx, level: 'info' | 'warn', message: string, meta?: Record<string, any>) {
  const logger = ctx.log;
  if (!logger) return;
  if (typeof logger === 'function') {
    logger(message, { level, ...(meta ?? {}) });
    return;
  }
  const fn = logger[level];
  fn?.(message, meta);
}
