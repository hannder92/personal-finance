import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import type { Plugin } from 'vite'

// Writes the build's JS/CSS file list and a version hash into dist/sw.js
// (public/sw.js is copied verbatim), so the service worker precaches every lazy
// route chunk without pulling in a service-worker framework.
function swPrecache(): Plugin {
  let files: string[] = []
  let outDir = 'dist'
  return {
    name: 'sw-precache',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir
    },
    generateBundle(_options, bundle) {
      files = Object.keys(bundle)
        .filter((f) => /\.(js|css)$/.test(f))
        .map((f) => `/${f}`)
        .sort()
    },
    closeBundle() {
      const path = resolve(outDir, 'sw.js')
      const swSource = readFileSync(path, 'utf8')
      const hash = createHash('sha256').update(files.join('\n')).update('\n').update(swSource)
      // Include shell assets in the cache version so edits to HTML, manifest or
      // icons rotate caches even when JS/CSS chunk hashes stay the same.
      for (const shellFile of ['index.html', 'manifest.webmanifest', 'favicon.svg']) {
        try {
          hash.update('\n').update(readFileSync(resolve(outDir, shellFile)))
        } catch {
          // Optional shell file absent in custom test builds.
        }
      }
      const version = hash.digest('hex').slice(0, 12)
      const sw = swSource
        .replace("const VERSION = 'dev'", `const VERSION = '${version}'`)
        .replace('const BUILD_FILES = []', `const BUILD_FILES = ${JSON.stringify(files)}`)
      writeFileSync(path, sw)
    },
  }
}

export default defineConfig({
  plugins: [vue(), tailwindcss(), swPrecache()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
  },
  build: {
    // Maps are generated for error triage but not referenced from the shipped bundles.
    sourcemap: 'hidden',
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-vue': ['vue', 'vue-router', 'pinia'],
          'vendor-charts': ['chart.js', 'vue-chartjs'],
        },
      },
    },
  },
})
