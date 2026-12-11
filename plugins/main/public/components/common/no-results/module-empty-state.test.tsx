import '@testing-library/jest-dom';
import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { PinnedAgentManager } from '../../wz-agent-selector/wz-agent-selector-service';
import { getWzCurrentAppID } from '../../../kibana-services';
import { ModuleEmptyState, ModuleEmptyStateList } from './module-empty-state';

jest.mock('../../../../common/services/web_documentation', () => ({
  webDocumentationLink: (path: string) => `https://docs.example/${path}`,
}));
jest.mock('../../../kibana-services', () => ({
  ...jest.requireActual('../../../kibana-services'),
  getWzCurrentAppID: jest.fn(),
}));
jest.mock('../../wz-agent-selector/wz-agent-selector-service', () => ({
  PinnedAgentManager: jest.fn(),
}));

describe('ModuleEmptyState', () => {
  it('renders the title, the explanation and the test id of the module', () => {
    render(
      <ModuleEmptyState testSubj='Some' title='Nothing here'>
        <p>Why it is empty.</p>
      </ModuleEmptyState>,
    );

    expect(screen.getByRole('heading', { name: 'Nothing here' })).toBeVisible();
    expect(screen.getByText('Why it is empty.')).toBeVisible();
    expect(
      document.querySelector('[data-test-subj="wzSomeEmptyState"]'),
    ).toBeInTheDocument();
  });

  it('shows what to try under the title, then the actions, then why it is empty', () => {
    render(
      <ModuleEmptyState
        testSubj='Some'
        title='Nothing here'
        hint='Try changing the search.'
        actions={[<button key='a'>Module action</button>]}
      >
        <p>Why it is empty.</p>
      </ModuleEmptyState>,
    );

    const title = screen.getByRole('heading', { name: 'Nothing here' });
    const hint = screen.getByText('Try changing the search.');
    const action = screen.getByRole('button', { name: 'Module action' });
    const explanation = screen.getByText('Why it is empty.');
    expect(title.compareDocumentPosition(hint)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(hint.compareDocumentPosition(action)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(action.compareDocumentPosition(explanation)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('offers to unpin the agent only when asked, before the module actions', () => {
    const onUnpinAgent = jest.fn();
    render(
      <ModuleEmptyState
        testSubj='Some'
        title='Nothing here'
        onUnpinAgent={onUnpinAgent}
        actions={[<button key='a'>Module action</button>]}
      />,
    );

    const buttons = screen.getAllByRole('button').map(b => b.textContent);
    expect(buttons).toEqual(['Unpin agent', 'Module action']);
    fireEvent.click(screen.getByRole('button', { name: 'Unpin agent' }));
    expect(onUnpinAgent).toHaveBeenCalledTimes(1);
    expect(
      document.querySelector('[data-test-subj="wzSomeEmptyStateUnpin"]'),
    ).toBeInTheDocument();
  });

  it('has no buttons without an agent or actions', () => {
    render(<ModuleEmptyState testSubj='Some' title='Nothing here' />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('links the documentation page as the last link', () => {
    render(
      <ModuleEmptyState
        testSubj='Some'
        title='Nothing here'
        docs={{
          path: 'some/page.html',
          label: 'Learn more',
          testSubj: 'guide',
        }}
      />,
    );

    expect(screen.getByRole('link', { name: /Learn more/ })).toHaveAttribute(
      'href',
      'https://docs.example/some/page.html',
    );
    expect(
      document.querySelector('[data-test-subj="guide"]'),
    ).toBeInTheDocument();
  });

  describe('with a pinned agent in the store', () => {
    const renderWithStore = (currentAgentData: { id?: string }) =>
      render(
        <Provider
          store={createStore(() => ({
            appStateReducers: { currentAgentData },
          }))}
        >
          <ModuleEmptyState testSubj='Some' title='Nothing here' />
        </Provider>,
      );

    it('offers to unpin it and unpins it on click', () => {
      const unPinAgent = jest.fn();
      (PinnedAgentManager as jest.Mock).mockImplementation(() => ({
        unPinAgent,
      }));
      renderWithStore({ id: '001' });

      fireEvent.click(screen.getByRole('button', { name: 'Unpin agent' }));

      expect(unPinAgent).toHaveBeenCalledTimes(1);
    });

    it('does not offer it when allowUnpinAgent is false', () => {
      render(
        <Provider
          store={createStore(() => ({
            appStateReducers: { currentAgentData: { id: '001' } },
          }))}
        >
          <ModuleEmptyState
            testSubj='Some'
            title='Nothing here'
            allowUnpinAgent={false}
            onUnpinAgent={jest.fn()}
          />
        </Provider>,
      );

      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('does not offer it when no agent is pinned', () => {
      renderWithStore({});

      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });
  });

  it('links the documentation of the current module by default', () => {
    (getWzCurrentAppID as jest.Mock).mockReturnValue(
      'file-integrity-monitoring',
    );
    render(<ModuleEmptyState testSubj='Some' title='Nothing here' />);

    const link = screen.getByRole('link', { name: /in the documentation/ });
    expect(link).toHaveAttribute(
      'href',
      expect.stringContaining('file-integrity'),
    );
    expect(link).toHaveAttribute('data-test-subj', 'wzSomeEmptyStateDocs');
  });

  it('has no docs link outside a module', () => {
    (getWzCurrentAppID as jest.Mock).mockReturnValue(undefined);
    render(<ModuleEmptyState testSubj='Some' title='Nothing here' />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});

describe('ModuleEmptyStateList', () => {
  it.each([
    [false, 'UL'],
    [true, 'OL'],
  ])('renders each item in a list (ordered: %s)', (ordered, tag) => {
    render(
      <ModuleEmptyStateList
        ordered={ordered}
        data-test-subj='someChecks'
        items={['First check.', <strong key='b'>Second check.</strong>]}
      />,
    );

    const list = document.querySelector(
      '[data-test-subj="someChecks"]',
    ) as HTMLElement;
    expect(list.tagName).toBe(tag);
    expect(
      within(list)
        .getAllByRole('listitem')
        .map(item => item.textContent),
    ).toEqual(['First check.', 'Second check.']);
  });
});

describe('ModuleEmptyState legacy agent notice', () => {
  const renderWith = (
    version: string | undefined,
    props: {
      showLegacyAgentNotice?: boolean;
      allowUnpinAgent?: boolean;
    } = {},
    appId = 'vulnerability-detection',
  ) => {
    (getWzCurrentAppID as jest.Mock).mockReturnValue(appId);
    return render(
      <Provider
        store={createStore(() => ({
          appStateReducers: {
            currentAgentData: { id: '003', name: 'agent4x', version },
          },
        }))}
      >
        <ModuleEmptyState
          testSubj='Some'
          title='Nothing here'
          hint='Try changing the search.'
          {...props}
        />
      </Provider>,
    );
  };
  const legacyTitle = () =>
    document.querySelector('[data-test-subj="wzLegacyAgentEmptyStateTitle"]');

  it('replaces the empty state when a 4.x agent is pinned in a state tab of an affected module', () => {
    renderWith('Wazuh v4.14.11', { showLegacyAgentNotice: true });
    expect(legacyTitle()).toHaveTextContent(
      'Vulnerability data is not reported by agent4x (003)',
    );
    expect(screen.getByText('Needs agent 5.0.0+')).toBeInTheDocument();
    expect(
      screen.getByText(/protocol the manager no longer accepts/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Vulnerabilities are detected from the system inventory/,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('Nothing here')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Try changing the search.'),
    ).not.toBeInTheDocument();
    expect(
      document.querySelector('[data-test-subj="wzSomeEmptyStateUnpin"]'),
    ).toBeInTheDocument();
  });

  it('does not offer to unpin where unpinning is not allowed', () => {
    renderWith('Wazuh v4.14.11', {
      showLegacyAgentNotice: true,
      allowUnpinAgent: false,
    });
    expect(legacyTitle()).toBeInTheDocument();
    expect(
      document.querySelector('[data-test-subj="wzSomeEmptyStateUnpin"]'),
    ).not.toBeInTheDocument();
  });

  it.each([
    ['5.x agent', 'Wazuh v5.0.0', true, 'vulnerability-detection'],
    ['unknown version', undefined, true, 'vulnerability-detection'],
    [
      'tab not opted in (Findings)',
      'Wazuh v4.14.11',
      false,
      'vulnerability-detection',
    ],
    ['module fed by events', 'Wazuh v4.14.11', true, 'threat-hunting'],
  ])('keeps the standard empty state: %s', (_name, version, show, appId) => {
    renderWith(version, { showLegacyAgentNotice: show }, appId);
    expect(legacyTitle()).not.toBeInTheDocument();
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
    expect(screen.getByText('Try changing the search.')).toBeInTheDocument();
  });
});
