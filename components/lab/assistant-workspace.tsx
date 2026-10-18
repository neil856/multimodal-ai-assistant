'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Check, Download, ImagePlus, Loader2, Mic, Paperclip, Plane, RotateCcw, Sparkles, Square, Volume2, X } from 'lucide-react'
import type { Flight } from '@/lib/assistant/tools'

type Entry = { role: 'user' | 'model'; text: string; image?: string; tools?: string[]; proposal?: Flight }
type Media = { mime: string; data: string; preview: string }
const examples = ['Find sample flights from Delhi to Mumbai', 'Explain what is in this picture', 'What can you help me with?']
const bookingKey = 'palash-demo-itineraries-v1'
const supportedImages = ['image/jpeg', 'image/png', 'image/webp']
const supportedAudio = ['audio/webm', 'audio/wav', 'audio/mpeg', 'audio/mp3', 'audio/ogg', 'audio/mp4']

function asMedia(file: Blob, allowed: string[], limit: number): Promise<Media> {
  const mime = file.type.split(';')[0]
  if (!allowed.includes(mime)) return Promise.reject(new Error(`Unsupported file type. Use ${allowed.map(t => t.split('/')[1].toUpperCase()).join(', ')}.`))
  if (file.size > limit) return Promise.reject(new Error(`Keep this file under ${Math.round(limit / 1000)} KB.`))
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('The file could not be read.'))
    reader.onload = () => { const preview = String(reader.result); resolve({ mime, data: preview.split(',')[1], preview }) }
    reader.readAsDataURL(file)
  })
}

export function AssistantWorkspace() {
  const [configured, setConfigured] = useState<boolean | null>(null)
  const [messages, setMessages] = useState<Entry[]>([])
  const [draft, setDraft] = useState('')
  const [attached, setAttached] = useState<Media | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<'chat' | 'transcribe' | 'image' | null>(null)
  const [recording, setRecording] = useState(false)
  const [imagePrompt, setImagePrompt] = useState('')
  const [generated, setGenerated] = useState<{ image: string; prompt: string; kind: 'raster' | 'vector' | 'local-vector'; caption?: string } | null>(null)
  const [saved, setSaved] = useState<Flight[]>([])
  const [notice, setNotice] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const audioRef = useRef<HTMLInputElement>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const controller = useRef<AbortController | null>(null)
  const mounted = useRef(true)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    mounted.current = true
    fetch('/api/assistant/config').then(r => r.json()).then(data => { if (active) setConfigured(Boolean(data.configured)) }).catch(() => { if (active) setConfigured(false) })
    try { const local = JSON.parse(localStorage.getItem(bookingKey) || '[]'); if (Array.isArray(local)) setSaved(local.filter((x): x is Flight => typeof x?.id === 'string' && x.id.startsWith('DEMO-')).slice(0, 8)) } catch { /* Storage may be disabled. */ }
    return () => { active = false; mounted.current = false; controller.current?.abort(); if (recorderRef.current?.state === 'recording') recorderRef.current.stop(); streamRef.current?.getTracks().forEach(track => track.stop()); if ('speechSynthesis' in window) window.speechSynthesis.cancel() }
  }, [])
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }) }, [messages, busy])

  async function call(payload: Record<string, unknown>) {
    const abort = new AbortController(); controller.current = abort
    const response = await fetch('/api/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: abort.signal })
    const data = await response.json().catch(() => ({ error: 'The server returned an unreadable response.' }))
    if (!response.ok) throw new Error(data.error || 'The assistant could not complete the request.')
    return data
  }

  async function send(text = draft) {
    const message = text.trim()
    if (!message || busy || configured !== true) return
    const image = attached
    setDraft(''); setAttached(null); setError(''); setNotice(''); setBusy('chat')
    const history = messages.slice(-8).map(({ role, text }) => ({ role, text }))
    setMessages(prev => [...prev, { role: 'user', text: message, image: image?.preview }])
    try {
      const data = await call({ mode: 'chat', message, history, ...(image ? { image: { mime: image.mime, data: image.data } } : {}) })
      setMessages(prev => [...prev, { role: 'model', text: String(data.answer), tools: data.tools, proposal: data.proposal }])
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The request failed.'); setDraft(message) }
    finally { controller.current = null; setBusy(null) }
  }

  async function transcribe(file: Blob) {
    if (busy || configured !== true) return
    setError(''); setBusy('transcribe')
    try { const audio = await asMedia(file, supportedAudio, 900_000); const result = await call({ mode: 'transcribe', audio: { mime: audio.mime, data: audio.data } }); setDraft(String(result.transcript)); setNotice('Transcript ready. Review it, then send your message.') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Audio could not be transcribed.') }
    finally { controller.current = null; setBusy(null) }
  }

  async function toggleRecording() {
    if (recording) { recorderRef.current?.stop(); setRecording(false); return }
    if (busy || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setError('Microphone recording is unavailable here. Upload an audio clip instead.'); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); streamRef.current = stream
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : MediaRecorder.isTypeSupported('audio/ogg') ? 'audio/ogg' : ''
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      const chunks: Blob[] = []
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
      recorder.onstop = () => { stream.getTracks().forEach(track => track.stop()); streamRef.current = null; if (mounted.current) { setRecording(false); void transcribe(new Blob(chunks, { type: recorder.mimeType })) } }
      recorder.start(); recorderRef.current = recorder; setRecording(true); setError('')
      setTimeout(() => { if (recorder.state === 'recording') recorder.stop() }, 20_000)
    } catch { setError('Microphone permission was denied or recording could not start. You can upload an audio clip.') }
  }

  async function createImage() {
    if (busy || configured !== true || imagePrompt.trim().length < 4) return
    setBusy('image'); setError(''); setGenerated(null)
    try { const result = await call({ mode: 'image', prompt: imagePrompt.trim() }); setGenerated(result) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Image generation was unavailable.') }
    finally { controller.current = null; setBusy(null) }
  }

  function save(flight: Flight) {
    const next = [flight, ...saved.filter(item => item.id !== flight.id)].slice(0, 8)
    try { localStorage.setItem(bookingKey, JSON.stringify(next)); setSaved(next); setNotice('Sample itinerary saved in this browser. No ticket was reserved.') }
    catch { setError('Browser storage is unavailable. This itinerary was not saved.') }
  }
  function speak(text: string) {
    if (!('speechSynthesis' in window)) { setError('Spoken playback is unavailable in this browser.'); return }
    speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(text.slice(0, 1_500)); utterance.rate = 1; speechSynthesis.speak(utterance)
  }

  return <div className="assistant-workspace">
    <div className="assistant-toolbar"><span className="assistant-status"><i className={`assistant-dot ${configured ? 'ready' : ''}`} />{configured === null ? 'Checking Gemini…' : configured ? 'Gemini connected' : 'Gemini unavailable'}</span><span>TEXT · VOICE · IMAGE · SAMPLE TOOLS</span></div>
    <div className="assistant-layout">
      <section className="assistant-chat" aria-label="Assistant conversation">
        <div className="assistant-panel-heading"><div><p className="assistant-eyebrow">01 / CONVERSATION</p><h2>Talk to the assistant.</h2></div><button type="button" onClick={() => { setMessages([]); setError(''); setNotice('') }} disabled={!messages.length || !!busy} aria-label="Clear conversation"><RotateCcw size={15} /></button></div>
        <div className="assistant-messages" ref={listRef} role="log" aria-live="polite">
          {!messages.length && <div className="assistant-empty"><span className="assistant-orbit"><Sparkles size={31} aria-hidden /></span><p className="assistant-eyebrow">A MULTIMODAL WORKSPACE</p><h3>Ask, show, or <em>speak.</em></h3><p>Try a sample flight search, attach an image to ask about it, or record a short voice prompt. Nothing is booked outside this browser.</p><div className="assistant-suggestions">{examples.map(example => <button key={example} type="button" onClick={() => { setDraft(example); if (example.includes('picture')) inputRef.current?.click() }} disabled={configured !== true || !!busy}>{example}<ArrowUp size={12} aria-hidden /></button>)}</div></div>}
          {messages.map((entry, index) => <article key={index} className={`assistant-message ${entry.role}`}><span className="assistant-message-label">{entry.role === 'user' ? 'YOU' : 'GEMINI ASSISTANT'}</span>{entry.image && <img src={entry.image} alt="Image attached to this message" className="assistant-attachment-image" />}{entry.text.split('\n').map((line, i) => <p key={i}>{line || '\u00a0'}</p>)}{entry.tools?.length ? <p className="assistant-tool-trace">Tools used: {entry.tools.join(' → ')}</p> : null}{entry.proposal && <div className="assistant-proposal"><strong>Sample itinerary · {entry.proposal.id}</strong><span>{entry.proposal.from} → {entry.proposal.to} · {entry.proposal.depart}–{entry.proposal.arrive} · {entry.proposal.fare}</span><small>Illustrative route only. No live availability or payment.</small><button type="button" onClick={() => save(entry.proposal!)}>{saved.some(item => item.id === entry.proposal!.id) ? <><Check size={13} /> Saved in this browser</> : 'Confirm demo itinerary'}</button></div>}{entry.role === 'model' && <button type="button" className="assistant-speak" onClick={() => speak(entry.text)} aria-label="Read assistant response aloud"><Volume2 size={14} /> Listen</button>}</article>)}
          {busy === 'chat' && <div className="assistant-thinking" role="status"><Loader2 size={14} className="animate-spin" /> Thinking with Gemini…</div>}
        </div>
        <div className="assistant-composer">
          {attached && <div className="assistant-attachment"><img src={attached.preview} alt="Attached preview" /><span>Image ready to send</span><button type="button" onClick={() => setAttached(null)} aria-label="Remove image"><X size={14} /></button></div>}
          <form onSubmit={event => { event.preventDefault(); void send() }}><textarea aria-label="Message the assistant" value={draft} onChange={event => setDraft(event.target.value)} placeholder="Ask about a sample flight, your image, or anything else…" maxLength={2_000} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send() } }} disabled={!!busy || configured !== true} /><div className="assistant-composer-actions"><div><button type="button" title="Attach image" aria-label="Attach image" onClick={() => inputRef.current?.click()} disabled={!!busy}><Paperclip size={17} /></button><button type="button" title={recording ? 'Stop recording' : 'Record voice'} aria-label={recording ? 'Stop recording' : 'Record voice'} onClick={() => void toggleRecording()} disabled={!!busy || configured !== true}>{recording ? <Square size={16} /> : <Mic size={17} />}</button><button type="button" title="Upload audio" aria-label="Upload audio" onClick={() => audioRef.current?.click()} disabled={!!busy || configured !== true}><AudioLinesIcon /></button></div><button className="assistant-send" type="submit" aria-label="Send message" disabled={!!busy || configured !== true || !draft.trim()}><ArrowUp size={17} /></button></div></form>
          <input ref={inputRef} type="file" accept={supportedImages.join(',')} hidden onChange={event => { const file = event.target.files?.[0]; if (file) void asMedia(file, supportedImages, 1_200_000).then(setAttached).catch(cause => setError(cause.message)); event.target.value = '' }} />
          <input ref={audioRef} type="file" accept={supportedAudio.join(',')} hidden onChange={event => { const file = event.target.files?.[0]; if (file) void transcribe(file); event.target.value = '' }} />
          <p>{recording ? 'Recording… stop when finished (20 seconds max).' : busy === 'transcribe' ? 'Transcribing your clip…' : 'Enter to send · Shift+Enter for a new line · voice clips under 900 KB'}</p>
        </div>
      </section>
      <aside className="assistant-side" aria-label="Creative tools and sample itineraries">
        <div className="assistant-side-section"><p className="assistant-eyebrow">02 / IMAGE STUDIO</p><h2>Make something <em>visual.</em></h2><p>Describe one image and generate it with Gemini. One request per minute helps keep this public demo usable.</p><label htmlFor="assistant-image-prompt">Image prompt</label><textarea id="assistant-image-prompt" value={imagePrompt} onChange={event => setImagePrompt(event.target.value)} maxLength={400} placeholder="A neon botanical library at dusk, editorial illustration…" disabled={!!busy || configured !== true} /><button type="button" className="assistant-generate" onClick={() => void createImage()} disabled={!!busy || configured !== true || imagePrompt.trim().length < 4}>{busy === 'image' ? <><Loader2 size={15} className="animate-spin" /> Generating…</> : <><ImagePlus size={16} /> Generate image</>}</button>{generated && <div className="assistant-generated"><img src={generated.image} alt={`${generated.kind === 'local-vector' ? 'Locally generated abstract pattern' : generated.kind === 'vector' ? 'Gemini-generated abstract vector' : 'Gemini-generated image'}: ${generated.prompt}`} />{generated.kind !== 'raster' && <p className="assistant-vector-note">{generated.kind === 'local-vector' ? 'Gemini quota is unavailable. This abstract pattern was made locally from your prompt text.' : 'Image model quota is unavailable. Gemini created an abstract vector interpretation instead.'}{generated.kind === 'vector' && generated.caption ? ` ${generated.caption}` : ''}</p>}<a href={generated.image} download={`assistant-image.${generated.kind !== 'raster' ? 'svg' : generated.image.startsWith('data:image/jpeg') ? 'jpg' : generated.image.startsWith('data:image/webp') ? 'webp' : 'png'}`}><Download size={14} /> Download {generated.kind !== 'raster' ? 'vector' : 'image'}</a></div>}</div>
        <div className="assistant-side-section"><p className="assistant-eyebrow"><Plane size={13} aria-hidden /> 03 / SAMPLE FLIGHT TOOLS</p><h2>Actions with <em>guardrails.</em></h2><p>Gemini can search a fixed sample catalog and prepare an itinerary. Confirming saves it only in your browser.</p><button type="button" className="assistant-try" onClick={() => setDraft('Find sample flights from Delhi to Mumbai and prepare the earliest itinerary.')} disabled={!!busy || configured !== true}>Try a flight request →</button>{saved.length > 0 && <div className="assistant-saved"><h3>Saved demo itineraries</h3>{saved.map(flight => <div key={flight.id}><strong>{flight.from} → {flight.to}</strong><span>{flight.id} · {flight.depart} · {flight.fare}</span></div>)}</div>}</div>
        <p className="assistant-privacy">Chat text, attached images and audio clips are sent to Google Gemini when you use AI actions. Conversation stays in this tab. Only confirmed sample itineraries are saved in this browser. Flight data is fictional.</p>
      </aside>
    </div>
    {error && <div className="assistant-feedback error" role="alert">{error}</div>}{notice && <div className="assistant-feedback" role="status"><Check size={15} />{notice}</div>}
  </div>
}

function AudioLinesIcon() { return <span className="assistant-audio-icon" aria-hidden>♫</span> }
