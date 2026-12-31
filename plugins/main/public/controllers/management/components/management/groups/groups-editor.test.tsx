import '@testing-library/jest-dom';
import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { queryDataTestAttr } from '../../../../../../test/public/query-attr';
import { XML_VALIDATION_DELAY_MS } from '../configuration/utils/xml-manager';
import WzGroupsEditor from './groups-editor';

const mockCodeEditorProps = jest.fn();
jest.mock('@elastic/eui', () => ({
  ...jest.requireActual('@elastic/eui'),
  EuiCodeEditor: (props: {
    value: string;
    onChange: (value: string) => void;
  }) => {
    mockCodeEditorProps(props);
    return (
      <textarea
        aria-label='Code Editor'
        value={props.value}
        onChange={event => props.onChange(event.target.value)}
      />
    );
  },
}));

jest.mock('../../../../../components/common/permissions/button', () => ({
  WzButtonPermissions: ({
    children,
    isDisabled,
    onClick,
  }: {
    children: React.ReactNode;
    isDisabled: boolean;
    onClick: () => void;
  }) => (
    <button disabled={isDisabled} onClick={onClick}>
      {children}
    </button>
  ),
}));

const mockSendGroupConfiguration = jest.fn();
jest.mock('../../../../../kibana-services', () => {
  const { BehaviorSubject } = jest.requireActual('rxjs');
  const application = {
    applications$: new BehaviorSubject(new Map([['sa-integrations', {}]])),
    getUrlForApp: (id: string) => `/app/${id}`,
  };
  return {
    getToasts: () => ({ add: jest.fn() }),
    getCore: () => ({ application }),
  };
});
const mockIsIndexUnclassifiedEventsOn = jest.fn();
jest.mock(
  '../../../../../components/common/welcome/home-overview/services/security-analytics.service',
  () => ({
    isIndexUnclassifiedEventsOn: () => mockIsIndexUnclassifiedEventsOn(),
  }),
);
jest.mock('./utils/groups-handler', () => ({
  sendGroupConfiguration: (...args: unknown[]) =>
    mockSendGroupConfiguration(...args),
}));
jest.mock('./utils/valid-configuration', () => jest.fn());
jest.mock('../../../../../../common/services/web_documentation', () => ({
  webDocumentationLink: (path: string) => `https://docs.example/${path}`,
}));
jest.mock('../../../../../react-services/common-services', () => ({
  getErrorOrchestrator: jest.fn(),
}));

const validContent = '<agent_config></agent_config>';
const invalidContent = '<agent_config>\n  <syscheck>\n</agent_config>';
const commandContent = `<agent_config>
  <wodle name="command">
    <command>ss -ltnp</command>
    <interval>1m</interval>
    <tag>nc-check</tag>
  </wodle>
</agent_config>`;

const localfileBlock = `<localfile>
    <location>/var/log/app.log</location>
    <log_format>syslog</log_format>
  </localfile>`;
const localfileContent = `<agent_config>\n  ${localfileBlock}\n</agent_config>`;
const commentedLocalfileContent = `<!-- ${localfileBlock} -->\n${validContent}`;

const renderEditor = (content = validContent, isEditable = true) => {
  const store = configureMockStore()({
    groupsReducers: {
      fileContent: {
        name: 'agent.conf',
        content,
        isEditable,
        groupName: 'default',
      },
    },
  });
  render(
    <Provider store={store}>
      <WzGroupsEditor />
    </Provider>,
  );
  return store;
};

const lastEditorProps = () => mockCodeEditorProps.mock.lastCall[0];
const typeContent = (value: string) =>
  fireEvent.change(screen.getByLabelText('Code Editor'), {
    target: { value },
  });

const saveFile = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await act(() => new Promise(resolve => setTimeout(resolve, 0)));
};

describe('WzGroupsEditor', () => {
  beforeEach(() => {
    mockIsIndexUnclassifiedEventsOn.mockReset().mockResolvedValue(true);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('marks the format error line once typing pauses', () => {
    jest.useFakeTimers();
    renderEditor();
    typeContent(invalidContent);

    expect(lastEditorProps().setOptions.useWorker).toBe(false);
    expect(lastEditorProps().annotations).toEqual([]);

    act(() => {
      jest.advanceTimersByTime(XML_VALIDATION_DELAY_MS);
    });
    expect(lastEditorProps().annotations).toEqual([
      expect.objectContaining({ row: 2, type: 'error' }),
    ]);
  });

  it('marks an invalid file as soon as it opens', () => {
    renderEditor(invalidContent);

    expect(lastEditorProps().annotations).toEqual([
      expect.objectContaining({ row: 2, type: 'error' }),
    ]);
  });

  it('does not save invalid content typed before the check runs', () => {
    jest.useFakeTimers();
    renderEditor();
    typeContent(invalidContent);

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(mockSendGroupConfiguration).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: 'XML format error' }),
    ).toBeDisabled();
  });

  it.each([
    ['with a command', commandContent],
    ['without a command', validContent],
  ])('warns that agents ignore remote commands for a file %s', (_, content) => {
    renderEditor(content);

    const warning = document.querySelector(
      queryDataTestAttr('wzGroupsEditorRemoteCommandsWarning'),
    );
    expect(warning).toBeInTheDocument();
    expect(warning).toHaveTextContent('local_internal_options.conf');
    expect(warning).toHaveTextContent('wazuh_command.remote_commands=1');
    expect(warning).toHaveTextContent('logcollector.remote_commands=1');
    const docsLink = screen.getByRole('link', { name: /Learn more/ });
    expect(docsLink).toHaveAttribute(
      'href',
      'https://docs.example/user-manual/capabilities/command-monitoring/requirements.html#remote-command-execution',
    );
    expect(docsLink).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('saves a file with a command while the warning is shown', async () => {
    renderEditor();
    typeContent(commandContent);

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(mockSendGroupConfiguration).toHaveBeenCalledWith(
        'agent.conf',
        'default',
        commandContent,
      ),
    );
  });

  it('does not show the warning for a read-only file', () => {
    renderEditor(commandContent, false);

    expect(
      document.querySelector(
        queryDataTestAttr('wzGroupsEditorRemoteCommandsWarning'),
      ),
    ).not.toBeInTheDocument();
  });

  it('keeps unsaved changes after opening and closing the guide', () => {
    renderEditor();
    const editedContent =
      '<agent_config os="Linux"><syscheck></syscheck></agent_config>';
    typeContent(editedContent);

    fireEvent.click(
      screen.getByRole('button', { name: 'About centralized configuration' }),
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(
      document.querySelector(queryDataTestAttr('euiFlyoutCloseButton'))!,
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Code Editor')).toHaveValue(editedContent);
  });

  it('reports unsaved changes against the last saved content', async () => {
    const store = renderEditor();
    const lastHasChanges = () =>
      store
        .getActions()
        .filter(({ hasChanges }) => hasChanges !== undefined)
        .pop()?.hasChanges;
    typeContent(commandContent);
    expect(lastHasChanges()).toBe(true);

    await saveFile();
    expect(lastHasChanges()).toBe(false);

    typeContent(validContent);
    expect(lastHasChanges()).toBe(true);
  });

  describe('dropped log lines warning', () => {
    const queryWarning = () =>
      document.querySelector(
        queryDataTestAttr('wzGroupsEditorUnclassifiedEventsWarning'),
      );
    /** Renders the editor and lets the request of the setting settle. */
    const renderSettled = async (content: string, isEditable = true) => {
      renderEditor(content, isEditable);
      await act(() => Promise.resolve());
    };

    it('shows while the setting is off, with a link that keeps the editor open', async () => {
      mockIsIndexUnclassifiedEventsOn.mockResolvedValue(false);
      await renderSettled(localfileContent);

      expect(queryWarning()).toHaveTextContent('Index unclassified events');
      const link = screen.getByRole('link', { name: /Ruleset management/ });
      expect(link).toHaveAttribute('href', '/app/sa-integrations');
      expect(link).toHaveAttribute('target', '_blank');
    });

    it('shows when the setting cannot be read', async () => {
      mockIsIndexUnclassifiedEventsOn.mockRejectedValue(new Error('forbidden'));
      await renderSettled(localfileContent);

      expect(queryWarning()).toBeInTheDocument();
    });

    it('follows the content while the file is edited', async () => {
      mockIsIndexUnclassifiedEventsOn.mockResolvedValue(false);
      await renderSettled(validContent);
      expect(queryWarning()).not.toBeInTheDocument();

      typeContent(localfileContent);
      expect(queryWarning()).toBeInTheDocument();

      typeContent(commentedLocalfileContent);
      expect(queryWarning()).not.toBeInTheDocument();
    });

    it('does not show while the setting is on', async () => {
      await renderSettled(localfileContent);

      expect(mockIsIndexUnclassifiedEventsOn).toHaveBeenCalled();
      expect(queryWarning()).not.toBeInTheDocument();
    });

    it('reads the setting again when the user comes back to the tab', async () => {
      mockIsIndexUnclassifiedEventsOn.mockResolvedValue(false);
      await renderSettled(localfileContent);
      expect(queryWarning()).toBeInTheDocument();

      mockIsIndexUnclassifiedEventsOn.mockResolvedValue(true);
      await act(() => {
        window.dispatchEvent(new Event('focus'));
        return Promise.resolve();
      });

      expect(queryWarning()).not.toBeInTheDocument();
    });

    it('sends no request on return to the tab with unsaved changes', async () => {
      const focusWindow = () =>
        act(() => {
          window.dispatchEvent(new Event('focus'));
          return Promise.resolve();
        });
      await renderSettled(validContent);
      typeContent(localfileContent);
      await focusWindow();
      expect(mockIsIndexUnclassifiedEventsOn).toHaveBeenCalledTimes(1);

      await saveFile();
      expect(mockIsIndexUnclassifiedEventsOn).toHaveBeenCalledTimes(2);
      await focusWindow();
      expect(mockIsIndexUnclassifiedEventsOn).toHaveBeenCalledTimes(3);

      // Back to the content the file had when it opened, which is not the saved one.
      typeContent(validContent);
      await focusWindow();
      expect(mockIsIndexUnclassifiedEventsOn).toHaveBeenCalledTimes(3);
    });

    it('reads the setting again after saving', async () => {
      mockIsIndexUnclassifiedEventsOn.mockResolvedValue(false);
      await renderSettled(validContent);
      typeContent(localfileContent);
      expect(queryWarning()).toBeInTheDocument();

      mockIsIndexUnclassifiedEventsOn.mockResolvedValue(true);
      await saveFile();

      expect(queryWarning()).not.toBeInTheDocument();
    });

    it('does not check the setting for a read-only file', async () => {
      await renderSettled(localfileContent, false);

      expect(mockIsIndexUnclassifiedEventsOn).not.toHaveBeenCalled();
      expect(queryWarning()).not.toBeInTheDocument();
    });
  });
});
