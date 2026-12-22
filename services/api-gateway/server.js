import { settings } from '@research-assistant/shared'
import { createGatewayApp } from './app.js'

const app = createGatewayApp()

app.listen(settings.GATEWAY_PORT, settings.HOST, () => {
  console.log(
    `[api-gateway] Listening on http://${settings.HOST}:${settings.GATEWAY_PORT}`
  )
})
