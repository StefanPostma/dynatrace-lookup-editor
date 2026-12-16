import { ClientRequestError } from '@dynatrace-sdk/shared-errors';
import { fileInfoFromRecord, isNoFilePermissionError, isUnknownFileError } from '../query';

describe('fileInfoFromRecord', () => {
  it('maps dt.system.files fields and parses records sent as string', () => {
    expect(
      fileInfoFromRecord({ name: '/lookups/a/b', display_name: 'B', description: null, lookup_field: 'k', records: '42' }),
    ).toEqual({ path: '/lookups/a/b', displayName: 'B', description: null, lookupField: 'k', records: 42 });
  });

  it('missing or empty values become null', () => {
    expect(fileInfoFromRecord({ name: '/lookups/a/c', records: '' })).toEqual({
      path: '/lookups/a/c',
      displayName: null,
      description: null,
      lookupField: null,
      records: null,
    });
  });
});

describe('isUnknownFileError', () => {
  const err = (status: number, message: string, errorType?: string) =>
    new ClientRequestError(
      'ErrorEnvelopeError',
      { status } as never,
      { error: { code: status, message, details: errorType ? { errorType } : undefined } },
      message,
    );

  it('detects UNKNOWN_TABULAR_FILE by message or errorType', () => {
    expect(isUnknownFileError(err(400, 'UNKNOWN_TABULAR_FILE'))).toBe(true);
    expect(isUnknownFileError(err(400, 'x', 'UNKNOWN_TABULAR_FILE'))).toBe(true);
  });

  it('rejects other errors', () => {
    expect(isUnknownFileError(err(400, 'SYNTAX_ERROR'))).toBe(false);
    expect(isUnknownFileError(err(500, 'UNKNOWN_TABULAR_FILE'))).toBe(false);
    expect(isUnknownFileError(new Error('UNKNOWN_TABULAR_FILE'))).toBe(false);
  });
});

describe('isNoFilePermissionError', () => {
  const err = (status: number, message: string, errorType?: string) =>
    new ClientRequestError(
      'ErrorEnvelopeError',
      { status } as never,
      { error: { code: status, message, details: errorType ? { errorType } : undefined } },
      message,
    );

  it('detects NO_PERMISSIONS_FOR_TABULAR_FILE by message or errorType, whatever the status', () => {
    expect(isNoFilePermissionError(err(400, 'x', 'NO_PERMISSIONS_FOR_TABULAR_FILE'))).toBe(true);
    expect(isNoFilePermissionError(err(403, 'NO_PERMISSIONS_FOR_TABULAR_FILE'))).toBe(true);
  });

  it('rejects other errors', () => {
    expect(isNoFilePermissionError(err(400, 'UNKNOWN_TABULAR_FILE'))).toBe(false);
    expect(isNoFilePermissionError(new Error('NO_PERMISSIONS_FOR_TABULAR_FILE'))).toBe(false);
  });
});
