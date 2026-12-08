export type SocialLink = { label: string; href: string }

export const siteConfig = {
  name: 'Palash Verma',
  portfolio: 'https://palashverma.tech',
  description: "Chat, transcribe a voice prompt, understand or generate images and explore Gemini tool calls in a fictional flight workflow.",
  socials: [
    { label: 'Portfolio', href: 'https://palashverma.tech' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/palash-verma' },
    { label: 'GitHub', href: 'https://github.com/neil856' },
  ] as SocialLink[],
}
