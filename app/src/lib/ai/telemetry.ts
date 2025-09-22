export type Telemetry = {
  event: (name: string, data?: Record<string, unknown>) => void
}

export const noopTelemetry: Telemetry = {
  event: () => {},
}

export function redacted(text: string, max = 120): string {
  return text.length > max ? text.slice(0, max) + '…' : text
}

