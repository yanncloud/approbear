import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FeedbackPanel } from './FeedbackPanel';

describe('FeedbackPanel', () => {
  it('renders feedback and expands tips', () => {
    render(
      <FeedbackPanel
        score={0.8}
        feedback="Solide Antwort mit guter Struktur."
        tips={['Achte auf die Zusammenfassung am Ende.']}
        type="success"
      />,
    );

    expect(screen.getByText('Solide Antwort mit guter Struktur.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Tipps zur Verbesserung/i }));

    expect(screen.getByText('Achte auf die Zusammenfassung am Ende.')).toBeTruthy();
  });
});
