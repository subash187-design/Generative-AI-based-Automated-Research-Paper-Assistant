import { settings } from '@research-assistant/shared'
import { createAuthApp } from './app.js'

const app = createAuthApp()

app.listen(settings.AUTH_SERVICE_PORT, settings.HOST, () => {
  console.log(
    `[auth-service] Listening on http://${settings.HOST}:${settings.AUTH_SERVICE_PORT}`
  )
})
