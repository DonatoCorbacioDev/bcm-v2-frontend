import { AxiosError, AxiosHeaders } from 'axios';
import { conflictMessage } from '@/lib/conflictMessage';

const answer = (status: number, data?: unknown) => {
  const headers = new AxiosHeaders();
  return new AxiosError('x', 'ERR', { headers }, null, { status, statusText: '', headers: {}, config: { headers }, data });
};

describe('conflictMessage', () => {
  it("gives the server's own sentence for a 409, and nothing for an empty one or any other error", () => {
    expect(conflictMessage(answer(409, { message: 'Modificato da un altro utente' }))).toBe('Modificato da un altro utente');
    expect(conflictMessage(answer(409, { message: '' }))).toBeUndefined();
    expect(conflictMessage(answer(409))).toBeUndefined();
    expect(conflictMessage(answer(400, { message: 'no' }))).toBeUndefined();
    expect(conflictMessage(new Error('network'))).toBeUndefined();
    expect(conflictMessage(new AxiosError('Network Error', 'ERR_NETWORK'))).toBeUndefined();
  });
});
