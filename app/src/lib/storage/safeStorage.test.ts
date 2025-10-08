import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  __resetStorageLogsForTests,
  readJSON,
  readString,
  remove,
  writeJSON,
  writeString,
} from './safeStorage'

describe('safeStorage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    __resetStorageLogsForTests()
    window.localStorage.clear()
  })

  it('returns fallback and logs once per key when read fails', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })

    expect(readString('alpha')).toBeNull()
    expect(readString('alpha')).toBeNull()
    expect(readJSON('alpha', { foo: 'bar' })).toEqual({ foo: 'bar' })
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]?.[0]).toContain('[storage:read] alpha failed')
  })

  it('returns failure flags and logs once when write/remove fails', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('quota')
    })

    expect(writeString('k', 'v')).toBe(false)
    expect(writeJSON('k', { hello: 'world' })).toBe(false)
    expect(remove('k')).toBe(false)
    const writeLogs = warn.mock.calls.filter(([message]) => String(message).includes('[storage:write] k'))
    const removeLogs = warn.mock.calls.filter(([message]) => String(message).includes('[storage:remove] k'))
    expect(writeLogs).toHaveLength(1)
    expect(removeLogs).toHaveLength(1)
  })
})
