// The server API fields are snake_case
/* eslint-disable camelcase */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { WzRequest } from '../../../../../react-services/wz-request';
import { ObsoleteBadge } from './obsolete-badge';
import { ObsoleteCallout } from './obsolete-callout';

jest.mock('../../../../../react-services/wz-request', () => ({
  WzRequest: { apiReq: jest.fn() },
}));

const apiReq = WzRequest.apiReq as jest.Mock;

const POWERSHELL = {
  id: 'attack-pattern--new',
  external_id: 'T1059.001',
  name: 'PowerShell',
};

describe('ObsoleteBadge', () => {
  it('marks a revoked and a deprecated object', () => {
    const { rerender } = render(
      <ObsoleteBadge item={{ revoked_by: 'attack-pattern--new' }} />,
    );
    expect(screen.getByText('Revoked')).toBeTruthy();

    rerender(<ObsoleteBadge item={{ deprecated: 1 }} />);
    expect(screen.getByText('Deprecated')).toBeTruthy();
  });

  it('renders nothing for a current object', () => {
    const { container } = render(
      <ObsoleteBadge item={{ deprecated: 0, revoked_by: null }} />,
    );
    expect(container.innerHTML).toBe('');
  });
});

describe('ObsoleteCallout', () => {
  beforeEach(() => apiReq.mockReset());

  it('renders nothing for a current object', () => {
    const { container } = render(
      <ObsoleteCallout
        item={{ id: 'attack-pattern--1', deprecated: 0 }}
        onSelectReplacement={jest.fn()}
      />,
    );
    expect(container.innerHTML).toBe('');
    expect(apiReq).not.toHaveBeenCalled();
  });

  it('says that a deprecated object has no replacement', () => {
    render(
      <ObsoleteCallout
        item={{ id: 'course-of-action--1', deprecated: 1 }}
        onSelectReplacement={jest.fn()}
      />,
    );
    expect(
      screen.getByText(
        'This mitigation is deprecated in MITRE ATT&CK. It is no longer maintained and has no replacement.',
      ),
    ).toBeTruthy();
    expect(apiReq).not.toHaveBeenCalled();
  });

  it('links the object that replaces a revoked one', async () => {
    apiReq.mockResolvedValue({
      data: { data: { affected_items: [POWERSHELL] } },
    });
    const onSelectReplacement = jest.fn();
    render(
      <ObsoleteCallout
        item={{
          id: 'attack-pattern--old',
          deprecated: 0,
          revoked_by: 'attack-pattern--new',
        }}
        onSelectReplacement={onSelectReplacement}
      />,
    );

    expect(
      screen.getByText('This technique is revoked in MITRE ATT&CK.'),
    ).toBeTruthy();
    fireEvent.click(await screen.findByText('T1059.001'));
    expect(onSelectReplacement).toHaveBeenCalledWith({
      resource: 'techniques',
      item: POWERSHELL,
    });
  });

  it('says when the replacement cannot be loaded', async () => {
    apiReq.mockRejectedValue(new Error('Request failed'));
    render(
      <ObsoleteCallout
        item={{ id: 'intrusion-set--old', revoked_by: 'intrusion-set--new' }}
        onSelectReplacement={jest.fn()}
      />,
    );

    expect(
      screen.getByText('This group is revoked in MITRE ATT&CK.'),
    ).toBeTruthy();
    expect(
      await screen.findByText(
        'The object that replaces it could not be loaded.',
      ),
    ).toBeTruthy();
  });
});
