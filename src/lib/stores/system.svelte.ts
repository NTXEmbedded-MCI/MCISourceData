/* The panel itself, as opposed to the pump station: when the screen last started, the resettable flow
   counter, how the panel is connected, and the last backup of the configuration. Sample values; the real
   HMI reads these from the panel and the controller. */
export const WIFI_FOUND = ['CedarBend-Office', 'CedarBend-Maintenance', 'PumpHouse-2G']
class System {
  startedAt = $state(Date.now() - 6 * 86_400_000)
  /** The screen is restarting: a plain message covers everything for a moment */
  restarting = $state(false)
  flowYear = $state({ gallons: 48_210_000, reset: 'Jan 01', by: 'M. Chen' })
  network = $state({ connection: 'Ethernet', ssid: '', password: '', address: 'Automatic' })
  /** The last backup: who took it, the configuration as text, and the newest event at that moment */
  backup = $state<{ when: string; by: string; data: string; mark: number } | null>(null)
  /** The screen's software, and where a check for a newer one stands */
  version = $state('0.27.0')
  update = $state<{ state: 'unchecked' | 'checking' | 'current' | 'available' | 'installing'; version?: string; checked?: number }>({ state: 'unchecked' })
  /** What the last restore or import did, shown on Setup Files */
  note = $state('')
}
export const system = new System()
