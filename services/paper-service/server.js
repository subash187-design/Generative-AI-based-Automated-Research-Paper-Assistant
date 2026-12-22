import { getDb, settings } from '@research-assistant/shared'
import { createPaperApp } from './app.js'

const app = createPaperApp()

async function start() {
  await getDb()
  app.listen(settings.PAPER_SERVICE_PORT, settings.HOST, () => {
    console.log(
      `[paper-service] Listening on http://${settings.HOST}:${settings.PAPER_SERVICE_PORT}`
    )
  })
}

start().catch((err) => {
  console.error('[paper-service] Fatal startup error:', err)
  process.exit(1)
})
