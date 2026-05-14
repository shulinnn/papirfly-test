import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), tileSettingsApiMock()],
  base: '/papirfly-test/',
})

function tileSettingsApiMock(): Plugin {
  return {
    name: 'tile-settings-api-mock',
    configureServer(server) {
      server.middlewares.use(handleTileSettingsPost)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handleTileSettingsPost)
    },
  }
}

function handleTileSettingsPost(req: IncomingMessage, res: ServerResponse, next: (error?: unknown) => void) {
  if (req.method !== 'POST' || req.url !== '/api/tile-settings') {
    next()
    return
  }

  req.on('data', () => undefined)
  req.on('end', () => {
    res.statusCode = 204
    res.end()
  })
  req.on('error', () => {
    res.statusCode = 400
    res.end()
  })
}
