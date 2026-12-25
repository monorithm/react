// The playground: a Vite app that shows each page of playground/pages/. It is not a part of the package.
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

const root = path.dirname(new URL(import.meta.url).pathname)

export default defineConfig({
  root,
  plugins: [tailwindcss()],
  resolve: { tsconfigPaths: true },
  server: { port: 5175, fs: { allow: [path.resolve(root, '..')] } },
  build: { outDir: path.resolve(root, '../node_modules/.cache/playground'), emptyOutDir: true },
})
