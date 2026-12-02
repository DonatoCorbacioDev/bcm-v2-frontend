import React from 'react';
import { render, screen } from '@testing-library/react';
import { Home } from 'lucide-react';
import { NavLink } from '@/components/layout/NavLink';

const home = { label: 'Home', href: '/dashboard', icon: Home };

describe('NavLink', () => {
  it('shows its name by default, and the count of things to do when there are any', () => {
    render(<NavLink item={home} isActive count={3} />);

    const link = screen.getByRole('link', { name: /Home/ });
    expect(link).toHaveAttribute('aria-current', 'page');
    expect(link).not.toHaveAttribute('title');
    expect(link).toHaveTextContent('3 da fare');
  });

  it('in the narrow sidebar, keeps the name as a tooltip and shows no count of zero', () => {
    render(<NavLink item={home} isActive={false} collapsed count={0} />);

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('title', 'Home');
    expect(link).not.toHaveAttribute('aria-current');
    expect(link).not.toHaveTextContent('da fare');
  });

  it('in the narrow sidebar puts the count on the icon', () => {
    render(<NavLink item={home} isActive collapsed count={2} />);
    expect(screen.getByText('2').className).toContain('absolute');
  });
});
