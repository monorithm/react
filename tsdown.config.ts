import fs from 'node:fs'
import { defineConfig } from 'tsdown'

/**
 * True if a module of the source can run only as a client component of React: it uses a hook, a context, a handler, or
 * Base UI. The build then writes 'use client' at the top of its file. The other modules stay usable in a server
 * component, for example formatMinor, dataTableView, tokens, and the icons.
 */
export const isClientModule = (code: string): boolean =>
  /from '@base-ui\/react/.test(code) || /\b(use[A-Z]\w*|createContext)\s*[(<]/.test(code) || /extends Component\b/.test(code) || /\son[A-Z]\w*=\{/.test(code)

// The library build: ESM with type declarations, one file for each module. React, React DOM, and Base UI stay external.
export default defineConfig({
  entry: { index: 'src/index.ts', icons: 'src/icons/index.ts', charts: 'src/charts.ts', 'rich-text': 'src/rich-text.ts', 'rich-text-editor': 'src/rich-text-editor.ts', media: 'src/media.ts', preroute: 'src/preroute.ts' },
  format: 'esm',
  dts: true,
  platform: 'neutral',
  unbundle: true,
  deps: { neverBundle: ['react', 'react-dom', 'react/jsx-runtime', /^@base-ui\/react/] },
  outputOptions: {
    banner: ({ facadeModuleId: file }) => (file && /(?<!\.d)\.tsx?$/.test(file) && isClientModule(fs.readFileSync(file, 'utf8')) ? "'use client'" : ''),
  },
  copy: [
    { from: 'src/tokens/tokens.css', to: 'dist' },
    { from: 'src/tokens/components.css', to: 'dist' },
    { from: 'src/tokens/theme.css', to: 'dist' },
  ],
})
