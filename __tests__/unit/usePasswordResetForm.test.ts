import { renderHook, act, waitFor } from '@testing-library/react';
import { usePasswordResetForm } from '@/hooks/usePasswordResetForm';

function fakeSubmitEvent() {
  return { preventDefault: jest.fn() } as unknown as React.SubmitEvent<HTMLFormElement>;
}

describe('usePasswordResetForm', () => {
  it('rejects a password shorter than 8 characters without calling onSubmit', async () => {
    const onSubmit = jest.fn();
    const { result } = renderHook(() =>
      usePasswordResetForm({ onSubmit, submitErrorMessage: 'boom' })
    );

    act(() => result.current.setPassword('short'));
    act(() => result.current.setConfirm('short'));
    await act(async () => result.current.handleSubmit(fakeSubmitEvent()));

    expect(result.current.error).toBe('La password deve contenere almeno 8 caratteri');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects mismatched passwords without calling onSubmit', async () => {
    const onSubmit = jest.fn();
    const { result } = renderHook(() =>
      usePasswordResetForm({ onSubmit, submitErrorMessage: 'boom' })
    );

    act(() => result.current.setPassword('longenough1'));
    act(() => result.current.setConfirm('longenough2'));
    await act(async () => result.current.handleSubmit(fakeSubmitEvent()));

    expect(result.current.error).toBe('Le password non coincidono.');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('calls onSubmit with the password and clears loading on success', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() =>
      usePasswordResetForm({ onSubmit, submitErrorMessage: 'boom' })
    );

    act(() => result.current.setPassword('longenough1'));
    act(() => result.current.setConfirm('longenough1'));
    await act(async () => result.current.handleSubmit(fakeSubmitEvent()));

    expect(onSubmit).toHaveBeenCalledWith('longenough1');
    expect(result.current.error).toBe('');
    expect(result.current.isLoading).toBe(false);
  });

  it('sets the submit error message and clears loading when onSubmit rejects', async () => {
    const onSubmit = jest.fn().mockRejectedValue(new Error('network error'));
    const { result } = renderHook(() =>
      usePasswordResetForm({ onSubmit, submitErrorMessage: 'Link non valido.' })
    );

    act(() => result.current.setPassword('longenough1'));
    act(() => result.current.setConfirm('longenough1'));
    await act(async () => result.current.handleSubmit(fakeSubmitEvent()));

    expect(result.current.error).toBe('Link non valido.');
    expect(result.current.isLoading).toBe(false);
  });

  it('is in a loading state while onSubmit is pending', async () => {
    let resolveSubmit!: () => void;
    const onSubmit = jest.fn(() => new Promise<void>((resolve) => { resolveSubmit = resolve; }));
    const { result } = renderHook(() =>
      usePasswordResetForm({ onSubmit, submitErrorMessage: 'boom' })
    );

    act(() => result.current.setPassword('longenough1'));
    act(() => result.current.setConfirm('longenough1'));

    let submitPromise!: Promise<void>;
    act(() => {
      submitPromise = result.current.handleSubmit(fakeSubmitEvent());
    });
    await waitFor(() => expect(result.current.isLoading).toBe(true));

    resolveSubmit();
    await act(async () => submitPromise);
    expect(result.current.isLoading).toBe(false);
  });

  it('clears a previous error when a new submit attempt starts', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() =>
      usePasswordResetForm({ onSubmit, submitErrorMessage: 'boom' })
    );

    act(() => result.current.setPassword('short'));
    act(() => result.current.setConfirm('short'));
    await act(async () => result.current.handleSubmit(fakeSubmitEvent()));
    expect(result.current.error).not.toBe('');

    act(() => result.current.setPassword('longenough1'));
    act(() => result.current.setConfirm('longenough1'));
    await act(async () => result.current.handleSubmit(fakeSubmitEvent()));

    expect(result.current.error).toBe('');
  });
});

describe('usePasswordResetForm: why the server refused', () => {
  const { AxiosError } = jest.requireActual('axios');
  const refused = (message: string) =>
    new AxiosError('Bad Request', '400', undefined, undefined, { status: 400, data: { message } } as never);
  const submitWith = async (error: unknown) => {
    const { result } = renderHook(() =>
      usePasswordResetForm({ onSubmit: jest.fn().mockRejectedValue(error), submitErrorMessage: 'Link non valido o scaduto.' }),
    );
    act(() => result.current.setPassword('lunga-abbastanza'));
    act(() => result.current.setConfirm('lunga-abbastanza'));
    await act(async () => result.current.handleSubmit(fakeSubmitEvent()));
    return result.current.error;
  };

  it("says the server's reason when it is about the password, not that the link is broken", async () => {
    expect(await submitWith(refused('Questa password compare in violazioni di dati già note: scegline un\'altra')))
      .toBe("Questa password compare in violazioni di dati già note: scegline un'altra");
  });

  it('keeps the page message when the link itself is the problem', async () => {
    expect(await submitWith(refused('Token di invito già usato o scaduto'))).toBe('Link non valido o scaduto.');
    expect(await submitWith(new Error('network'))).toBe('Link non valido o scaduto.');
  });

  it('a refusal that never got an answer (no network) keeps the page message', async () => {
    expect(await submitWith(new AxiosError('Network Error', 'ERR_NETWORK'))).toBe('Link non valido o scaduto.');
  });

  it('a server error is about the link as far as the user can tell', async () => {
    const serverError = new AxiosError('Error', '500', undefined, undefined, { status: 500, data: { message: 'Errore interno' } } as never);
    expect(await submitWith(serverError)).toBe('Link non valido o scaduto.');
  });
});
