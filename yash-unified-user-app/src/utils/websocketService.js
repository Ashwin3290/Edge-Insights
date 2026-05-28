// Demo stub: no WebSocket in the local demo.
const noop = () => undefined

const websocketService = {
  connect: () => null,
  disconnect: noop,
  getWebSocket: () => null,
  isConnected: () => false,
  send: noop,
  sendImmediate: noop,
  addMessageHandler: noop,
  removeMessageHandler: noop,
}

export default websocketService
