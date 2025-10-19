export class GeminiError extends Error {
  status?: number
  details?: unknown

  constructor(message: string, options: { status?: number; details?: unknown } = {}) {
    super(message)
    this.name = 'GeminiError'
    this.status = options.status
    this.details = options.details
  }
}

export class GeminiOverloadedError extends GeminiError {
  constructor(message = 'Gemini is currently overloaded. Please try again shortly.', options: {
    status?: number
    details?: unknown
  } = {}) {
    super(message, options)
    this.name = 'GeminiOverloadedError'
  }
}

const DEFAULT_GEMINI_MODEL = 'gemini-2.0-flash'

export function getGeminiApiKey(): string {
  const raw = process.env.GEMINI_API_KEY ?? process.env.VITE_GEMINI_API_KEY ?? ''
  const key = typeof raw === 'string' ? raw.trim() : ''
  if (!key) {
    throw new Error(
      'Missing GEMINI_API_KEY. Add it to app/.env.local or set it in your Convex deployment.',
    )
  }
  return key
}

export function getGeminiModel(): string {
  const raw = process.env.GEMINI_MODEL ?? process.env.VITE_GEMINI_MODEL ?? ''
  const model = typeof raw === 'string' ? raw.trim() : ''
  return model || DEFAULT_GEMINI_MODEL
}

export function getGeminiConfig(): { key: string; model: string } {
  return {
    key: getGeminiApiKey(),
    model: getGeminiModel(),
  }
}

export async function callGeminiJSON(prompt: string): Promise<unknown> {
  const { key, model } = getGeminiConfig()
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }]}],
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  } as RequestInit)
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    let payload: any
    try {
      payload = text ? JSON.parse(text) : undefined
    } catch {
      payload = undefined
    }
    const errorData = payload?.error
    const errorMessage = typeof errorData?.message === 'string' ? errorData.message : text.slice(0, 300)
    const errorStatus = typeof errorData?.status === 'string' ? errorData.status : undefined

    if (res.status === 503 || errorStatus === 'UNAVAILABLE') {
      throw new GeminiOverloadedError(undefined, { status: res.status, details: errorData ?? text })
    }

    throw new GeminiError(
      errorMessage
        ? `Gemini request failed (status ${res.status}): ${errorMessage}`
        : `Gemini request failed with status ${res.status}.`,
      { status: res.status, details: errorData ?? text },
    )
  }
  const data: any = await res.json()
  const part = data?.candidates?.[0]?.content?.parts?.find((p: any) => typeof p?.text === 'string')
  const text = part?.text
  if (typeof text === 'string') {
    try {
      return JSON.parse(text)
    } catch {
      return text
    }
  }
  return data
}

// Utilities to improve readability of LLM logs in the Convex terminal
export function prettyJSON(x: unknown, max: number = 8000): string {
  let s: string
  try {
    if (typeof x === 'string') {
      // Try to pretty-print if it's valid JSON
      try { s = JSON.stringify(JSON.parse(x), null, 2) } catch { s = x }
    } else {
      s = JSON.stringify(x, null, 2)
    }
  } catch {
    s = String(x)
  }
  if (s.length > max) return s.slice(0, max) + '…'
  return s
}

export function logLLMPrompt(scope: string, meta: Record<string, unknown>, prompt: string) {
  const metaLine = Object.keys(meta).length ? `Meta: ${JSON.stringify(meta)}` : ''
  console.log(`\n=== LLM ${scope} Prompt ===\n${metaLine}\n${prompt}\n=== End ${scope} Prompt ===`)
}

export function logLLMOutput(scope: string, out: unknown) {
  console.log(`=== LLM ${scope} Output ===\n${prettyJSON(out)}\n=== End ${scope} Output ===`)
}

export function logLLMError(scope: string, e: unknown) {
  console.warn(`=== LLM ${scope} Error ===\n${String(e)}\n=== End ${scope} Error ===`)
}
