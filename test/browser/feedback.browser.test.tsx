// @vitest-environment node
// The browser test of FeedbackProvider, in the Chrome of the computer: the real user activation, the real audio clock, and
// the real vibrate function. The page keeps each source that starts, and it measures the output of each gain node.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { soundSpecs } from '@monorithm/react/lib/feedback/sounds'
import { renderSound } from '@monorithm/react/lib/feedback/synth'
import type { SoundId } from '@monorithm/react/lib/feedback/types'
import { type Client, openClient } from './bundle'

interface Probe {
  contexts: AudioContext[]
  sources: { at: number; now: number; loop: boolean; length: number; rate: number; ended: boolean; hash: () => number }[]
  vibrate: unknown[]
  peak: () => number
}
declare global {
  interface Window {
    probe: Probe
  }
}

const CODE = `
import { useState } from 'react'
import { FeedbackProvider } from '@monorithm/react/contexts/feedback-context'
import { useMoment } from '@monorithm/react/hooks/use-moment'

const probe = { contexts: [], sources: [], vibrate: [], peak: () => 0 }
window.probe = probe
navigator.vibrate = (pattern) => { probe.vibrate.push(pattern); return true }
const Real = window.AudioContext
window.AudioContext = class extends Real {
  constructor(options) {
    super(options)
    probe.contexts.push(this)
    const analyser = this.createAnalyser()
    const data = new Float32Array(analyser.fftSize)
    probe.peak = () => { analyser.getFloatTimeDomainData(data); return data.reduce((m, v) => Math.max(m, Math.abs(v)), 0) }
    const createGain = this.createGain.bind(this)
    this.createGain = () => { const gain = createGain(); gain.connect(analyser); return gain }
  }
}
const start = AudioBufferSourceNode.prototype.start
AudioBufferSourceNode.prototype.start = function (at) {
  const { buffer } = this
  const entry = { at, now: this.context.currentTime, loop: this.loop, length: buffer.length, rate: buffer.sampleRate, ended: false,
    hash: () => { let h = 2166136261; for (const c of [0, 1]) for (const b of new Uint8Array(buffer.getChannelData(c).slice().buffer)) h = Math.imul(h ^ b, 16777619); return h >>> 0 } }
  this.addEventListener('ended', () => { entry.ended = true })
  probe.sources.push(entry)
  return start.call(this, at)
}

function Buttons() {
  const emit = useMoment('test')
  return ['success', 'error', 'select', 'ring', 'ring-off'].map((id) => (
    <button key={id} id={id} onClick={() => emit(id.replace('-off', ''), id.endsWith('-off') ? 'off' : undefined)}>{id}</button>
  ))
}
function App() {
  const [sound, setSound] = useState('off')
  return (
    <FeedbackProvider sound={sound}>
      {['off', 'alerts', 'all'].map((level) => <button key={level} id={level} onClick={() => setSound(level)}>{level}</button>)}
      <Buttons />
    </FeedbackProvider>
  )
}
const cells = { app: <App /> }
`

let client: Client
beforeAll(async () => {
  client = await openClient({ app: '' }, CODE)
}, 60_000)
afterAll(() => client?.browser.close())

/** Presses a button until its sound starts: the buffers are made in the background. */
const pressUntilSound = async (page: Page, id: string): Promise<void> => {
  const count = await page.evaluate(() => window.probe.sources.length)
  await expect
    .poll(
      async () => {
        await page.click(`#${id}`)
        return page.evaluate(() => window.probe.sources.length)
      },
      { timeout: 20_000, interval: 200 },
    )
    .toBeGreaterThan(count)
}

const hash = (id: SoundId, rate: number): { hash: number; length: number } => {
  const steps = renderSound(soundSpecs.sounds[id], soundSpecs.voice, rate)
  let step = steps.next()
  while (!step.done) step = steps.next()
  let h = 2166136261
  for (const channel of step.value) for (const b of new Uint8Array(channel.buffer)) h = Math.imul(h ^ b, 16777619)
  return { hash: h >>> 0, length: step.value[0].length }
}

describe('FeedbackProvider in Chrome', () => {
  it('by default, success has the exact vibration and there is no audio context', async () => {
    const page = await client.open()
    await page.click('#success')
    const { vibrate, contexts } = await page.evaluate(() => ({ vibrate: window.probe.vibrate, contexts: window.probe.contexts.length }))
    expect(vibrate).toEqual([[20, 100, 30]])
    expect(contexts).toBe(0)
    await page.close()
  })

  it('the click that sets the sound on starts the audio, and the buffer in Chrome is equal to the buffer in Node', async () => {
    const page = await client.open()
    await page.click('#alerts')
    await expect.poll(() => page.evaluate(() => window.probe.contexts.map((c) => c.state))).toEqual(['running'])
    await pressUntilSound(page, 'success')
    await expect.poll(() => page.evaluate(() => window.probe.peak()), { timeout: 2000, interval: 20 }).toBeGreaterThan(0.01)
    const source = await page.evaluate(() => {
      const { at, now, length, rate, hash } = window.probe.sources[0]!
      return { late: at - now, length, rate, hash: hash() }
    })
    const expected = hash('success', source.rate)
    // The sound starts at the time of the press, never later. The audio clock can move a small time before the start.
    expect(source.late).toBeLessThanOrEqual(0)
    expect(source.late).toBeGreaterThan(-0.05)
    expect(source).toEqual({ late: source.late, rate: source.rate, ...expected })
    await page.close()
  }, 40_000)

  it('the moments before the audio is ready do not play later', async () => {
    const page = await client.open()
    await page.click('#alerts')
    await page.click('#success')
    const early = await page.evaluate(() => window.probe.sources.length)
    await page.waitForTimeout(3000)
    expect(await page.evaluate(() => window.probe.sources.length)).toBe(early)
    await page.close()
  }, 40_000)

  it('the ring starts 100 ms after the moment, loops, and stops', async () => {
    const page = await client.open()
    await page.click('#alerts')
    await pressUntilSound(page, 'ring')
    const ring = await page.evaluate(() => {
      const { at, now, loop, length, rate } = window.probe.sources.at(-1)!
      return { lead: at - now, loop, seconds: length / rate }
    })
    expect(ring).toEqual({ lead: ring.lead, loop: true, seconds: 6 })
    // 100 ms, less the small time that the audio clock can move before the start.
    expect(ring.lead).toBeLessThan(0.1 + 1e-6)
    expect(ring.lead).toBeGreaterThan(0.05)
    await page.click('#ring-off')
    await expect.poll(() => page.evaluate(() => window.probe.sources.at(-1)?.ended), { timeout: 2000, interval: 50 }).toBe(true)
    expect(await page.evaluate(() => window.probe.vibrate.at(-1))).toBe(0)
    await page.close()
  }, 40_000)

  it('off closes the audio context', async () => {
    const page = await client.open()
    await page.click('#all')
    await pressUntilSound(page, 'select')
    await page.click('#off')
    await expect.poll(() => page.evaluate(() => window.probe.contexts.map((c) => c.state))).toEqual(['closed'])
    await page.close()
  }, 40_000)
})
