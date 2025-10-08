import { describe, expect, it } from 'vitest';
import schema, { CompassDirection, ElementEmoji, FengShuiAreaId } from '../../convex/schema';

type LiteralJson = { type: 'literal'; value: string };
type UnionJson = { type: 'union'; value: LiteralJson[] };
type ObjectFieldJson = { fieldType: any; optional: boolean };

describe('convex fengshui schema', () => {
  function unionLiterals(validator: any): string[] {
    const json = (validator?.json ?? validator) as UnionJson;
    expect(json.type).toBe('union');
    return json.value.map((entry) => {
      expect(entry.type).toBe('literal');
      return entry.value;
    });
  }

  it('defines canonical area ids and compass directions', () => {
    expect(unionLiterals(FengShuiAreaId)).toEqual([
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
    ]);

    expect(unionLiterals(CompassDirection)).toEqual([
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
    ]);
  });

  it('enforces foreign keys and priority indexes across feng shui tables', () => {
    const tables = (schema as any).tables;
    const areasTable = tables.fengshuiAreas;
    const recosTable = tables.fengshuiRecommendations;

    const areasFields = (areasTable.validator.json as { value: Record<string, ObjectFieldJson> }).value;
    expect(areasFields.userId.fieldType.tableName).toBe('users');
    expect(unionLiterals(areasFields.area.fieldType)).toEqual(unionLiterals(FengShuiAreaId));
    expect(unionLiterals(areasFields.direction.fieldType)).toEqual(unionLiterals(CompassDirection));
    expect(areasFields.label.optional).toBe(true);
    expect(areasFields.areasKey.optional).toBe(true);
    expect(areasFields.updatedAt.optional).toBe(true);

    const areasIndexes = (areasTable as any)[' indexes']();
    expect(areasIndexes.map((idx: any) => idx.indexDescriptor)).toEqual([
      'by_user_area',
      'by_user',
    ]);
    expect(areasIndexes[0].fields).toEqual(['userId', 'area']);
    expect(areasIndexes[1].fields).toEqual(['userId']);

    const recosFields = (recosTable.validator.json as { value: Record<string, ObjectFieldJson> }).value;
    expect(Object.keys(recosFields)).toContain('element');
    expect(recosFields.userId.fieldType.tableName).toBe('users');
    expect(recosFields.areaId.fieldType.tableName).toBe('fengshuiAreas');
    expect(recosFields.action.fieldType.type).toBe('string');
    expect(recosFields.explainer.fieldType.type).toBe('string');
    expect(unionLiterals(recosFields.element.fieldType)).toEqual(unionLiterals(ElementEmoji));
    expect(recosFields.element.optional).toBe(true);
    expect(recosFields.priority.fieldType.type).toBe('number');

    const recosIndexes = (recosTable as any)[' indexes']();
    expect(recosIndexes.map((idx: any) => idx.indexDescriptor)).toEqual([
      'by_area_priority',
      'by_area',
      'by_user',
    ]);
    expect(recosIndexes[0].fields).toEqual(['areaId', 'priority']);
    expect(recosIndexes[1].fields).toEqual(['areaId']);
    expect(recosIndexes[2].fields).toEqual(['userId']);
  });
});
