import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadModels } from '../src/listen/browser-models.ts'
import type { WorkerRequest } from '../src/listen/speech.worker.ts'

/** Stands in for the browser's Worker. Moves transferred memory for real, like the browser does. */
class FakeWorker {
  static made: FakeWorker[] = []
  static answer: (request: WorkerRequest) => unknown = () => 0
  onmessage: ((e: { data: unknown }) => void) | null = null
  onerror: ((e: { message: string }) => void) | null = null
  stopped = false
  constructor() { FakeWorker.made.push(this) }
  postMessage(message: WorkerRequest, transfer: Transferable[] = []) {
    const data = structuredClone(message, { transfer })
    queueMicrotask(() => {
      try {
        this.onmessage?.({ data: { id: data.id, ok: true, value: FakeWorker.answer(data) } })
      } catch (error) {
        this.onmessage?.({ data: { id: data.id, ok: false, error: (error as Error).message } })
      }
    })
  }
  terminate() { this.stopped = true }
}

const paces = (wasm: number | Error, webgpu: number | Error) => (r: WorkerRequest) => {
  if (r.type !== 'load-recogniser') return 0.5
  const pace = r.device === 'wasm' ? wasm : webgpu
  if (pace instanceof Error) throw pace
  return pace
}

beforeEach(() => { FakeWorker.made = []; vi.stubGlobal('Worker', FakeWorker) })
afterEach(() => vi.unstubAllGlobals())

describe('loading models in the browser', () => {
  it('leaves the frame usable after the detector has seen it', async () => {
    FakeWorker.answer = paces(100, 100)
    const models = await loadModels()
    const frame = new Float32Array(512).fill(0.25)
    await models.detect(frame)
    expect(frame.length).toBe(512)
    expect(frame[511]).toBe(0.25)
  })
  it('stays on the processor when that is fast enough', async () => {
    FakeWorker.answer = paces(300, 50)
    expect((await loadModels()).device).toBe('wasm')
    expect(FakeWorker.made).toHaveLength(2)
  })
  it('moves to the graphics card when the processor is slow and the card is faster', async () => {
    FakeWorker.answer = paces(900, 200)
    expect((await loadModels()).device).toBe('webgpu')
    expect(FakeWorker.made.map((w) => w.stopped)).toEqual([false, true, false])
  })
  it('keeps the slow processor when there is no graphics card', async () => {
    FakeWorker.answer = paces(900, new Error('WebGPU is not available'))
    expect((await loadModels()).device).toBe('wasm')
  })
  it('says so when nothing can be loaded, and stops its workers', async () => {
    FakeWorker.answer = paces(new Error('no network'), new Error('WebGPU is not available'))
    await expect(loadModels()).rejects.toThrow('The speech models could not be loaded. no network')
    expect(FakeWorker.made.every((w) => w.stopped)).toBe(true)
  })
  it('fails what was still waiting when it is disposed', async () => {
    FakeWorker.answer = paces(100, 100)
    const models = await loadModels()
    const pending = models.recognise(new Float32Array(10))
    models.dispose()
    await expect(pending).rejects.toThrow('stopped')
  })
})
