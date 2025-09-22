// Base Kangxi stroke counts (subset for tests). Extend as needed.
// Notes:
// - For simplified forms (e.g., 欧, 阳), the traditional Kangxi counts
//   are commonly used in Wuge name analysis by mapping to the traditional
//   character (歐=15, 陽=17). This table documents the counts applied.
export const KANGXI_STROKES_BASE: Readonly<Record<string, number>> = {
  '王': 4,
  '李': 7,
  '白': 5,
  '安': 6,
  '明': 8,
  '林': 8,
  // Additional common characters for fixtures/examples
  '小': 3,
  '波': 8,
  '修': 10,
  '欧': 15, // 歐 15 (traditional)
  '阳': 17, // 陽 17 (traditional)
} as const

