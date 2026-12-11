#!/usr/bin/env node

import { parseArgs } from 'node:util'
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { DEFAULT_SCAN_ROOTS, subsetUnifont } from './index.js'

const usage = `Usage: unifont-subset --output <path> [options]

Options:
  --source <path>  Full WOFF2 source font (default: minecraft-sc-src/MinecraftSC-Regular.woff2)
  --output <path>  Generated WOFF2 subset path (required)
  --scan <path>    File or directory to scan; repeat for multiple roots
                   (default: src, public, index.html)
  -h, --help       Show this help
`

export function parseCliOptions(args = process.argv.slice(2)) {
  const { values } = parseArgs({
    args,
    options: {
      source: {
        type: 'string',
        default: 'minecraft-sc-src/MinecraftSC-Regular.woff2',
      },
      output: { type: 'string' },
      scan: { type: 'string', multiple: true },
      help: { type: 'boolean', short: 'h', default: false },
    },
    strict: true,
    allowPositionals: false,
  })

  return {
    help: values.help,
    source: values.source,
    output: values.output,
    scanRoots: values.scan?.length ? values.scan : DEFAULT_SCAN_ROOTS,
  }
}

async function main() {
  const options = parseCliOptions()
  if (options.help) {
    process.stdout.write(usage)
    return
  }
  if (!options.output) throw new Error('Missing required option: --output')

  await subsetUnifont(options)
}

const isMain =
  process.argv[1] &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)

if (isMain) {
  main().catch(error => {
    console.error(`unifont-subset: ${error.message}`)
    process.exitCode = 1
  })
}
