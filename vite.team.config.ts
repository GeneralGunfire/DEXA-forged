// DEXA Team: the Android app (built into an APK) and the iPhone web app (served under /team/).
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { renameSync } from 'node:fs'
import { join } from 'node:path'

let out = 'dist-team'

export default defineConfig({
  base: './',
  plugins: [react(), { name: 'team-index', configResolved(c) { out = c.build.outDir }, closeBundle() { renameSync(join(out, 'team.html'), join(out, 'index.html')) } }],
  publicDir: 'public-team',
  build: { outDir: 'dist-team', rollupOptions: { input: 'team.html' }, chunkSizeWarningLimit: 900 },
})
