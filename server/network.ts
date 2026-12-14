// Core
import { networkInterfaces } from 'node:os'

// Virtual adapters (Docker bridges, VPNs, VMs) also carry private addresses, and a QR code pointing at one
// of those would send every phone nowhere. Only real Wi-Fi or Ethernet adapters are considered.
const VIRTUAL_INTERFACE_PREFIXES = [ 'docker', 'br-', 'veth', 'virbr', 'vbox', 'vmnet', 'tailscale', 'zt', 'tun', 'wg' ]

// The address guests type (or scan from the TV) to join, such as http://192.168.0.42:2512.
export function findLanUrl(port: number) {
  const candidates: string[] = []

  for (const [ interfaceName, addresses ] of Object.entries(networkInterfaces())) {
    const isVirtual = VIRTUAL_INTERFACE_PREFIXES.some((prefix) => interfaceName.startsWith(prefix))
    if (isVirtual || !addresses) {
      continue
    }

    for (const address of addresses) {
      if (address.family === 'IPv4' && !address.internal) {
        candidates.push(address.address)
      }
    }
  }

  // Home routers hand out 192.168.x.x far more often than 10.x or 172.16-31.x.
  candidates.sort((first, second) => Number(second.startsWith('192.168.')) - Number(first.startsWith('192.168.')))

  const host = candidates[0]
  if (!host) {
    console.warn('No LAN address found, the join link will point at localhost')
    return `http://localhost:${port}`
  }
  return `http://${host}:${port}`
}
