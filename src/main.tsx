import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { useStore } from './state/store'
import { activeList } from './content/conventions'
import { setActiveConventions } from './engine/bidder'
import { syncConventions } from './engine/play/client'
import { MAIN, switchProfile, useProfiles } from './state/profiles'

// keep the bidding engine (here and in the play worker) on the user's convention card
const applyConventions = (status: Parameters<typeof activeList>[0]) => {
  const list = activeList(status)
  setActiveConventions(list)
  syncConventions(list)
}
// load the current player's data (the first player's is loaded by default)
const current = useProfiles.getState().current
if (current !== MAIN) switchProfile(current)
applyConventions(useStore.getState().conventions)
useStore.subscribe((s, prev) => {
  if (s.conventions !== prev.conventions) applyConventions(s.conventions)
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
