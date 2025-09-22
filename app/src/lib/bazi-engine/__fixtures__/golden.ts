import type { SnapshotInput } from '../snapshot'

// Golden fixtures for regression testing.
// NOTE: These expected values are derived from the current deterministic
// Zi Ping implementation using approximate solar term boundaries.
// Cross-validate with an external almanac and update if necessary.

export const GOLDENS: { label: string; input: SnapshotInput; expected: any }[] = [
  {
    label: 'Case A: With time (UTC)',
    input: {
      name: '李明',
      birthISODate: '1990-02-04',
      birthISOTime: '15:30:00Z',
      timezone: 'UTC',
    },
    expected: {
      dayMaster: 'Geng',
      pillars: {
        year: { stem: 'Geng', branch: 'Wu' },
        month: { stem: 'Wu', branch: 'Yin' },
        day: { stem: 'Geng', branch: 'Zi' },
        hour: { stem: 'Jia', branch: 'Shen' },
      },
      accuracy: 'full',
      elementScores: { wood: 28, fire: 12, earth: 12, metal: 40, water: 8 },
    },
  },
  {
    label: 'Case B: Missing time (partial)',
    input: {
      name: '王安',
      birthISODate: '1988-07-12',
      timezone: 'UTC',
    },
    expected: {
      dayMaster: 'Wu',
      pillars: {
        year: { stem: 'Wu', branch: 'Chen' },
        month: { stem: 'Ji', branch: 'Wei' },
        day: { stem: 'Wu', branch: 'Chen' },
      },
      accuracy: 'partial',
      elementScores: { wood: 0, fire: 0, earth: 100, metal: 0, water: 0 },
    },
  },
  {
    label: 'Case C: Lìchūn boundary day UTC',
    input: {
      name: '李明',
      birthISODate: '2020-02-04',
      birthISOTime: '00:30:00Z',
      timezone: 'UTC',
    },
    expected: {
      dayMaster: 'Ding',
      pillars: {
        year: { stem: 'Geng', branch: 'Zi' },
        month: { stem: 'Wu', branch: 'Yin' },
        day: { stem: 'Ding', branch: 'Chou' },
        hour: { stem: 'Geng', branch: 'Zi' },
      },
      accuracy: 'full',
      elementScores: { wood: 17, fire: 13, earth: 29, metal: 25, water: 16 },
    },
  },
  {
    label: 'Case D: Zi hour 23:30Z',
    input: {
      name: '王安',
      birthISODate: '2012-06-06',
      birthISOTime: '23:30:00Z',
      timezone: 'UTC',
    },
    expected: {
      dayMaster: 'Wu',
      pillars: {
        year: { stem: 'Ren', branch: 'Chen' },
        month: { stem: 'Bing', branch: 'Wu' },
        day: { stem: 'Wu', branch: 'Xu' },
        hour: { stem: 'Ren', branch: 'Zi' },
      },
      accuracy: 'full',
      elementScores: { wood: 0, fire: 24, earth: 44, metal: 0, water: 32 },
    },
  },
  {
    label: 'Case E: Next day 00:30Z',
    input: {
      name: '王安',
      birthISODate: '2012-06-07',
      birthISOTime: '00:30:00Z',
      timezone: 'UTC',
    },
    expected: {
      dayMaster: 'Ji',
      pillars: {
        year: { stem: 'Ren', branch: 'Chen' },
        month: { stem: 'Bing', branch: 'Wu' },
        day: { stem: 'Ji', branch: 'Hai' },
        hour: { stem: 'Jia', branch: 'Zi' },
      },
      accuracy: 'full',
      elementScores: { wood: 13, fire: 25, earth: 29, metal: 0, water: 33 },
    },
  },
  {
    label: 'Case F: Year end boundary',
    input: {
      name: '李明',
      birthISODate: '2020-12-31',
      birthISOTime: '23:30:00Z',
      timezone: 'UTC',
    },
    expected: {
      dayMaster: 'Wu',
      pillars: {
        year: { stem: 'Geng', branch: 'Zi' },
        month: { stem: 'Wu', branch: 'Zi' },
        day: { stem: 'Wu', branch: 'Shen' },
        hour: { stem: 'Ren', branch: 'Zi' },
      },
      accuracy: 'full',
      elementScores: { wood: 0, fire: 0, earth: 27, metal: 32, water: 41 },
    },
  },
]
