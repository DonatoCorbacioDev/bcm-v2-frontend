import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { ProjectSection } from '@/components/landing/ProjectSection';
import { HowItsBuiltCode } from '@/components/landing/HowItsBuilt';
import { PROJECT_COPY } from '@/components/landing/copy';

/** The homepage says what BCM is today: a demo project, not on sale. */
describe('ProjectSection', () => {
  it('presents BCM as a demo project, with the demo, how it is built and whom to write to', () => {
    render(<ProjectSection />);

    const section = screen.getByRole('heading', { level: 2, name: 'Un progetto dimostrativo' }).closest('section')!;
    expect(section).toHaveAttribute('id', 'progetto');
    expect(within(section).getByRole('link', { name: 'Prova la demo' })).toHaveAttribute('href', '/demo');
    expect(within(section).getByRole('link', { name: 'Come è fatto' })).toHaveAttribute('href', '/come-e-fatto');
    expect(within(section).getByRole('link', { name: 'dc@donatocorbacio.dev' })).toHaveAttribute('href', 'mailto:dc@donatocorbacio.dev');
    expect(within(section).getByRole('link', { name: 'portfolio' })).toHaveAttribute('href', 'https://donatocorbacio.dev');
    expect(within(section).getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('href', 'https://www.linkedin.com/in/donato-corbacio');
    expect(within(section).getByText(/cerco un ruolo da sviluppatore Java\/Spring Boot/)).toBeInTheDocument();
    expect(within(section).getByRole('heading', { level: 3, name: 'Cosa ho sviluppato' })).toBeInTheDocument();
    expect(within(section).getByRole('heading', { level: 3, name: 'La demo è condivisa' })).toBeInTheDocument();
  });

  it('says the same in English, point for point, with no price anywhere', () => {
    const { container } = render(<ProjectSection locale="en" />);

    expect(screen.getByRole('heading', { level: 2, name: 'A demo project' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: "How it's built" })).toHaveAttribute('href', '/en/how-its-built');
    expect(PROJECT_COPY.en.points).toHaveLength(PROJECT_COPY.it.points.length);
    expect(container.textContent).not.toMatch(/€|Pro\b|free/i);
  });
});

describe('HowItsBuiltCode', () => {
  it('links the three public repositories, in Italian and in English', () => {
    const { unmount } = render(<HowItsBuiltCode />);
    expect(screen.getByRole('link', { name: 'il backend' })).toHaveAttribute('href', 'https://github.com/DonatoCorbacioDev/bcm-v2-backend');
    expect(screen.getByRole('link', { name: 'il frontend' })).toHaveAttribute('href', 'https://github.com/DonatoCorbacioDev/bcm-v2-frontend');
    expect(screen.getByRole('link', { name: 'il servizio di machine learning' })).toHaveAttribute('href', 'https://github.com/DonatoCorbacioDev/bcm-v2-ml');
    expect(screen.getByText(/Il codice è pubblico su GitHub/)).toHaveTextContent('il backend, il frontend e il servizio di machine learning.');
    unmount();

    render(<HowItsBuiltCode locale="en" />);
    expect(screen.getByText(/The code is public on GitHub/)).toHaveTextContent('the backend, the frontend and the machine learning service.');
  });
});
