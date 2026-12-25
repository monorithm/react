// Installs a version from GitHub Packages into an empty app, as a user of the package does, and loads each entry of it.
//   node verify.js <version>     the environment has YARN_NPM_AUTH_TOKEN
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const NAME = '@monorithm/react'
const version = process.argv[2]
const app = fs.mkdtempSync(path.join(os.tmpdir(), 'app-'))
const run = (command, ...args) => execFileSync(command, args, { cwd: app, stdio: 'inherit' })

fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: 'app', private: true, type: 'module' }))
// npm reads the variable from the environment, thus the token is not in the file.
fs.writeFileSync(path.join(app, '.npmrc'), '@monorithm:registry=https://npm.pkg.github.com\n//npm.pkg.github.com/:_authToken=${YARN_NPM_AUTH_TOKEN}\n')

// The registry can need some seconds to show a new version.
for (let attempt = 1; ; attempt += 1) {
  try {
    run('npm', 'install', '--no-audit', '--no-fund', `${NAME}@${version}`)
    break
  } catch (error) {
    if (attempt === 5) throw error
    await new Promise((resolve) => setTimeout(resolve, 5000))
  }
}

const manifest = JSON.parse(fs.readFileSync(path.join(app, 'node_modules', NAME, 'package.json'), 'utf8'))
if (manifest.version !== version) throw new Error(`The app has the version ${manifest.version}, not ${version}`)
const entries = Object.entries(manifest.exports).map(([entry, target]) => ({ name: NAME + entry.slice(1), target }))
const code = entries.filter(({ target }) => target.import).map(({ name }) => name)
run('node', '--input-type=module', '--eval', `for (const name of ${JSON.stringify(code)}) console.log(name, Object.keys(await import(name)).length, 'exports')`)
for (const { name, target } of entries) {
  for (const file of typeof target === 'string' ? [target] : Object.values(target)) {
    if (!fs.existsSync(path.join(app, 'node_modules', NAME, file))) throw new Error(`${name} has no file ${file}`)
  }
}
console.log(`${NAME}@${version} installs from GitHub Packages, and each of its ${entries.length} entries has its files.`)
