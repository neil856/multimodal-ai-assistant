import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { POST } from '../app/api/assistant/route'
import { GET } from '../app/api/assistant/config/route'
import { runTool } from '../lib/assistant/tools'

const previousFetch = globalThis.fetch
const previousKey = process.env.GEMINI_API_KEY
afterEach(() => { globalThis.fetch = previousFetch; if (previousKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = previousKey })
let caller = 0
function request(body: unknown, origin = 'https://portfolio.test') {
  return new Request('https://portfolio.test/api/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json', origin, 'x-forwarded-for': `assistant-test-${++caller}` }, body: JSON.stringify(body) })
}
test('config does not reveal the Gemini key', async () => {
  process.env.GEMINI_API_KEY = 'private-test-key'
  const raw = await (await GET()).text()
  assert.equal(JSON.parse(raw).configured, true)
  assert.equal(raw.includes('private-test-key'), false)
})
test('unconfigured, cross-origin and oversized input do not contact Gemini', async () => {
  delete process.env.GEMINI_API_KEY
  globalThis.fetch = async () => { throw Error('upstream should not be called') }
  assert.equal((await POST(request({ mode: 'chat', message: 'Hello', history: [] }))).status, 503)
  assert.equal((await POST(request({ mode: 'chat', message: 'Hello', history: [] }, 'https://elsewhere.test'))).status, 403)
  assert.equal((await POST(request({ mode: 'image', prompt: 'x'.repeat(401) }))).status, 400)
})
test('tool workflow searches before preparing a sample itinerary', async () => {
  const searched = new Set<string>()
  assert.equal(runTool('prepare_booking', { flight_id: 'DEMO-101' }, searched).proposal, undefined)
  assert.equal((runTool('search_flights', { from: 'New Delhi', to: 'Bombay' }, searched).result.flights as unknown[]).length, 2)
  assert.equal(runTool('prepare_booking', { flight_id: 'DEMO-101' }, searched).proposal?.to, 'Mumbai')
})
test('Gemini calls search and prepare in order without making a booking', async () => {
  process.env.GEMINI_API_KEY = 'private-test-key'
  const bodies: any[] = []
  const replies = [
    [{ functionCall: { name: 'search_flights', args: { from: 'Delhi', to: 'Mumbai' } } }],
    [{ functionCall: { name: 'prepare_booking', args: { flight_id: 'DEMO-101' } } }],
    [{ text: 'A sample itinerary is ready for your confirmation. No ticket has been booked.' }],
  ]
  globalThis.fetch = async (_url, init) => { assert.equal((init?.headers as Record<string, string>)['x-goog-api-key'], 'private-test-key'); bodies.push(JSON.parse(String(init?.body))); return Response.json({ candidates: [{ content: { parts: replies.shift() } }] }) }
  const response = await POST(request({ mode: 'chat', message: 'Find and prepare the earliest Delhi to Mumbai sample flight', history: [] }))
  const data = await response.json()
  assert.equal(response.status, 200)
  assert.deepEqual(data.tools, ['search_flights', 'prepare_booking'])
  assert.equal(data.proposal.id, 'DEMO-101')
  assert.match(data.answer, /No ticket has been booked/)
  assert.equal(bodies.length, 3)
  assert.equal(bodies[1].contents.at(-1).parts[0].functionResponse.response.flights.length, 2)
  assert.equal(JSON.stringify(data).includes('private-test-key'), false)
})
test('transcription, image understanding and generation accept bounded media', async () => {
  process.env.GEMINI_API_KEY = 'private-test-key'
  const bodies: any[] = []
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body)); bodies.push(body)
    if (body.generationConfig?.responseModalities) return Response.json({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: 'aGVsbG8=' } }] } }] })
    return Response.json({ candidates: [{ content: { parts: [{ text: body.contents[0].parts[0].text.startsWith('Transcribe') ? 'Find flights to Mumbai' : 'A green garden.' }] } }] })
  }
  assert.equal((await (await POST(request({ mode: 'transcribe', audio: { mime: 'audio/webm', data: 'aGVsbG8=' } }))).json()).transcript, 'Find flights to Mumbai')
  assert.match((await (await POST(request({ mode: 'chat', message: 'Describe this image', history: [], image: { mime: 'image/png', data: 'aGVsbG8=' } }))).json()).answer, /garden/)
  assert.match((await (await POST(request({ mode: 'image', prompt: 'A green garden at dusk' }))).json()).image, /^data:image\/png;base64,/)
  assert.equal(bodies.length, 3)
  assert.equal(bodies[0].contents[0].parts[1].inlineData.mimeType, 'audio/webm')
})
test('provider quota errors stay understandable', async () => {
  process.env.GEMINI_API_KEY = 'private-test-key'
  globalThis.fetch = async () => new Response('raw upstream information', { status: 429 })
  const response = await POST(request({ mode: 'chat', message: 'Hello', history: [] }))
  assert.equal(response.status, 429)
  const raw = await response.text()
  assert.match(raw, /quota/)
  assert.equal(raw.includes('raw upstream'), false)
})
test('image quota falls back to a safe, labeled Gemini vector composition', async () => {
  process.env.GEMINI_API_KEY = 'private-test-key'
  let calls = 0
  const composition = { background: '#0c0e0a', caption: 'An abstract garden.', shapes: Array.from({ length: 4 }, (_, index) => ({ kind: 'circle', x: 100 + index * 170, y: 400, width: 100, height: 100, fill: '#c8e68c', opacity: .8, rotation: 0 })) }
  globalThis.fetch = async () => { calls++; return calls === 1 ? new Response('upstream quota', { status: 429 }) : Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(composition) }] } }] }) }
  const response = await POST(request({ mode: 'image', prompt: 'An abstract garden at dusk' }))
  const data = await response.json()
  assert.equal(response.status, 200)
  assert.equal(data.kind, 'vector')
  assert.match(data.image, /^data:image\/svg\+xml;charset=utf-8,/)
  assert.equal(data.caption, 'An abstract garden.')
  assert.equal(data.image.includes('upstream quota'), false)
  assert.equal(calls, 2)
})
test('exhausted Gemini quota leaves a local visual fallback', async () => {
  process.env.GEMINI_API_KEY = 'private-test-key'
  let calls = 0
  globalThis.fetch = async () => { calls++; return new Response('upstream quota', { status: 429 }) }
  const response = await POST(request({ mode: 'image', prompt: 'A mountain landscape in lime and charcoal' }))
  const data = await response.json()
  assert.equal(response.status, 200)
  assert.equal(data.kind, 'local-vector')
  assert.match(data.image, /^data:image\/svg\+xml;charset=utf-8,/)
  assert.equal(calls, 1) // The image circuit breaker skips repeated image-model attempts.
})

test('chat recovers from an unavailable shared model using the fallback', async () => {
  process.env.GEMINI_API_KEY = 'private-test-key'
  const urls: string[] = []
  globalThis.fetch = async url => {
    urls.push(String(url))
    return urls.length < 3 ? new Response('busy', { status: 503 }) : Response.json({ candidates: [{ content: { parts: [{ text: 'Gemini chat is working.' }] } }] })
  }
  const response = await POST(request({ mode: 'chat', message: 'Hello Gemini', history: [] }))
  assert.equal(response.status, 200)
  assert.equal((await response.json()).answer, 'Gemini chat is working.')
  assert.equal(urls.length, 3)
  assert.notEqual(urls[0], urls[2])
})
