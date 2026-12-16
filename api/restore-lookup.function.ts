import type { SaveResult } from '../shared/types';
import { platformDeps } from './lib/deps';
import { restoreFlow, type RestoreRequest } from './lib/lifecycle';

export default async function (payload: RestoreRequest): Promise<SaveResult> {
  return restoreFlow(payload, platformDeps());
}
