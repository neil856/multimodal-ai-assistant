import { hasGemini, modelConfig } from '@/lib/rag/gemini'
import { json } from '@/lib/rag/http'
export const dynamic = 'force-dynamic'
export function GET() { return json({ configured: hasGemini(), model: modelConfig().model, maxAudioBytes: 900_000, maxImageBytes: 1_200_000 }) }
