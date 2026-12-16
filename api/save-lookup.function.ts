import type { SaveRequest, SaveResult } from '../shared/types';
import { platformDeps } from './lib/deps';
import { saveFlow } from './lib/saveFlow';

export default async function (payload: SaveRequest): Promise<SaveResult> {
  return saveFlow(payload, platformDeps());
}
