import { describe, expect, it } from 'vitest'
import { LatestRequest } from './latestRequest'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: Error) => void
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

function searchState() {
  let results: string[] = []
  let loading = false
  let error = ''
  let finishes = 0
  return {
    handlers: {
      start: () => { loading = true; results = []; error = '' },
      success: (value: string[]) => { results = value },
      failure: () => { error = '검색 실패' },
      finish: () => { loading = false; finishes += 1 },
    },
    read: () => ({ results, loading, error, finishes }),
    clear: () => { results = []; loading = false; error = '' },
  }
}

describe('LatestRequest', () => {
  it('keeps B when A resolves after B and ignores A completion while B is loading', async () => {
    const runner = new LatestRequest<string[]>()
    const state = searchState()
    const a = deferred<string[]>()
    const b = deferred<string[]>()
    let firstSignal!: AbortSignal
    const first = runner.run(signal => { firstSignal = signal; return a.promise }, state.handlers)
    const second = runner.run(() => b.promise, state.handlers)
    expect(firstSignal.aborted).toBe(true)
    a.resolve(['A'])
    await first
    expect(state.read()).toEqual({ results: [], loading: true, error: '', finishes: 0 })
    b.resolve(['B'])
    await second
    expect(state.read()).toEqual({ results: ['B'], loading: false, error: '', finishes: 1 })
  })

  it('ignores an old failure and an input-change cancellation', async () => {
    const runner = new LatestRequest<string[]>()
    const state = searchState()
    const a = deferred<string[]>()
    const b = deferred<string[]>()
    const first = runner.run(() => a.promise, state.handlers)
    runner.cancel() // The user changed the keyword before submitting B.
    state.clear()
    const second = runner.run(() => b.promise, state.handlers)
    a.reject(new Error('old network error'))
    await first
    expect(state.read()).toEqual({ results: [], loading: true, error: '', finishes: 0 })
    b.resolve(['B'])
    await second
    expect(state.read().results).toEqual(['B'])
  })

  it('does not update state after unmount', async () => {
    const runner = new LatestRequest<string[]>()
    const state = searchState()
    const pending = deferred<string[]>()
    let signal!: AbortSignal
    const run = runner.run(current => { signal = current; return pending.promise }, state.handlers)
    runner.dispose()
    expect(signal.aborted).toBe(true)
    pending.resolve(['late'])
    await run
    expect(state.read().finishes).toBe(0)
    expect(state.read().results).toEqual([])
  })

  it('can run after a Strict Mode cleanup and fresh setup', async () => {
    const state = searchState()
    const firstSetup = new LatestRequest<string[]>()
    firstSetup.dispose()
    const secondSetup = new LatestRequest<string[]>()
    await secondSetup.run(async () => ['new result'], state.handlers)
    expect(state.read()).toEqual({ results: ['new result'], loading: false, error: '', finishes: 1 })
  })
})
