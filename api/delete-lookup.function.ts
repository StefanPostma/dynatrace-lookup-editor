import type { SaveResult } from '../shared/types';
import { platformDeps } from './lib/deps';
import { deleteFlow, type DeleteRequest } from './lib/lifecycle';

export default async function (payload: DeleteRequest): Promise<SaveResult> {
  return deleteFlow(payload, platformDeps());
}
