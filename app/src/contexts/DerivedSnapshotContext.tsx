import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { DerivedSnapshot } from '../lib/zod-schemas/derived'

type Ctx = {
  snapshot: DerivedSnapshot | null
  setSnapshot: (s: DerivedSnapshot | null) => void
}

const DerivedSnapshotContext = createContext<Ctx | undefined>(undefined)

const LS_KEY = 'derivedSnapshot:v1'

export function DerivedSnapshotProvider({ children }: { children: React.ReactNode }) {
  const [snapshot, setSnapshotState] = useState<DerivedSnapshot | null>(null)

  // Load from localStorage once
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        setSnapshotState(parsed as DerivedSnapshot)
      }
    } catch {
      // ignore
    }
  }, [])

  const setSnapshot = (s: DerivedSnapshot | null) => {
    setSnapshotState(s)
    try {
      if (s) localStorage.setItem(LS_KEY, JSON.stringify(s))
      else localStorage.removeItem(LS_KEY)
    } catch {
      // ignore storage failures (e.g., private mode)
    }
  }

  const value = useMemo(() => ({ snapshot, setSnapshot }), [snapshot])
  return (
    <DerivedSnapshotContext.Provider value={value}>
      {children}
    </DerivedSnapshotContext.Provider>
  )
}

export function useDerivedSnapshot() {
  const ctx = useContext(DerivedSnapshotContext)
  if (!ctx) throw new Error('useDerivedSnapshot must be used within DerivedSnapshotProvider')
  return ctx
}

