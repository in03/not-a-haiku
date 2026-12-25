# Not a Haiku 🍃

`#ForTheLoveOfCode`

**Live at: [haiku.trevatt.co](https://haiku.trevatt.co)**

## What it does

A notebook that only takes haiku. More or less.

Write a line and a stone is laid for every syllable. When a line is full, the next one starts by itself. Poems you keep settle into the ground below, and if one isn't quite a haiku, it lets you keep it anyway. It also takes tanka, cinquains, shadormas, nonets and etherees.

- Poems are saved on your device. Sign in with GitHub to sync them through a private gist
- Reads poems aloud with your own ElevenLabs key

## Where did V1 go?

V1 had an AI critic that rated your poems, and a to-do list that made you write haiku to get anything done. The critic ran on GitHub Models, which [GitHub retired in July 2026](https://github.blog/changelog/2026-07-30-github-models-is-now-retired/), so V2 scales everything back to the writing.

The old code is still on the [`v1` branch](https://github.com/in03/not-a-haiku/tree/v1).

## Development

```bash
pnpm install
pnpm dev
pnpm test
pnpm build
```

Deployed on Vercel. See `env.example` and `setup.md` for GitHub sign-in.

## How it works

- `src/lib/count.js` counts syllables and decides where lines break. It works from the text rather than from key presses, because phone keyboards swipe, autocorrect and dictate
- `src/lib/syllables.js` looks words up in the CMU dictionary (126K words), then asks a small neural network (`syllable-model.js`, 36KB of plain JavaScript) about anything it hasn't heard of
- `src/lib/merge.js` and `sync.js` keep devices in step: the newest edit wins, and deleted poems stay deleted
- `src/lib/components/Write.svelte` is the page you write on, `Land.svelte` is the hills, `Poem.svelte` is a kept poem

## 📝 License

MIT License - feel free to use this for your own projects!
