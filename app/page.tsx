import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, AudioLines } from 'lucide-react'
import { AssistantWorkspace } from '@/components/lab/assistant-workspace'
import './assistant.css'

export const metadata: Metadata = { title: 'Multimodal Assistant · AI Lab', description: 'A Gemini-powered text, voice and image assistant with an illustrative flight tool workflow inside Palash Verma’s portfolio.' }
export default function AssistantPage() {
  return <main id="main" className="assistant-page relative z-10"><div className="assistant-shell">
    <Link href="https://palashverma.tech" className="assistant-back"><ArrowLeft size={15} aria-hidden /> Back to portfolio</Link>
    <header className="assistant-header"><div><p className="assistant-eyebrow"><AudioLines size={14} aria-hidden /> EXPERIMENT 03 / MULTIMODAL ASSISTANT</p><h1>One conversation. <em>Many modes.</em></h1><p className="assistant-intro">Chat, describe an image, speak a prompt, or explore a sample flight workflow with Gemini.</p></div><div className="assistant-header-note"><span>BUILT BY PALASH VERMA</span><p>Ask. Explore. Create.</p></div></header>
    <AssistantWorkspace />
  </div></main>
}
