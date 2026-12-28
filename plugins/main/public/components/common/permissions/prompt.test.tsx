import React from 'react';
import { render, screen } from '@testing-library/react';
import { WzEmptyPromptNoPermissions } from './prompt';

describe('WzEmptyPromptNoPermissions', () => {
  it('says the account may have no Wazuh role and where it is assigned', () => {
    render(<WzEmptyPromptNoPermissions permissions={['agent:read']} />);

    expect(
      screen.getByText(
        /may have no Wazuh role.*Server management > API access control > Roles mapping/,
      ),
    ).toBeTruthy();
  });
});
