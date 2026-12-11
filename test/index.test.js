import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import { DEFAULT_SCAN_ROOTS, collectSiteText } from '../src/index.js'
import { parseCliOptions } from '../src/cli.js'

test('collectSiteText scans configured text files and skips ignored directories', async t => {
  const projectRoot = await mkdtemp(join(tmpdir(), 'unifont-subset-'))
  t.after(() => rm(projectRoot, { recursive: true, force: true }))

  await mkdir(join(projectRoot, 'src', 'ignored'), { recursive: true })
  await writeFile(join(projectRoot, 'src', 'page.tsx'), '服务器')
  await writeFile(join(projectRoot, 'src', 'ignored', 'hidden.ts'), '不应该读到')
  await writeFile(join(projectRoot, 'src', 'image.bin'), '不该读取')

  const { characters, scannedFiles } = await collectSiteText({
    projectRoot,
    scanRoots: ['src'],
    skippedDirectories: ['ignored'],
    requiredCodePointRanges: [],
  })

  assert.equal(scannedFiles, 1)
  assert.deepEqual([...characters].sort(), ['器', '服', '务'].sort())
})

test('parseCliOptions provides the shared defaults', () => {
  assert.deepEqual(parseCliOptions(['--output', 'font.woff2']), {
    help: false,
    source: 'minecraft-sc-src/MinecraftSC-Regular.woff2',
    output: 'font.woff2',
    scanRoots: DEFAULT_SCAN_ROOTS,
  })
})

test('parseCliOptions supports repeated scan roots', () => {
  assert.deepEqual(
    parseCliOptions([
      '--output',
      'font.woff2',
      '--scan',
      'app',
      '--scan',
      'index.html',
    ]),
    {
      help: false,
      source: 'minecraft-sc-src/MinecraftSC-Regular.woff2',
      output: 'font.woff2',
      scanRoots: ['app', 'index.html'],
    },
  )
})

test('CLI executes when invoked through an npm bin symlink', async t => {
  const temporaryDirectory = await mkdtemp(join(tmpdir(), 'unifont-bin-'))
  t.after(() => rm(temporaryDirectory, { recursive: true, force: true }))

  const cliPath = fileURLToPath(new URL('../src/cli.js', import.meta.url))
  const symlinkPath = join(temporaryDirectory, 'unifont-subset')
  await symlink(cliPath, symlinkPath)

  const result = spawnSync(process.execPath, [symlinkPath, '--help'], {
    encoding: 'utf8',
  })

  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /^Usage: unifont-subset/m)
})
