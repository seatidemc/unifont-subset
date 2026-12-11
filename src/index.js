import {
  readFile,
  readdir,
  rename,
  stat,
  unlink,
  writeFile,
} from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'

import subsetFont from 'subset-font'

export const DEFAULT_SCAN_ROOTS = ['src', 'public', 'index.html']

export const DEFAULT_TEXT_EXTENSIONS = [
  '.css',
  '.html',
  '.js',
  '.jsx',
  '.json',
  '.md',
  '.mdx',
  '.mjs',
  '.svg',
  '.ts',
  '.tsx',
  '.txt',
  '.xml',
  '.yaml',
  '.yml',
]

export const DEFAULT_SKIPPED_DIRECTORIES = [
  '.claude',
  '.docusaurus',
  '.git',
  '.next',
  'build',
  'dist',
  'node_modules',
]

// Keep text that may be supplied dynamically even when it is not present in
// the source tree. CJK ideographs are still limited to scanned repository text.
export const DEFAULT_REQUIRED_CODE_POINT_RANGES = [
  [0x0020, 0x007e],
  [0x00a0, 0x00ff],
  [0x2000, 0x206f],
  [0x3000, 0x303f],
  [0xff00, 0xffef],
]

function addRequiredCharacters(
  characters,
  requiredCodePointRanges,
) {
  for (const [start, end] of requiredCodePointRanges) {
    for (let codePoint = start; codePoint <= end; codePoint += 1) {
      characters.add(String.fromCodePoint(codePoint))
    }
  }
}

export async function collectSiteText({
  projectRoot = process.cwd(),
  scanRoots = DEFAULT_SCAN_ROOTS,
  textExtensions = DEFAULT_TEXT_EXTENSIONS,
  skippedDirectories = DEFAULT_SKIPPED_DIRECTORIES,
  requiredCodePointRanges = DEFAULT_REQUIRED_CODE_POINT_RANGES,
} = {}) {
  const characters = new Set()
  const allowedExtensions = new Set(textExtensions)
  const ignoredDirectories = new Set(skippedDirectories)
  let scannedFiles = 0

  addRequiredCharacters(characters, requiredCodePointRanges)

  async function collectFile(filePath) {
    if (!allowedExtensions.has(extname(filePath).toLowerCase())) return

    const contents = await readFile(filePath, 'utf8')
    scannedFiles += 1
    for (const character of contents) characters.add(character)
  }

  async function collectPath(entryPath) {
    let entry
    try {
      entry = await stat(entryPath)
    } catch (error) {
      if (error?.code === 'ENOENT') return
      throw error
    }

    if (entry.isFile()) {
      await collectFile(entryPath)
      return
    }
    if (!entry.isDirectory()) return

    const entries = await readdir(entryPath, { withFileTypes: true })
    for (const child of entries) {
      if (child.isDirectory() && ignoredDirectories.has(child.name)) continue
      await collectPath(join(entryPath, child.name))
    }
  }

  for (const root of scanRoots) {
    await collectPath(join(projectRoot, root))
  }

  return { characters, scannedFiles }
}

export async function subsetUnifont({
  projectRoot = process.cwd(),
  source = 'minecraft-sc-src/MinecraftSC-Regular.woff2',
  output,
  scanRoots = DEFAULT_SCAN_ROOTS,
  textExtensions = DEFAULT_TEXT_EXTENSIONS,
  skippedDirectories = DEFAULT_SKIPPED_DIRECTORIES,
  requiredCodePointRanges = DEFAULT_REQUIRED_CODE_POINT_RANGES,
  preserveNameIds = [0, 1, 2, 3, 4, 5, 6, 13, 14],
  logger = console,
} = {}) {
  if (!output) throw new Error('A font output path is required.')

  const sourceFontPath = resolve(projectRoot, source)
  const outputFontPath = resolve(projectRoot, output)
  const { characters, scannedFiles } = await collectSiteText({
    projectRoot,
    scanRoots,
    textExtensions,
    skippedDirectories,
    requiredCodePointRanges,
  })

  const subsetText = [...characters].sort().join('')
  const sourceFont = await readFile(sourceFontPath)
  const subsetBuffer = await subsetFont(sourceFont, subsetText, {
    targetFormat: 'woff2',
    preserveNameIds,
  })

  const temporaryOutputPath = `${outputFontPath}.tmp-${process.pid}`
  try {
    await writeFile(temporaryOutputPath, subsetBuffer)
    await rename(temporaryOutputPath, outputFontPath)
  } catch (error) {
    await unlink(temporaryOutputPath).catch(() => {})
    throw error
  }

  const savedBytes = sourceFont.length - subsetBuffer.length
  const savedPercent = (savedBytes / sourceFont.length) * 100
  const formatBytes = new Intl.NumberFormat('en-US')

  logger?.log?.(
    `Minecraft SC: scanned ${scannedFiles} files, kept ${characters.size} characters.`,
  )
  logger?.log?.(
    `WOFF2: ${formatBytes.format(sourceFont.length)} B -> ${formatBytes.format(subsetBuffer.length)} B ` +
      `(saved ${formatBytes.format(savedBytes)} B, ${savedPercent.toFixed(1)}%).`,
  )
  logger?.log?.(`Wrote ${outputFontPath}`)

  return {
    scannedFiles,
    characters: characters.size,
    originalBytes: sourceFont.length,
    outputBytes: subsetBuffer.length,
    savedBytes,
    savedPercent,
    sourceFontPath,
    outputFontPath,
  }
}
