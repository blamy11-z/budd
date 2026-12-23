import type { BrowserModels } from './browser-models.ts'
import { capture } from './capture.ts'
import { FRAME, SAMPLE_RATE } from './constants.ts'
import { openSession, type Listening, type ListenOptions } from './session.ts'

export interface FileOptions extends ListenOptions {
  /** `live` plays the file and shows the hold as it would happen in class. `fast` only wants the result. */
  speed?: 'live' | 'fast'
  /** Whether `live` is heard through the speakers. */
  audible?: boolean
  /** Set it when the audio was generated. The saved lesson carries the label. */
  synthetic?: boolean
}

/** Listens to an audio file on this device. The file is not copied or uploaded. */
export async function listenFile(models: BrowserModels, file: Blob, options: FileOptions = {}): Promise<Listening> {
  const context = new AudioContext({ sampleRate: SAMPLE_RATE })
  try {
    let sound: AudioBuffer
    try {
      sound = await context.decodeAudioData(await file.arrayBuffer())
    } catch (cause) {
      throw new Error('This file could not be read as audio.', { cause })
    }
    const title = options.title ?? (file instanceof File ? file.name.replace(/\.[^.]+$/, '') : 'Recording')
    const session = await openSession(models, options, { title, synthetic: options.synthetic ?? false })
    let stopping: ReturnType<typeof session.close> | null = null
    const end = (release: () => void) => (stopping ??= (release(), session.close()))

    if (options.speed === 'fast') {
      let stopped = false
      const release = () => { stopped = true; void context.close() }
      void (async () => {
        try {
          const mono = toMono(sound)
          // A second at a time, so the page stays responsive and stop() works.
          for (let i = 0; i < mono.length && !stopped; i += FRAME * 31) {
            session.pipeline.push(mono.slice(i, i + FRAME * 31))
            await session.pipeline.settled()
          }
          await end(release)
        } catch (error) {
          session.fail(error)
        }
      })()
      return { engine: session.engine, finished: session.finished, stop: () => end(release) }
    }

    const player = context.createBufferSource()
    player.buffer = sound
    if (options.audible ?? true) player.connect(context.destination)
    const detach = await capture(context, player, (samples) => {
      session.pipeline.push(samples)
      session.pipeline.settled().catch((error) => { release(); session.fail(error) })
    })
    const release = () => {
      player.onended = null
      detach()
      if (context.state !== 'closed') void context.close()
    }
    // The last blocks are still on their way from the audio thread when playback ends.
    player.onended = () => setTimeout(() => void end(release), 200)
    await context.resume()
    player.start()
    return { engine: session.engine, finished: session.finished, stop: () => end(release) }
  } catch (error) {
    if (context.state !== 'closed') void context.close()
    throw error
  }
}

function toMono(sound: AudioBuffer): Float32Array {
  const out = new Float32Array(sound.length)
  for (let c = 0; c < sound.numberOfChannels; c++) {
    const channel = sound.getChannelData(c)
    for (let i = 0; i < out.length; i++) out[i]! += channel[i]! / sound.numberOfChannels
  }
  return out
}
