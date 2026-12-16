import { platformDeps } from './lib/deps';
import { cleanupFlow, type CleanupResult } from './lib/lifecycle';

export default async function (): Promise<CleanupResult> {
  return cleanupFlow(platformDeps());
}
