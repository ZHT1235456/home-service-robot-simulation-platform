// Isolated local origin so the matrix never changes an existing residence or save.
import { createServer } from 'vite'
const server = await createServer({
  logLevel: 'error',
  cacheDir: '.test/vite-house-matrix',
  optimizeDeps: { entries: ['index.html'] },
  server: { host: '127.0.0.1', port: 0, strictPort: false, watch: null, hmr: false, open: false },
})
try {
  await server.listen()
  process.env.TEST_ORIGIN = server.resolvedUrls.local[0].replace(/\/$/, '')
  await import('./delivery-matrix.mjs')
} finally {
  await server.close()
}
