/** Keeps only the newest asynchronous result, even when an aborted request settles later. */
export class LatestRequest<T> {
  private version = 0
  private controller: AbortController | null = null
  private disposed = false

  cancel() {
    this.version += 1
    this.controller?.abort()
    this.controller = null
  }

  dispose() {
    this.disposed = true
    this.cancel()
  }

  async run(
    request: (signal: AbortSignal) => Promise<T>,
    handlers: { start: () => void; success: (value: T) => void; failure: (error: unknown) => void; finish: () => void },
  ) {
    this.cancel()
    if (this.disposed) return
    const version = this.version
    const controller = new AbortController()
    this.controller = controller
    handlers.start()
    try {
      const value = await request(controller.signal)
      if (this.current(version)) handlers.success(value)
    } catch (error) {
      if (this.current(version) && !controller.signal.aborted) handlers.failure(error)
    } finally {
      if (this.current(version)) {
        this.controller = null
        handlers.finish()
      }
    }
  }

  private current(version: number) {
    return !this.disposed && version === this.version
  }
}
