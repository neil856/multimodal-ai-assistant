import { modelConfig, requestGemini } from '@/lib/rag/gemini'

export function assistantModel() { return modelConfig().model }
export async function generate(model: string, body: Record<string, unknown>, signal?: AbortSignal) {
  return requestGemini(model, 'generateContent', body, signal, 45_000)
}

export function visibleText(data: any): string {
  return (data.candidates?.[0]?.content?.parts || []).filter((part: any) => typeof part.text === 'string' && !part.thought).map((part: any) => part.text).join('').trim()
}
