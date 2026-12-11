# @seatidemc/unifont-subset

Private shared tooling for building the `Minecraft SC` WOFF2 subset used by
SEATiDE websites. It scans repository text, keeps the CJK characters it finds,
and always preserves ASCII, Latin-1 and common punctuation.

## Install

Install the pinned private Git dependency:

```bash
npm install 'github:seatidemc/unifont-subset#v0.1.0'
```

## CLI

```json
{
  "scripts": {
    "subset-gnu-unifont": "unifont-subset --output src/assets/fonts/MinecraftSC-Regular.woff2"
  }
}
```

The default full-font source is
`minecraft-sc-src/MinecraftSC-Regular.woff2`; the default scan roots are `src`,
`public` and `index.html`. For projects using another source directory:

```bash
unifont-subset \
  --output app/fonts/MinecraftSC-Regular.woff2 \
  --scan app \
  --scan public \
  --scan index.html
```

Characters missing from the generated subset fall back through the project's
CSS font stack, so user-generated CJK content remains readable.

## API

```js
import { subsetUnifont } from '@seatidemc/unifont-subset'

await subsetUnifont({
  projectRoot: process.cwd(),
  source: 'minecraft-sc-src/MinecraftSC-Regular.woff2',
  output: 'src/assets/fonts/MinecraftSC-Regular.woff2',
  scanRoots: ['src', 'public', 'index.html'],
})
```

`subsetUnifont` returns the source/output byte counts, saved bytes and percent,
scanned file count and kept character count.
