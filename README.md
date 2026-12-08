# Multimodal AI Assistant Platform

Chat, transcribe a voice prompt, understand or generate images and explore Gemini tool calls in a fictional flight workflow.

**[Live demo](https://multimodal-ai-assistant-psi.vercel.app)** · [Portfolio case study](https://palashverma.tech/projects/multimodal-ai-assistant) · [All projects](https://palashverma.tech)

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js) ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white) ![Gemini](https://img.shields.io/badge/Gemini-API-8E75B2?logo=googlegemini&logoColor=white) ![License: MIT](https://img.shields.io/badge/License-MIT-lime.svg)

## The problem

Explore how a single assistant can understand natural-language requests, take actions through tools, and respond across text, voice and image.

## Approach

Adapted the original Python, Whisper, SQLite and Gradio prototype into a native portfolio workspace using the available Gemini key. Gemini transcribes short clips, interprets image attachments, generates images and calls tools against a fixed fictional flight catalog. A visitor can explicitly save a sample itinerary in browser storage; no airline booking is made.

## Features

- Function calling with bounded search and itinerary preparation steps
- Short voice input transcribed with Gemini and spoken playback from the browser
- Image understanding in chat and a separate Gemini image studio
- Explicit visitor confirmation for fictional itineraries saved only in this browser
- Validated uploads, request limits and server-only Gemini key

## Tech stack

Next.js · TypeScript · Gemini API · Tool Calling · Browser Storage · Voice Input

## Run it locally

Requires Node.js 24+ and pnpm.

```bash
pnpm install
cp .env.example .env.local   # add your Gemini API key
pnpm dev                     # http://localhost:3000
```

| Command | What it does |
|---|---|
| `pnpm dev` | Start the development server |
| `pnpm build` | Production build |
| `pnpm test` | Run the unit and route tests |
| `pnpm typecheck` | Type-check the project |

### Environment variables

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Required for the Gemini features. Get one at https://aistudio.google.com/apikey |
| `GEMINI_EMBEDDING_MODEL` | Optional model override |
| `GEMINI_FALLBACK_MODEL` | Optional model override |
| `GEMINI_IMAGE_MODEL` | Optional model override |
| `GEMINI_MODEL` | Optional model override |

The Gemini key is only read on the server; it is never sent to the browser.

## Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/neil856/multimodal-ai-assistant&env=GEMINI_API_KEY)

## About

Built by [Palash Verma](https://palashverma.tech). It also runs inside the portfolio at [palashverma.tech/lab/assistant](https://palashverma.tech/lab/assistant).

Licensed under the [MIT License](LICENSE).
