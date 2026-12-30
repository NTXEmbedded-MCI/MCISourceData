/* The panel itself, as opposed to the pump station: when the screen last started, the resettable flow
   counter, how the panel is connected, and the last backup of the configuration. Sample values; the real
   HMI reads these from the panel and the controller. */
export const WIFI_FOUND = ['CedarBend-Office', 'CedarBend-Maintenance', 'PumpHouse-2G']
class System {
  startedAt = $state(Date.now() - 6 * 86_400_000)
  /** The screen is restarting: a plain message covers everything for a moment */
  restarting = $state(false)
  /** Winterization: remind every year, this many weeks before the date the site set. doneYear: the season already done. */
  winter = $state({ on: true, month: 12, day: 15, weeks: 4, doneYear: 0 })
  network = $state({ connection: 'Ethernet', ssid: '', password: '', address: 'Automatic' })
  /** The cloud broker this panel publishes to. tested: when the connection was last proved. */
  cloud = $state({ broker: 'mqtt.mci-remote.example', port: 8883, tls: true, tested: 'Today 6:00 AM' })
  /** Who this unit was built for and its numbers. They belong to this one panel and are never copied to another. */
  /** Who set this station up and signed it off */
  installer = $state({ name: '', company: '', date: '' })
  unit = $state({ customer: 'Cedar Bend Apartments', purpose: 'Apartment landscape irrigation', salesOrder: 'SO-48213', serial: 'FB-2611-0042', stationNo: 'FB-3M-J-PM', panelNo: 'CP-3VFD-480' })
  /** The last backup: who took it, the configuration as text, and the newest event at that moment */
  backup = $state<{ when: string; by: string; data: string; mark: number } | null>(null)
  /** The screen's software, and where a check for a newer one stands */
  version = $state('0.41.2')
  update = $state<{ state: 'unchecked' | 'checking' | 'current' | 'available' | 'installing'; version?: string; checked?: number }>({ state: 'unchecked' })
  /** What the last restore or import did, shown on Setup Files */
  note = $state('')
}
export const system = new System()
