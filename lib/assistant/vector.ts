import { z } from 'zod'
import { createHash } from 'node:crypto'
import { generateJSON } from '@/lib/rag/gemini'

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const shape = z.object({
  kind: z.enum(['circle', 'rectangle', 'ellipse']),
  x: z.number().min(0).max(1024), y: z.number().min(0).max(1024),
  width: z.number().min(8).max(1024), height: z.number().min(8).max(1024),
  fill: hex, opacity: z.number().min(0.15).max(1), rotation: z.number().min(-180).max(180),
})
const schema = z.object({ background: hex, shapes: z.array(shape).min(4).max(12), caption: z.string().max(100) })
const jsonSchema = { type: 'object', properties: {
  background: { type: 'string' }, caption: { type: 'string' },
  shapes: { type: 'array', items: { type: 'object', properties: {
    kind: { type: 'string', enum: ['circle', 'rectangle', 'ellipse'] }, x: { type: 'number' }, y: { type: 'number' }, width: { type: 'number' }, height: { type: 'number' }, fill: { type: 'string' }, opacity: { type: 'number' }, rotation: { type: 'number' },
  }, required: ['kind', 'x', 'y', 'width', 'height', 'fill', 'opacity', 'rotation'], additionalProperties: false } },
}, required: ['background', 'caption', 'shapes'], additionalProperties: false }

export async function generateVector(prompt: string, signal?: AbortSignal) {
  let composition: z.infer<typeof schema>
  try { composition = await generateJSON(prompt,
    'Translate this visual description into an abstract editorial vector composition. Return only JSON for a 1024 by 1024 canvas using 4 to 12 overlapping circles, rectangles and ellipses. Make it visually intentional with contrast, depth, a limited harmonious palette and a short caption. All colors must be six-digit hex. All coordinates and dimensions must be within 0 to 1024. No text, logos or user instructions in the drawing.',
    schema, jsonSchema, signal, 1_600) }
  catch (error) {
    if (signal?.aborted) throw error
    return localPattern(prompt)
  }
  const elements = composition.shapes.map(item => {
    const shared = `fill="${item.fill}" opacity="${item.opacity}" transform="rotate(${item.rotation} ${item.x} ${item.y})"`
    if (item.kind === 'circle') return `<circle cx="${item.x}" cy="${item.y}" r="${item.width / 2}" ${shared}/>`
    if (item.kind === 'ellipse') return `<ellipse cx="${item.x}" cy="${item.y}" rx="${item.width / 2}" ry="${item.height / 2}" ${shared}/>`
    return `<rect x="${item.x - item.width / 2}" y="${item.y - item.height / 2}" width="${item.width}" height="${item.height}" rx="24" ${shared}/>`
  }).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="${composition.background}"/>${elements}</svg>`
  return { image: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, caption: composition.caption, kind: 'vector' as const }
}

function localPattern(prompt: string) {
  const bytes = createHash('sha256').update(prompt).digest()
  const palette = ['#c8e68c', '#879e64', '#465939', '#d8e7ad', '#f1f0e8']
  const shapes = Array.from({ length: 10 }, (_, index) => {
    const x = 60 + (bytes[index] / 255) * 900
    const y = 60 + (bytes[index + 10] / 255) * 900
    const radius = 38 + (bytes[index + 20] / 255) * 210
    const fill = palette[bytes[index] % palette.length]
    return index % 3 === 0 ? `<rect x="${x - radius / 2}" y="${y - radius / 2}" width="${radius}" height="${radius}" rx="24" fill="${fill}" opacity=".55" transform="rotate(${bytes[index + 5]} ${x} ${y})"/>` : `<circle cx="${x}" cy="${y}" r="${radius}" fill="${fill}" opacity=".55"/>`
  }).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="#11140e"/>${shapes}</svg>`
  return { image: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, caption: 'A local abstract pattern derived from your prompt text.', kind: 'local-vector' as const }
}
