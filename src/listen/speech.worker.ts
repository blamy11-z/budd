/// <reference lib="webworker" />
import { Leveler } from './level.ts'
import type { Device, SpeechModelId } from './models.ts'
import { loadDetector, loadRecognizer } from './recognizer.ts'

/** One worker runs the detector, a second one the recogniser, so slow words never delay hearing. */
export type WorkerRequest =
  | { id: number; type: 'load-detector' }
  | { id: number; type: 'load-recogniser'; model: SpeechModelId; device: Device }
  | { id: number; type: 'detect'; samples: Float32Array }
  | { id: number; type: 'recognise'; samples: Float32Array }
  | { id: number; type: 'reset' }
export type WorkerReply =
  | { id: number; ok: true; value: unknown }
  | { id: number; ok: false; error: string }
  | { type: 'progress'; loaded: number; total: number }

const scope = self as unknown as DedicatedWorkerGlobalScope
let detector: Awaited<ReturnType<typeof loadDetector>> | null = null
let leveler = new Leveler()
let recogniser: Awaited<ReturnType<typeof loadRecognizer>> | null = null

async function handle(request: WorkerRequest): Promise<unknown> {
  switch (request.type) {
    case 'load-detector':
      detector = await loadDetector('wasm')
      await detector.frame(new Float32Array(512))
      return detector.reset()
    case 'load-recogniser': {
      if (request.device === 'webgpu' && !(await navigator.gpu?.requestAdapter())) throw new Error('WebGPU is not available')
      recogniser = await loadRecognizer(request.model, request.device, (loaded, total) => scope.postMessage({ type: 'progress', loaded, total } satisfies WorkerReply))
      return recogniser.paceMs
    }
    case 'detect': return detector!.frame(leveler.apply(request.samples))
    case 'recognise': return recogniser!.text(request.samples)
    case 'reset':
      leveler = new Leveler()
      return detector!.reset()
  }
}

// One request at a time and in order: the detector carries memory from frame to frame.
let line: Promise<void> = Promise.resolve()
scope.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const request = event.data
  line = line.then(async () => {
    try {
      scope.postMessage({ id: request.id, ok: true, value: await handle(request) } satisfies WorkerReply)
    } catch (error) {
      scope.postMessage({ id: request.id, ok: false, error: error instanceof Error ? error.message : String(error) } satisfies WorkerReply)
    }
  })
}
