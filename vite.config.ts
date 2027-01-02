import { execSync } from 'child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { withhold } from './scripts/withheld.mjs'
import { findContentProblems, type Evidence, type Reviews } from './src/utils/contentCheck.ts'
import { getDictionaryName, parseDictionary, type ParsedDictionary } from './src/utils/dictionarySchema.ts'
import { findTopicProblems } from './src/utils/grammarSchema.ts'

let sha = 'dev'
try {
  sha = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim()
} catch {
  // not a git repo or git unavailable — use fallback
}

/** Fails the build if a dictionary file is broken, repeats another one or has an entry without a review, so that bad content is never deployed. */
const validateDictionaries = (): Plugin => ({
  name: 'validate-dictionaries',
  apply: 'build',
  buildStart() {
    const folder = new URL('./src/data/', import.meta.url)
    const lists: { file: string; parsed: ParsedDictionary }[] = []
    const problems = readdirSync(folder)
      .filter(file => file.endsWith('.json'))
      .flatMap(file => {
        try {
          const data: unknown = JSON.parse(readFileSync(new URL(encodeURIComponent(file), folder), 'utf8'))
          const parsed = parseDictionary(getDictionaryName(file), data)
          if (parsed) lists.push({ file, parsed })
          const found = parsed ? parsed.problems : ['the file name must contain "vocabulary", ".phrases", ".irreg" or "mix-ups", or begin with "talk", "prepositions", "alphabet" or "shadowing"']
          return found.map(problem => `${file}: ${problem}`)
        } catch (error) {
          return [`${file}: ${String(error)}`]
        }
      })
    const reviews = JSON.parse(readFileSync(new URL('./scripts/content/reviewed.json', import.meta.url), 'utf8')) as Reviews
    // Not in Git. Without it the levels are not compared with their sources
    const levels = new URL('./scripts/content/sources/levels.json', import.meta.url)
    const evidence = existsSync(levels) ? (JSON.parse(readFileSync(levels, 'utf8')) as Evidence) : undefined
    problems.push(...findContentProblems(lists, reviews, evidence))
    const grammar = new URL('grammar/', folder)
    for (const file of readdirSync(grammar).filter(name => name.endsWith('.json'))) {
      try {
        problems.push(...findTopicProblems(JSON.parse(readFileSync(new URL(file, grammar), 'utf8'))).map(problem => `grammar/${file}: ${problem}`))
      } catch (error) {
        problems.push(`grammar/${file}: ${String(error)}`)
      }
    }
    if (problems.length > 0) this.error(`Invalid dictionaries:\n${problems.join('\n')}`)
  },
})

/** Saves the answers of scripts/voices/review.html on this computer, so that nobody has to copy them. Only in `npm run dev`. */
const saveVoiceAnswers = (): Plugin => ({
  name: 'save-voice-answers',
  apply: 'serve',
  configureServer(server) {
    const folder = new URL('./scripts/voices/preview/', import.meta.url)
    const file = new URL('answers.json', folder)
    server.middlewares.use('/voice-answers', (request, response) => {
      const finish = (status: number, body: string) => {
        response.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
        response.end(body)
      }
      const read = () => (existsSync(file) ? readFileSync(file, 'utf8') : '{}')
      if (request.method === 'GET') return finish(200, read())
      // Another website cannot send JSON here without asking first
      if (request.method !== 'POST' || request.headers['content-type'] !== 'application/json') return finish(405, '{}')
      let body = ''
      request.on('data', chunk => (body += chunk))
      request.on('end', () => {
        try {
          const { id, answer } = JSON.parse(body) as { id: string; answer: unknown }
          const answers = JSON.parse(read()) as Record<string, unknown>
          if (answer) answers[id] = answer
          else delete answers[id]
          mkdirSync(folder, { recursive: true })
          writeFileSync(file, JSON.stringify(answers, null, 1))
          finish(200, '{}')
        } catch (error) {
          finish(400, JSON.stringify(String(error)))
        }
      })
    })
  },
})

export default defineConfig(({ command }) => ({
  plugins: [
    validateDictionaries(),
    withhold(),
    saveVoiceAnswers(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Daily Lingo',
        short_name: 'Daily Lingo',
        description: 'Learn English words with example sentences',
        theme_color: '#e3e9e6',
        background_color: '#e3e9e6',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        // Relative to the manifest
        icons: [
          {
            src: 'icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            // The same picture fills the whole square, so Android may cut it to any shape
            src: 'icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // The app with all its texts is more than 2 MiB, the default limit: the build would stop
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            // Recorded sentences that were played once are there without the internet too. A recording that was
            // corrected later has the same name, so it is loaded again in the background for the next time
            urlPattern: /\/voice(s|-samples)\/.+\.m4a$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'voices',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 3000 },
            },
          },
          {
            // Explanations that were opened once are there without the internet too
            urlPattern: /^https:\/\/(?:simple\.wiktionary\.org\/w\/api\.php|en\.wiktionary\.org\/api\/rest_v1\/page\/definition\/)/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'explanations',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 300, maxAgeSeconds: 90 * 24 * 60 * 60 },
            },
          },
        ],
      },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          // The texts are four fifths of the app. In a file of their own they are loaded again only after a change of the texts
          groups: [{ name: 'content', test: /[\\/]src[\\/](?:data[\\/].+|glossary)\.json$/ }],
        },
      },
    },
  },
  define: {
    __COMMIT_SHA__: JSON.stringify(sha),
    // "npm run deploy" builds the app right before it is published. Empty while developing
    __DEPLOYED_AT__: JSON.stringify(command === 'build' ? new Date().toISOString() : ''),
  },
  server: {
    port: 3000,
    open: true,
  },
}))
