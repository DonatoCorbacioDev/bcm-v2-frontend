import React from 'react';
import { render, screen } from '@testing-library/react';
import DataPrivacyCard from '@/components/profile/DataPrivacyCard';

describe('DataPrivacyCard', () => {
  it('links to the full privacy policy', () => {
    render(<DataPrivacyCard isAdmin={false} />);

    expect(screen.getByRole('link', { name: /informativa privacy completa/i }))
      .toHaveAttribute('href', '/privacy');
  });

  it('sends an administrator to the organization page, where export and closing really happen', () => {
    render(<DataPrivacyCard isAdmin />);

    expect(screen.getByRole('link', { name: 'Esporta i dati' })).toHaveAttribute('href', '/organization#esportazione');
    expect(screen.getByRole('link', { name: 'Cancella organizzazione' })).toHaveAttribute('href', '/organization#cancellazione');
    expect(screen.queryByText(/gestite manualmente/)).not.toBeInTheDocument();
  });

  it('tells anyone else to ask their administrator, with BCM as the fallback address', () => {
    render(<DataPrivacyCard isAdmin={false} />);

    expect(screen.getByText(/chiedi all'amministratore della tua organizzazione/)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'donatocorbacio92@gmail.com' });
    expect(link.getAttribute('href')).toContain(encodeURIComponent('Richiesta sui miei dati - BCM'));
    expect(screen.queryByRole('link', { name: 'Esporta i dati' })).not.toBeInTheDocument();
  });
});
