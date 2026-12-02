import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { post: jest.fn() },
  refreshAccessToken: jest.fn(),
}));

const mockClearAuth = jest.fn();
jest.mock('@/store/authStore', () => ({
  useAuthStore: { getState: () => ({ clearAuth: mockClearAuth }) },
}));

import api, { refreshAccessToken } from '@/lib/api';
import { IdleSessionGuard } from '@/components/auth/IdleSessionGuard';

const post = api.post as jest.Mock;
const refresh = refreshAccessToken as jest.Mock;
const MINUTE = 60_000;

/** Lets the guard's 15-second check run as often as that much time holds. */
function wait(ms: number) {
  act(() => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-12-02T09:00:00Z'));
  jest.clearAllMocks();
  localStorage.clear();
  post.mockResolvedValue({});
  refresh.mockResolvedValue('test-access-token');
  // Navigating is not implemented in jsdom; the guard's other effects are what these tests check.
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('IdleSessionGuard', () => {
  it('says nothing while the user is active', () => {
    render(<IdleSessionGuard />);
    wait(27 * MINUTE);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('warns two minutes before the end, with the time left', () => {
    render(<IdleSessionGuard />);
    wait(28 * MINUTE);

    expect(screen.getByRole('dialog', { name: 'Sei ancora qui?' })).toBeInTheDocument();
    expect(screen.getByText(/Uscita automatica tra\s*2:00/)).toBeInTheDocument();
  });

  it('keeps the session when the user chooses to stay', () => {
    render(<IdleSessionGuard />);
    wait(28 * MINUTE);
    refresh.mockClear();

    fireEvent.click(screen.getByRole('button', { name: 'Resta collegato' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('bcm-last-activity')).toBe(String(Date.now()));
    wait(3 * MINUTE);
    expect(post).not.toHaveBeenCalled();
  });

  it('stays signed in on screen even when the renewal behind "Resta collegato" fails', async () => {
    render(<IdleSessionGuard />);
    wait(28 * MINUTE);
    refresh.mockRejectedValue(new Error('401'));

    fireEvent.click(screen.getByRole('button', { name: 'Resta collegato' }));
    await act(async () => undefined);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
  });

  it('keeps the session too when the warning is closed with Escape', () => {
    render(<IdleSessionGuard />);
    wait(28 * MINUTE);

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    wait(3 * MINUTE);
    expect(post).not.toHaveBeenCalled();
  });

  it('signs out after 30 minutes without input', async () => {
    render(<IdleSessionGuard />);
    wait(30 * MINUTE);
    await act(async () => undefined);

    expect(post).toHaveBeenCalledWith('/auth/logout');
    expect(mockClearAuth).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Once only: the checks stop with the session.
    wait(5 * MINUTE);
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('signs out here even if the server cannot be told', async () => {
    post.mockRejectedValue(new Error('Network Error'));
    render(<IdleSessionGuard />);
    wait(30 * MINUTE);
    await act(async () => undefined);

    expect(mockClearAuth).toHaveBeenCalledTimes(1);
  });

  it('counts a key, a click or a scroll as activity, at most every five seconds', () => {
    render(<IdleSessionGuard />);
    wait(20 * MINUTE);
    fireEvent.keyDown(globalThis.window);
    const firstAt = Date.now();
    wait(2_000);
    fireEvent.scroll(globalThis.window);

    expect(localStorage.getItem('bcm-last-activity')).toBe(String(firstAt));
    wait(27 * MINUTE);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('counts the activity of another tab', () => {
    render(<IdleSessionGuard />);
    wait(25 * MINUTE);
    localStorage.setItem('bcm-last-activity', String(Date.now()));

    wait(5 * MINUTE);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('renews the session every ten minutes while the user is active', () => {
    render(<IdleSessionGuard />);
    wait(9 * MINUTE);
    fireEvent.mouseDown(globalThis.window);
    expect(refresh).not.toHaveBeenCalled();

    wait(MINUTE);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('ignores a failed renewal: lib/api.ts signs out on it', async () => {
    refresh.mockRejectedValue(new Error('401'));
    render(<IdleSessionGuard />);
    wait(10 * MINUTE);
    await act(async () => undefined);

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(mockClearAuth).not.toHaveBeenCalled();
  });

  it('stops listening once unmounted', () => {
    const { unmount } = render(<IdleSessionGuard />);
    unmount();
    wait(31 * MINUTE);

    expect(post).not.toHaveBeenCalled();
  });
});
