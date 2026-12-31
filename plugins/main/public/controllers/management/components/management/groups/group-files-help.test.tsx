import '@testing-library/jest-dom';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { GroupFilesHelp } from './group-files-help';

jest.mock('../../../../../../common/services/web_documentation', () => ({
  webDocumentationLink: (path: string) => `https://docs.example/${path}`,
}));

describe('GroupFilesHelp', () => {
  it('tells the folder of the group and links how to add a policy to it', () => {
    const { container } = render(<GroupFilesHelp groupName='web-servers' />);

    expect(container).toHaveTextContent(
      '/etc/wazuh-manager/shared/web-servers',
    );
    expect(container).toHaveTextContent('agent.conf');
    const link = screen.getByRole('link', { name: /add a policy to a group/ });
    expect(link).toHaveAttribute(
      'href',
      'https://docs.example/user-manual/capabilities/sec-config-assessment/how-to-configure.html#managing-sca-policies-using-centralized-configuration',
    );
    expect(link).toHaveAttribute('target', '_blank');
  });
});
