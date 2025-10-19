import React, { createContext, useContext, useMemo, useState } from 'react'
import type { DerivedSnapshot } from '@/lib/zod-schemas/derived'
import type { ZiWeiSnapshot } from '@/lib/zod-schemas/ziwei'
import { readJSON, remove, writeJSON } from '@/lib/storage/safeStorage'
import { hashObject } from '@/lib/hash'

type Ctx = {
  snapshot: UnifiedSnapshot | null
  setSnapshot: (s: UnifiedSnapshot | null) => void
}

const DerivedSnapshotContext = createContext<Ctx | undefined>(undefined)

const LS_KEY = 'snapshot.v3'
const LEGACY_KEY = 'derivedSnapshot:v1'

export type UnifiedSnapshot = {
  version: 'v3'
  snapshotHash: string
  bazi: DerivedSnapshot
  ziwei: ZiWeiSnapshot | null
  provenance: {
    promptHash?: string
    llmVersion?: string
    generatedAt?: number
  } | null
}

function loadInitialSnapshot(): UnifiedSnapshot | null {
  const stored = readJSON<UnifiedSnapshot | null>(LS_KEY, null)
  if (stored) return stored
  const legacy = readJSON<DerivedSnapshot | null>(LEGACY_KEY, null)
  if (legacy) {
    const migrated: UnifiedSnapshot = {
      version: 'v3',
      snapshotHash: `legacy:${hashObject({
        dayMaster: legacy.dayMaster,
        accuracy: legacy.accuracy,
      })}`,
      bazi: legacy,
      ziwei: null,
      provenance: null,
    }
    writeJSON(LS_KEY, migrated)
    remove(LEGACY_KEY)
    return migrated
  }
  return null
}

export function DerivedSnapshotProvider({ children }: { children: React.ReactNode }) {
  const [snapshot, setSnapshotState] = useState<UnifiedSnapshot | null>(() => loadInitialSnapshot())

  const setSnapshot = (s: UnifiedSnapshot | null) => {
    setSnapshotState(s)
    if (s) {
      writeJSON(LS_KEY, s)
    } else {
      remove(LS_KEY)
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
