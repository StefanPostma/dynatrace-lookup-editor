import { platformDeps } from './lib/deps';
import { cleanupFlow, type CleanupRequest, type CleanupResult } from './lib/lifecycle';

export default async function (payload?: CleanupRequest): Promise<CleanupResult> {
  return cleanupFlow(payload, platformDeps());
}
