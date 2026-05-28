// Demo stub: no Keycloak. Hardcoded tokens are seeded in App.js.
const keycloak = {
  authenticated: true,
  token: 'demo-token',
  refreshToken: 'demo-refresh',
  init: async () => true,
  login: async () => {},
  logout: async () => {},
  updateToken: async () => true,
}
export default keycloak
