import type { BrowserModels } from './browser-models.ts'
import { capture } from './capture.ts'
import { SAMPLE_RATE } from './constants.ts'
import { openSession, type Listening, type ListenOptions } from './session.ts'

/** Listens until stop(). Call it from a click, browsers ask for the microphone then. */
export async function listenMicrophone(models: BrowserModels, options: ListenOptions = {}): Promise<Listening> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot use the microphone here. Open the page over https.')
  const stream = await navigator.mediaDevices.getUserMedia({
    // Echo and noise removal are made for one person close by and swallow quiet students across the room.
    audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true },
  })
  let context: AudioContext | null = null
  try {
    const opened = openMicrophone(stream)
    context = opened.context
    await context.resume()
    const session = await openSession(models, options, { title: options.title ?? 'Lesson', synthetic: false })
    const detach = await capture(context, opened.source, (samples) => {
      session.pipeline.push(samples)
      session.pipeline.settled().catch((error) => { release(); session.fail(error) })
    })

    let stopping: ReturnType<typeof session.close> | null = null
    const release = () => {
      detach()
      for (const track of stream.getTracks()) track.stop()
      if (context!.state !== 'closed') void context!.close()
    }
    const stop = () => (stopping ??= (release(), session.close()))
    // Unplugged, or the permission was taken back.
    stream.getAudioTracks()[0]?.addEventListener('ended', () => void stop())
    return { engine: session.engine, finished: session.finished, stop }
  } catch (error) {
    for (const track of stream.getTracks()) track.stop()
    if (context && context.state !== 'closed') void context.close()
    throw error
  }
}

function openMicrophone(stream: MediaStream): { context: AudioContext; source: AudioNode } {
  const wanted = new AudioContext({ sampleRate: SAMPLE_RATE })
  try {
    return { context: wanted, source: wanted.createMediaStreamSource(stream) }
  } catch {
    // Firefox does not mix rates. Record at its own rate and bring the sound down ourselves.
    void wanted.close()
    const context = new AudioContext()
    return { context, source: context.createMediaStreamSource(stream) }
  }
}
