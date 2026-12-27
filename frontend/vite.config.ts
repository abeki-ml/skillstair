import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

// The speed budget (sizes are what the phone downloads: gzip). The build STOPS with an error when one of them is passed,
// so the app cannot slowly become heavy without anybody noticing. To change a number, change it here and say why in AGENT_LOG.md.
const BUDGET_FIRST_JS_KB = 170 // the JavaScript a first visit needs before anything shows: the main file and everything it loads at once
const BUDGET_CSS_KB = 20 // all the styles
const BUDGET_LAZY_JS_KB = 130 // any one piece that loads later (a screen, or the video engine)

// Measures the finished files and checks them against the budget
function sizeBudget(): Plugin {
  return {
    name: 'size-budget',
    apply: 'build',
    generateBundle(_options, bundle) {
      const kb = (text: string | Uint8Array) => gzipSync(text).length / 1024
      const files = Object.values(bundle)
      // The main file plus everything it pulls in at once (its static imports, and theirs)
      const firstLoad = new Set<string>()
      const visit = (name: string) => {
        const file = bundle[name]
        if (!file || file.type !== 'chunk' || firstLoad.has(name)) return
        firstLoad.add(name)
        file.imports.forEach(visit)
      }
      files.filter((file) => file.type === 'chunk' && file.isEntry).forEach((file) => visit(file.fileName))
      let first = 0
      let css = 0
      const problems: string[] = []
      for (const file of files) {
        if (file.type === 'chunk') {
          const size = kb(file.code)
          if (firstLoad.has(file.fileName)) first += size
          else if (size > BUDGET_LAZY_JS_KB) problems.push(`${file.fileName} is ${size.toFixed(1)} KB gzipped (a lazy piece may be ${BUDGET_LAZY_JS_KB} KB)`)
        } else if (file.fileName.endsWith('.css')) css += kb(file.source)
      }
      console.log(`\nSpeed budget: first-visit JS ${first.toFixed(1)} KB of ${BUDGET_FIRST_JS_KB} KB, CSS ${css.toFixed(1)} KB of ${BUDGET_CSS_KB} KB (gzip)`)
      if (first > BUDGET_FIRST_JS_KB) problems.push(`first-visit JavaScript is ${first.toFixed(1)} KB gzipped (budget ${BUDGET_FIRST_JS_KB} KB)`)
      if (css > BUDGET_CSS_KB) problems.push(`the CSS is ${css.toFixed(1)} KB gzipped (budget ${BUDGET_CSS_KB} KB)`)
      if (problems.length) this.error(`Speed budget passed:\n - ${problems.join('\n - ')}`)
    },
  }
}

// Gives every release its own service worker. After the build, the word __BUILD_ID__ inside dist/sw.js becomes a short fingerprint of the finished
// index.html (it changes whenever any code changes). A changed sw.js is what makes phones notice the new release and show "New version available".
function releaseStamp(): Plugin {
  let outDir = 'dist'
  return {
    name: 'release-stamp',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const worker = resolve(outDir, 'sw.js')
      const page = resolve(outDir, 'index.html')
      if (!existsSync(worker) || !existsSync(page)) return
      const stamp = createHash('sha1').update(readFileSync(page)).digest('hex').slice(0, 10)
      writeFileSync(worker, readFileSync(worker, 'utf8').replaceAll('__BUILD_ID__', stamp))
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), sizeBudget(), releaseStamp()],
})
