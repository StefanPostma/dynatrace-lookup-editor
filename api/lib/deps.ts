import { lookupDataClient } from '@dynatrace-sdk/client-resource-store';
import { fileInfo, listFileInfos, listFiles, loadLookup, testPattern, uploadTable } from './grail';
import { readMeta, writeMeta } from './meta';
import type { SaveDeps } from './saveFlow';

/** The real platform dependencies shared by all app functions. */
export function platformDeps(): SaveDeps {
  return {
    grail: { fileInfo, loadLookup, listFileInfos, listFiles, testPattern, uploadTable },
    meta: { readMeta, writeMeta },
    deleteFile: async (filePath) => {
      await lookupDataClient.delete({ body: { filePath } });
    },
    now: () => new Date(),
  };
}
