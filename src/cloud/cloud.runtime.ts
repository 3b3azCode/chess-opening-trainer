/**
 * Resolves the cloud ports once. In guest mode (no or invalid config) it never loads the Supabase
 * library: the client and adapters are dynamic imports, split into their own chunk.
 * Tests replace the ports with fakes through setCloudPortsForTests.
 */
import type { CloudPorts } from './auth.port'
import { cloudConfig } from './cloud.config'

let pending: Promise<CloudPorts | null> | null = null

export function loadCloudPorts(): Promise<CloudPorts | null> {
  if (pending !== null) return pending
  pending = cloudConfig.ok
    ? Promise.all([import('./supabase.client'), import('./supabase.adapters')])
        .then(([clientModule, adapters]) => {
          const client = clientModule.getSupabase()
          return client === null ? null : adapters.supabasePorts(client)
        })
        .catch(() => null)
    : Promise.resolve(null)
  return pending
}

/** TEST ONLY: use these ports (null = guest mode) instead of Supabase. */
export function setCloudPortsForTests(ports: CloudPorts | null): void {
  pending = Promise.resolve(ports)
}
