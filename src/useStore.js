import { useSyncExternalStore } from 'react'
import { subscribe, getVersion } from './store.js'

export function useStore() {
  return useSyncExternalStore(subscribe, getVersion, getVersion)
}
