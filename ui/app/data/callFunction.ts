import { functions } from '@dynatrace-sdk/app-utils';

/** Calls an app function (api/<name>.function.ts) with a JSON payload and returns its JSON response. */
export async function callFunction<TReq, TRes>(name: string, data: TReq): Promise<TRes> {
  const response = await functions.call(name, { data });
  return (await response.json()) as TRes;
}
