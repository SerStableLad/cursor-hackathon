export function hashString(input: string): string {
  let h = 0
  const normalized = input ?? ''
  for (let i = 0; i < normalized.length; i += 1) {
    h = (h * 31 + normalized.charCodeAt(i)) | 0
  }
  return `h:${(h >>> 0).toString(16)}`
}

export function hashObject(value: unknown): string {
  try {
    return hashString(JSON.stringify(value))
  } catch {
    return hashString(String(value))
  }
}
