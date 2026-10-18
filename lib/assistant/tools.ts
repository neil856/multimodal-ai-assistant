import { z } from 'zod'

export type Flight = { id: string; from: string; to: string; depart: string; arrive: string; fare: string }
export const flights: Flight[] = [
  { id: 'DEMO-101', from: 'Delhi', to: 'Mumbai', depart: '08:30', arrive: '10:45', fare: '₹4,800' },
  { id: 'DEMO-102', from: 'Delhi', to: 'Mumbai', depart: '18:20', arrive: '20:35', fare: '₹5,250' },
  { id: 'DEMO-201', from: 'Bengaluru', to: 'Delhi', depart: '09:10', arrive: '12:00', fare: '₹6,100' },
  { id: 'DEMO-301', from: 'Mumbai', to: 'Bengaluru', depart: '13:15', arrive: '15:05', fare: '₹4,400' },
  { id: 'DEMO-401', from: 'Hyderabad', to: 'Mumbai', depart: '07:40', arrive: '09:05', fare: '₹3,950' },
]

export const declarations = [
  { name: 'search_flights', description: 'Search illustrative flight routes. These are sample data, not live availability. Use this before proposing an itinerary.', parameters: { type: 'OBJECT', properties: { from: { type: 'STRING' }, to: { type: 'STRING' } }, required: ['from', 'to'] } },
  { name: 'prepare_booking', description: 'Prepare an illustrative itinerary for visitor confirmation. Does not purchase or reserve anything. Only use an ID returned by search_flights.', parameters: { type: 'OBJECT', properties: { flight_id: { type: 'STRING' } }, required: ['flight_id'] } },
]

const searchArgs = z.object({ from: z.string().min(2).max(60), to: z.string().min(2).max(60) })
const bookingArgs = z.object({ flight_id: z.string().min(4).max(30) })
const aliases: Record<string, string> = { delhi: 'Delhi', newdelhi: 'Delhi', bombay: 'Mumbai', mumbai: 'Mumbai', bangalore: 'Bengaluru', bengaluru: 'Bengaluru', hyderabad: 'Hyderabad', hyd: 'Hyderabad' }
const city = (value: string) => aliases[value.toLowerCase().replace(/[^a-z]/g, '')] || value.trim()

export function runTool(name: string, args: unknown, searched: Set<string>): { result: Record<string, unknown>; proposal?: Flight } {
  if (name === 'search_flights') {
    const input = searchArgs.safeParse(args)
    if (!input.success) return { result: { error: 'Provide a departure and destination city.' } }
    const matches = flights.filter(f => f.from.toLowerCase() === city(input.data.from).toLowerCase() && f.to.toLowerCase() === city(input.data.to).toLowerCase())
    for (const flight of matches) searched.add(flight.id)
    return { result: { note: 'Illustrative routes only. No dates, live prices, tickets or reservations.', flights: matches } }
  }
  if (name === 'prepare_booking') {
    const input = bookingArgs.safeParse(args)
    if (!input.success) return { result: { error: 'Provide a valid sample flight ID.' } }
    const flight = flights.find(f => f.id === input.data.flight_id)
    if (!flight || !searched.has(flight.id)) return { result: { error: 'Search for this flight first. Only returned sample IDs can be prepared.' } }
    return { result: { status: 'awaiting_visitor_confirmation', flight, note: 'No real booking or payment. Confirmation saves this sample itinerary in this browser only.' }, proposal: flight }
  }
  return { result: { error: 'Unknown tool.' } }
}
