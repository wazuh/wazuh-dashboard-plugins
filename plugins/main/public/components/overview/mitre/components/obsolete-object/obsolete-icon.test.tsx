// The server API fields are snake_case
/* eslint-disable camelcase */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { ObsoleteIcon } from './obsolete-icon';
import { ObsoleteLegend } from './obsolete-legend';

const bySubj = (subj: string) =>
  document.querySelector(`[data-test-subj="${subj}"]`);

describe('ObsoleteIcon', () => {
  it('marks a revoked object, which wins over being deprecated', () => {
    render(
      <ObsoleteIcon
        item={{ deprecated: 1, revoked_by: 'attack-pattern--new' }}
      />,
    );
    expect(
      bySubj('mitreObsoleteIcon-revoked')
        ?.querySelector('[aria-label]')
        ?.getAttribute('aria-label'),
    ).toBe('Revoked');
  });

  it('marks a deprecated object', () => {
    render(<ObsoleteIcon item={{ deprecated: 1, revoked_by: null }} />);
    expect(
      bySubj('mitreObsoleteIcon-deprecated')
        ?.querySelector('[aria-label]')
        ?.getAttribute('aria-label'),
    ).toBe('Deprecated');
  });

  it('renders nothing for a current object', () => {
    const { container } = render(
      <ObsoleteIcon item={{ deprecated: 0, revoked_by: null }} />,
    );
    expect(container.innerHTML).toBe('');
  });
});

describe('ObsoleteLegend', () => {
  it('explains each given status once, deprecated first', () => {
    render(<ObsoleteLegend statuses={['revoked', 'deprecated', 'revoked']} />);
    const items = screen.getAllByRole('listitem');
    expect(items.map(item => item.textContent?.trim())).toEqual([
      'Deprecated: no longer maintained, with no replacement',
      'Revoked: replaced by another one',
    ]);
  });

  it('lists only the statuses on screen', () => {
    render(<ObsoleteLegend statuses={['revoked']} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('Revoked: replaced by another one')).toBeTruthy();
  });

  it('renders nothing without statuses', () => {
    const { container } = render(<ObsoleteLegend statuses={[]} />);
    expect(container.innerHTML).toBe('');
  });
});
