import { assertCompleteResult } from '../complete';

describe('assertCompleteResult', () => {
  it('passes with INFO notifications and matching count', () => {
    expect(() => assertCompleteResult(3, [{ severity: 'INFO', notificationType: 'LIMIT_ADDED' }], 3)).not.toThrow();
  });
  it('passes with no notifications and unknown expected count', () => {
    expect(() => assertCompleteResult(3, undefined, null)).not.toThrow();
  });
  it('throws on WARN', () => {
    expect(() => assertCompleteResult(3, [{ severity: 'WARN', notificationType: 'RESULT_TRUNCATED', message: 'cut' }], 3)).toThrow(/RESULT_TRUNCATED/);
  });
  it('throws on ERROR', () => {
    expect(() => assertCompleteResult(3, [{ severity: 'ERROR' }], null)).toThrow(/ERROR/);
  });
  it('throws on count mismatch', () => {
    expect(() => assertCompleteResult(2, [], 3)).toThrow(/received 2.*expected 3/);
  });
});
