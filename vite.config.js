export default {
  clearScreen: false,
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2550,
    rollupOptions: { output: { manualChunks: { physics: ['@dimforge/rapier3d-compat'] } } },
  },
  server: { port: 5173, strictPort: true },
}
