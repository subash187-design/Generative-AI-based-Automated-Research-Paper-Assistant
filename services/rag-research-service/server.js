import { getDb, settings } from '@research-assistant/shared'
import { createRagResearchApp } from './app.js'

const app = createRagResearchApp()

async function start() {
  await getDb()
  app.listen(settings.RAG_SERVICE_PORT, settings.HOST, () => {
    console.log(
      `[rag-research-service] Listening on http://${settings.HOST}:${settings.RAG_SERVICE_PORT}`
    )
  })
}

start().catch((err) => {
  console.error('[rag-research-service] Fatal startup error:', err)
  process.exit(1)
})
