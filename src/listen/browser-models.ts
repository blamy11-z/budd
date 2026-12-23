import { DEFAULT_MODEL, type Device, type SpeechModelId } from './models.ts'
import type { Models } from './pipeline.ts'
import type { WorkerReply, WorkerRequest } from './speech.worker.ts'

export interface LoadOptions {
  /**
   * `auto` starts on the processor. If that is too slow here it tries the graphics card and keeps the faster one.
   * This way round because the model is small: on the test laptop the processor was twice as fast as the built-in
   * graphics and its download is a third of the size. See results/engine.json.
   */
  device?: 'auto' | 'webgpu' | 'wasm'
  model?: SpeechModelId
  /** Bytes of the recogniser downloaded so far. `total` grows while new files are found. */
  onProgress?: (loaded: number, total: number) => void
}

export interface BrowserModels extends Models {
  readonly model: SpeechModelId
  readonly device: Device
  /** Forgets the last lesson. Called for you when listening starts. */
  reset(): Promise<void>
  /** Frees the memory. The models have to be loaded again after this. */
  dispose(): void
}

/** Milliseconds for a two second clip. Above this the hold would start to feel late. */
const FAST_ENOUGH = 500

type Ask = WorkerRequest extends infer R ? (R extends { id: number } ? Omit<R, 'id'> : never) : never

class SpeechWorker {
  private readonly worker = new Worker(new URL('./speech.worker.ts', import.meta.url), { type: 'module' })
  private readonly waiting = new Map<number, { resolve: (v: never) => void; reject: (e: Error) => void }>()
  private next = 1

  constructor(onProgress?: LoadOptions['onProgress']) {
    this.worker.onmessage = (event: MessageEvent<WorkerReply>) => {
      const reply = event.data
      if ('type' in reply) return onProgress?.(reply.loaded, reply.total)
      const asked = this.waiting.get(reply.id)
      this.waiting.delete(reply.id)
      if (reply.ok) asked?.resolve(reply.value as never)
      else asked?.reject(new Error(reply.error))
    }
    this.worker.onerror = (event) => this.fail(new Error(event.message || 'The speech worker could not start.'))
  }

  ask<T>(request: Ask, transfer: Transferable[] = []): Promise<T> {
    const id = this.next++
    return new Promise<T>((resolve, reject) => {
      this.waiting.set(id, { resolve, reject })
      this.worker.postMessage({ ...request, id }, transfer)
    })
  }

  stop(): void {
    this.worker.terminate()
    this.fail(new Error('Listening was stopped.'))
  }

  private fail(error: Error): void {
    for (const { reject } of this.waiting.values()) reject(error)
    this.waiting.clear()
  }
}

/** Downloads the models once (the browser keeps them) and gets them ready. Sound never leaves these workers. */
export async function loadModels(options: LoadOptions = {}): Promise<BrowserModels> {
  const model = options.model ?? DEFAULT_MODEL
  const wanted = options.device ?? 'auto'
  const ears = new SpeechWorker()
  const ready = ears.ask({ type: 'load-detector' })
  ready.catch(() => {})

  let words: SpeechWorker | null = null
  let device: Device = 'wasm'
  let pace = Infinity
  let problem: unknown
  for (const attempt of wanted === 'auto' ? (['wasm', 'webgpu'] as const) : [wanted]) {
    if (pace <= FAST_ENOUGH) break
    // A failed attempt can leave the graphics backend broken inside its worker, so each attempt gets a new one.
    const worker = new SpeechWorker(options.onProgress)
    try {
      const measured = await worker.ask<number>({ type: 'load-recogniser', model, device: attempt })
      if (measured < pace) {
        words?.stop()
        words = worker
        device = attempt
        pace = measured
      } else worker.stop()
    } catch (error) {
      problem ??= error
      worker.stop()
    }
  }
  try {
    if (!words) throw problem
    await ready
  } catch (error) {
    ears.stop()
    words?.stop()
    throw new Error(`The speech models could not be loaded. ${error instanceof Error ? error.message : ''}`.trim(), { cause: error })
  }

  const recogniser = words
  return {
    model,
    device,
    // Copied, not handed over: the pipeline keeps the frame for the recogniser.
    detect: (samples) => ears.ask<number>({ type: 'detect', samples }),
    recognise: (samples) => recogniser.ask<string>({ type: 'recognise', samples }, [samples.buffer as ArrayBuffer]),
    reset: () => ears.ask<void>({ type: 'reset' }),
    dispose: () => {
      ears.stop()
      recogniser.stop()
    },
  }
}
