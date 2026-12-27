// @vitest-environment node
// The test of the harness itself. All browser tests together build the CSS more than 100 times. Thus one file for each
// build fills the disk of a developer in a short time.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { expect, it, vi } from 'vitest'

it('a build of the CSS leaves no file in the temporary folder', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'mono-harness-'))
  vi.stubEnv('TMPDIR', folder)
  try {
    // A helper can also make its paths when it loads. Thus it loads after the change of the folder.
    const { buildCss } = await import('./harness')
    expect(buildCss()).toContain('--mono-')
    expect(fs.readdirSync(folder)).toEqual([])
  } finally {
    vi.unstubAllEnvs()
    fs.rmSync(folder, { recursive: true })
  }
})
