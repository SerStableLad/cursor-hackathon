type ClassValue = string | number | null | false | undefined | ClassValue[] | ClassDictionary

type ClassDictionary = Record<string, boolean | null | undefined>

export function cx(...values: ClassValue[]): string {
  const classes: string[] = []

  for (const value of values) {
    if (!value && value !== 0) continue

    if (typeof value === 'string' || typeof value === 'number') {
      if (String(value).trim()) classes.push(String(value).trim())
      continue
    }

    if (Array.isArray(value)) {
      const nested = cx(...value)
      if (nested) classes.push(nested)
      continue
    }

    if (typeof value === 'object') {
      for (const [key, condition] of Object.entries(value)) {
        if (condition) classes.push(key)
      }
    }
  }

  return classes.join(' ')
}
