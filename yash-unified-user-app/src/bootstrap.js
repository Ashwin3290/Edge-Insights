import React from 'react'
import ReactDOM from 'react-dom/client'
import './index.css'
import App from './App'
import ErrorBoundary from './pages/ErrorBoundary'
import store from './redux/store'
import { setCurrentActiveTeams } from './redux/features/chat/chatSlice'

const DEMO_AUTH = {
  accessToken: 'demo-access-token',
  keycloakToken: 'demo-keycloak-token',
  user_id: 'demo-user',
  user_email: 'demo@local',
  user_name: 'Demo User',
  client_role: 'unified_a2a_app_client',
  organization_id: 'demo-org',
  organization_type: 'enterprise',
  user_roles: JSON.stringify(['user']),
  team_id: 'demo-team',
}
Object.entries(DEMO_AUTH).forEach(([k, v]) => {
  if (!localStorage.getItem(k)) localStorage.setItem(k, v)
})

if (localStorage.getItem('demo_state_v2') !== '1') {
  localStorage.removeItem('persist:root')
  localStorage.setItem('demo_state_v2', '1')
}

// Seed a demo team so input gating (`hasActiveTeam`) passes. Must run AFTER
// redux-persist rehydrates — otherwise rehydration overwrites the dispatch.
const DEMO_TEAM = {
  team_id: 'demo-team',
  team_name: 'Demo Team',
  team_logo: null,
  is_active: true,
}
localStorage.setItem('currentActiveTeams', JSON.stringify(DEMO_TEAM))

function seedDemoTeam() {
  const state = store.getState()
  if (state?.chat?.currentActiveTeams?.team_id !== DEMO_TEAM.team_id) {
    store.dispatch(setCurrentActiveTeams(DEMO_TEAM))
  }
}

// First dispatch is harmless if rehydrate hasn't happened yet.
seedDemoTeam()
// Re-seed on every store change until the demo team sticks (cheap — chatSlice
// reducers compare and short-circuit if already equal).
const unsubscribe = store.subscribe(() => {
  const state = store.getState()
  if (state?.chat?.currentActiveTeams?.team_id === DEMO_TEAM.team_id) {
    unsubscribe()
    return
  }
  seedDemoTeam()
})

const root = ReactDOM.createRoot(document.getElementById('root'))
root.render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
)
