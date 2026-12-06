import { AxiosError, AxiosHeaders } from 'axios';
import { retryOnce } from '@/providers/ReactQueryProvider';
import { isUuid } from '@/lib/ids';

const withStatus = (status: number) =>
  new AxiosError('failed', 'ERR', undefined, undefined, {
    status, statusText: '', data: {}, headers: {}, config: { headers: new AxiosHeaders() },
  });

describe('retryOnce', () => {
  it('never asks again for an answer that will not change', () => {
    for (const status of [400, 401, 403, 404, 409, 422]) {
      expect(retryOnce(0, withStatus(status))).toBe(false);
    }
  });

  it('retries once a failure that may pass', () => {
    for (const error of [withStatus(500), withStatus(503), withStatus(408), withStatus(429), new Error('network')]) {
      expect(retryOnce(0, error)).toBe(true);
      expect(retryOnce(1, error)).toBe(false);
    }
  });
});

describe('isUuid', () => {
  it('accepts the ids the API gives out and nothing else', () => {
    expect(isUuid('9b4cebe5-f12b-11f1-9668-be3e8b8fe13e')).toBe(true);
    expect(isUuid('9B4CEBE5-F12B-11F1-9668-BE3E8B8FE13E')).toBe(true);
    expect(isUuid('not-a-contract')).toBe(false);
    expect(isUuid('9b4cebe5-f12b-11f1-9668-be3e8b8fe13e-x')).toBe(false);
    expect(isUuid('')).toBe(false);
  });
});
