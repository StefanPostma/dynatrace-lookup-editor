import { platformDeps } from './lib/deps';
import { listBackupsFlow, type ListBackupsResult } from './lib/lifecycle';

export default async function (payload?: { path?: string }): Promise<ListBackupsResult> {
  return listBackupsFlow(payload, platformDeps());
}
