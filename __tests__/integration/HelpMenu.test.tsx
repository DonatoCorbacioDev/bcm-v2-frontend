import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mockPathname = jest.fn();
jest.mock('next/navigation', () => ({ usePathname: () => mockPathname() }));

import { HelpMenu } from '@/components/layout/HelpMenu';

describe('HelpMenu', () => {
  beforeEach(() => mockPathname.mockReturnValue('/contracts'));

  it('shows "Aiuto" as text in the open sidebar, and the feedback link says the page it came from', async () => {
    render(<HelpMenu />);

    const trigger = screen.getByRole('button', { name: 'Aiuto' });
    expect(trigger).toHaveTextContent('Aiuto');
    expect(trigger).not.toHaveAttribute('title');

    await userEvent.click(trigger);
    expect(screen.getByRole('menuitem', { name: 'Dai un parere' }).getAttribute('href')).toContain('contracts');
  });

  it('in the narrow sidebar keeps only the icon, named for screen readers and as a tooltip', () => {
    render(<HelpMenu collapsed />);

    const trigger = screen.getByRole('button', { name: 'Aiuto' });
    expect(trigger).toHaveAttribute('title', 'Aiuto');
    expect(trigger).not.toHaveTextContent('Aiuto');
  });

  it('without a known path, the feedback link points from the home', async () => {
    mockPathname.mockReturnValue(null);
    const onNavigate = jest.fn();
    render(<HelpMenu onNavigate={onNavigate} />);

    await userEvent.click(screen.getByRole('button', { name: 'Aiuto' }));
    const feedback = screen.getByRole('menuitem', { name: 'Dai un parere' });
    expect(decodeURIComponent(feedback.getAttribute('href') ?? '')).toContain('Pagina: /\n');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Privacy' }));
    expect(onNavigate).toHaveBeenCalled();
  });
});
