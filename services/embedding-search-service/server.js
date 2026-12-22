import { getDb, settings } from '@research-assistant/shared'
import { createEmbeddingSearchApp } from './app.js'

const app = createEmbeddingSearchApp()

async function start() {
  await getDb()
  app.listen(settings.EMBEDDING_SERVICE_PORT, settings.HOST, () => {
    console.log(
      `[embedding-search-service] Listening on http://${settings.HOST}:${settings.EMBEDDING_SERVICE_PORT}`
    )
  })
}

start().catch((err) => {
  console.error('[embedding-search-service] Fatal startup error:', err)
  process.exit(1)
})
