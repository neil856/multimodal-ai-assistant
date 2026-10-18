import { RagError, modelConfig } from '@/lib/rag/gemini'

export function assistantModel() { return modelConfig().model }
export async function generate(model: string, body: Record<string, unknown>, signal?: AbortSignal) {
  const key = process.env.GEMINI_API_KEY?.trim()
  if (!key) throw new RagError('Gemini is not enabled on this preview. The workspace is still available.', 503)
  if (!/^[a-zA-Z0-9._-]+$/.test(model)) throw new RagError('The server model configuration is invalid.', 503)
  let response: Response
  try {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body),
      cache: 'no-store', signal: AbortSignal.any([AbortSignal.timeout(45_000), ...(signal ? [signal] : [])]),
    })
  } catch {
    if (signal?.aborted) throw new RagError('Request cancelled.', 499)
    throw new RagError('Gemini could not be reached. Try again shortly.', 502)
  }
  if (!response.ok) {
    const messages: Record<number, string> = {
      400: 'Gemini could not process that input. Try a shorter message or smaller file.',
      401: 'The server’s Gemini key was not accepted.',
      403: 'This Gemini key cannot access that feature. Text chat remains available.',
      404: 'This Gemini model is unavailable. Text chat may still be available.',
      429: 'Gemini’s quota is busy or exhausted. Try again later; your page and saved demo itineraries still work.',
    }
    throw new RagError(messages[response.status] || 'Gemini is temporarily unavailable. Try again later.', response.status === 429 ? 429 : 502)
  }
  try { return await response.json() } catch { throw new RagError('Gemini returned an unreadable response.', 502) }
}

export function visibleText(data: any): string {
  return (data.candidates?.[0]?.content?.parts || []).filter((part: any) => typeof part.text === 'string' && !part.thought).map((part: any) => part.text).join('').trim()
}
