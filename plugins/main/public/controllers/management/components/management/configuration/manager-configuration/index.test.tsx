/* eslint-disable camelcase, default-param-last -- the store reproduces the
redux state, with its field names and the signature of its reducers. */
import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import { createStore, combineReducers } from 'redux';
import { createMemoryHistory } from 'history';
import ManagerConfiguration from './index';
import {
  fetchManagerConfiguration,
  saveManagerConfiguration,
  validateClusterConfiguration,
} from '../utils/wz-fetch';
import NavigationService from '../../../../../../react-services/navigation-service';

const mockHandleError = jest.fn();
const mockAddSuccess = jest.fn();

jest.mock('../../../../../../kibana-services', () => ({
  getUiSettings: () => ({ get: () => false }),
  getCore: () => ({}),
  getToasts: () => ({ add: jest.fn(), addSuccess: mockAddSuccess }),
  getCookies: () => ({ get: () => undefined, set: () => {}, remove: () => {} }),
  setCookies: () => {},
  getWzCurrentAppID: () => 'wazuh',
}));

jest.mock('../../../../../../react-services/common-services', () => ({
  getErrorOrchestrator: () => ({ handleError: mockHandleError }),
}));

jest.mock('../../../../../../components/common/permissions/format', () => ({
  WzPermissionsFormatted: (permissions: Array<{ action: string }>) =>
    permissions.map(({ action }) => action).join(', '),
}));

jest.mock('../../../../../../components/common/permissions/prompt', () => ({
  WzEmptyPromptNoPermissions: () => <div>No permissions</div>,
}));

jest.mock('../utils/wz-fetch', () => ({
  fetchManagerConfiguration: jest.fn(),
  saveManagerConfiguration: jest.fn(),
  validateClusterConfiguration: jest.fn(),
}));

jest.mock('./restart-node-button', () => ({ RestartNodeButton: () => null }));

// The code editor needs a layout. Its wiring is what matters here.
jest.mock('./yaml-editor', () => ({
  YamlEditor: ({
    value,
    isReadOnly,
    onChange,
  }: {
    value: string;
    isReadOnly: boolean;
    onChange: (text: string) => void;
  }) => (
    <textarea
      aria-label='yaml'
      value={value}
      readOnly={isReadOnly}
      onChange={event => onChange(event.target.value)}
    />
  ),
}));

const fetchFile = fetchManagerConfiguration as jest.Mock;
const saveFile = saveManagerConfiguration as jest.Mock;
const validateCluster = validateClusterConfiguration as jest.Mock;

const FILE = `# The registration service
auth:
  port: 1515 # do not change

remote:
  https:
    port: 1517
    bind_addr: "0.0.0.0"

cluster:
  node_type: "master"
  key: "*****"

indexer:
  hosts:
    - "https://127.0.0.1:9200" # local
`;

let userPermissions: Record<string, unknown>;

/** White mode denies any action the user has no policy for. */
const setMissingPermissions = (...missing: string[]) => {
  userPermissions = Object.fromEntries(
    ['cluster:read', 'cluster:update_config', 'cluster:read_secrets']
      .filter(action => !missing.includes(action))
      .map(action => [action, { 'node:id:*': 'allow' }]),
  );
  userPermissions.rbac_mode = 'white';
};

const renderPage = async (nodesError?: Error, initialNode = 'node01') => {
  const configurationReducers = (
    state: Record<string, unknown> = {
      clusterNodes: false,
      clusterNodeSelected: nodesError ? false : initialNode,
      refreshTime: false,
    },
    action: { type: string; node?: string },
  ) =>
    action.type === 'SELECT_NODE'
      ? { ...state, clusterNodeSelected: action.node }
      : state;
  const store = createStore(
    combineReducers({
      appStateReducers: (
        state = {
          userPermissions,
          userAccount: { administrator_requirements: null },
          withUserLogged: true,
        },
      ) => state,
      configurationReducers,
    }) as never,
  );
  const result = render(
    <Provider store={store}>
      <ManagerConfiguration nodesError={nodesError} />
    </Provider>,
  );
  // The answer of the request for the file.
  await act(() => Promise.resolve());
  const selectNode = (node: string) =>
    act(() => {
      store.dispatch({ type: 'SELECT_NODE', node } as never);
    });
  return { ...result, selectNode };
};

const queryField = (name: string) =>
  document.querySelector<HTMLElement>(
    `[data-test-subj="managerField-${name}"]`,
  );

const fieldOf = (name: string) =>
  waitFor(() => {
    const field = queryField(name);
    expect(field).toBeInTheDocument();
    return field as HTMLElement;
  });

const inputOf = async (name: string) =>
  within(await fieldOf(name)).getByRole('textbox');

const type = async (name: string, value: string) =>
  fireEvent.change(await inputOf(name), { target: { value } });

const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));

// The test build of EUI gives the same id to every option, so the labels don't
// tell them apart.
const openView = (name: string) =>
  fireEvent.click(
    screen
      .getByTitle(name)
      .closest('label')
      ?.querySelector('input') as HTMLInputElement,
  );

const openCategory = (name: RegExp) => click(name);

const yaml = () => screen.getByLabelText<HTMLTextAreaElement>('yaml');

describe('ManagerConfiguration', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    NavigationService.getInstance(createMemoryHistory());
    setMissingPermissions();
    fetchFile.mockResolvedValue(FILE);
    saveFile.mockResolvedValue(undefined);
    validateCluster.mockResolvedValue(undefined);
  });

  it('saves only the option changed with the form, with the comments kept', async () => {
    await renderPage();
    await type('remote.https.port', '1600');
    openCategory(/Agents Registration Service/);
    await type('auth.port', '2020');

    click('Save changes');

    await waitFor(() => expect(mockAddSuccess).toHaveBeenCalled());
    expect(saveFile).toHaveBeenCalledTimes(1);
    expect(saveFile).toHaveBeenCalledWith(
      'node01',
      FILE.replace('port: 1517', 'port: 1600').replace(
        'port: 1515 #',
        'port: 2020 #',
      ),
    );
    await screen.findByText(
      'The saved changes will not take effect until node01 is restarted.',
    );
    expect(
      screen.queryByRole('button', { name: 'Save changes' }),
    ).not.toBeInTheDocument();
  });

  it('shows the changes of one view in the other', async () => {
    await renderPage();
    await type('remote.https.port', '1600');
    openView('YAML editor');
    expect(yaml().value).toBe(FILE.replace('1517', '1600'));

    fireEvent.change(yaml(), {
      target: { value: FILE.replace('1517', '1700') },
    });
    openView('Form');
    expect(await inputOf('remote.https.port')).toHaveValue('1700');
  });

  it('does not save a value the schema rejects', async () => {
    await renderPage();
    await type('remote.https.port', '70000');

    expect(
      within(await fieldOf('remote.https.port')).getByText(
        'Enter a whole number from 1 to 65535',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('1 setting has an error. Fix it to save the changes'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  });

  it('resets one setting to its last saved value', async () => {
    await renderPage();
    await type('remote.https.port', '1600');
    await type('remote.https.bind_addr', '10.0.0.1');

    click('Reset Port');

    expect(await inputOf('remote.https.port')).toHaveValue('1517');
    expect(await inputOf('remote.https.bind_addr')).toHaveValue('10.0.0.1');
  });

  it('resets every change once confirmed', async () => {
    await renderPage();
    await type('remote.https.port', '1600');

    click('Reset changes');
    click('Keep editing');
    expect(await inputOf('remote.https.port')).toHaveValue('1600');

    click('Reset changes');
    click('Discard changes');
    expect(await inputOf('remote.https.port')).toHaveValue('1517');
    expect(
      screen.queryByRole('button', { name: 'Reset changes' }),
    ).not.toBeInTheDocument();
  });

  it('has no changes when a value goes back to the saved one', async () => {
    await renderPage();
    await type('remote.https.port', '1600');
    await type('remote.https.port', '1517');

    expect(
      screen.queryByRole('button', { name: 'Save changes' }),
    ).not.toBeInTheDocument();
  });

  it('keeps the legacy listener off when one of its options is set', async () => {
    await renderPage();
    await type('remote.legacy.port', '1514');
    openView('YAML editor');

    expect(yaml().value).toMatch(
      / {2}legacy:\n {4}enabled: false\n {4}port: 1514\n/,
    );
  });

  it('keeps a default typed for a setting that is not in the file', async () => {
    await renderPage();
    openCategory(/Agents Registration Service/);
    await type('auth.force.after_registration_time', '1h');

    expect(await inputOf('auth.force.after_registration_time')).toHaveValue(
      '1h',
    );
  });

  it('leaves the file as it was when a switch goes back to its default', async () => {
    await renderPage();
    openCategory(/Agents Registration Service/);
    const status = within(await fieldOf('auth.disabled')).getByRole('switch');

    fireEvent.click(status);
    fireEvent.click(status);

    expect(
      screen.queryByRole('button', { name: 'Save changes' }),
    ).not.toBeInTheDocument();
  });

  it('writes the opposite value for an inverted option', async () => {
    await renderPage();
    openCategory(/Agents Registration Service/);
    const status = within(await fieldOf('auth.disabled')).getByRole('switch');
    expect(status).toBeChecked();

    fireEvent.click(status);
    openView('YAML editor');

    expect(yaml().value).toContain('  disabled: true\n');
  });

  it('keeps the pending edit and the reason when the manager rejects it', async () => {
    saveFile.mockRejectedValue(
      new Error('(1131) - anchors are not allowed: line 3'),
    );
    await renderPage();
    openView('YAML editor');
    const rejected = FILE.replace('port: 1515', 'port: &port 1515');
    fireEvent.change(yaml(), { target: { value: rejected } });

    click('Save changes');

    await screen.findByText('(1131) - anchors are not allowed: line 3');
    expect(yaml().value).toBe(rejected);
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled();
    expect(mockAddSuccess).not.toHaveBeenCalled();
    expect(validateCluster).not.toHaveBeenCalled();
  });

  it('tells a saved file with a problem in the cluster from a failed save', async () => {
    validateCluster.mockRejectedValue(new Error('node02 is not valid'));
    await renderPage();
    await type('remote.https.port', '1600');

    click('Save changes');

    await waitFor(() => expect(mockHandleError).toHaveBeenCalled());
    expect(mockHandleError.mock.calls[0][0].error).toMatchObject({
      message: 'node02 is not valid',
      title:
        'The configuration was saved, but the validation of the cluster found a problem',
    });
    expect(
      screen.queryByText('The changes were not saved'),
    ).not.toBeInTheDocument();
    expect(await inputOf('remote.https.port')).toHaveValue('1600');
  });

  it('stops saving YAML that is not valid, and the form points to the editor', async () => {
    await renderPage();
    openView('YAML editor');
    fireEvent.change(yaml(), { target: { value: 'auth: [1' } });
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();

    openView('Form');
    click('Fix it in the YAML editor');
    expect(yaml().value).toBe('auth: [1');
  });

  describe('permissions', () => {
    it('only shows the configuration without cluster:update_config', async () => {
      setMissingPermissions('cluster:update_config');
      await renderPage();

      expect(await inputOf('remote.https.port')).toBeDisabled();
      expect(screen.getByText('cluster:update_config')).toBeInTheDocument();
      openView('YAML editor');
      expect(yaml()).toHaveAttribute('readonly');
    });

    /* Without `cluster:read_secrets` the manager sends the key masked, and
    keeps the one it has when the mask comes back. */
    it('sends the masked key back as it came', async () => {
      setMissingPermissions('cluster:read_secrets');
      await renderPage();
      await type('remote.https.port', '1600');

      click('Save changes');

      await waitFor(() => expect(saveFile).toHaveBeenCalled());
      expect(saveFile.mock.calls[0][1]).toBe(FILE.replace('1517', '1600'));
      expect(saveFile.mock.calls[0][1]).toContain('  key: "*****"\n');
      await waitFor(() => expect(mockAddSuccess).toHaveBeenCalled());
    });

    it('locks only the indexer without cluster:read_secrets', async () => {
      setMissingPermissions('cluster:read_secrets');
      await renderPage();
      expect(await inputOf('remote.https.port')).toBeEnabled();

      openCategory(/^Indexer/);
      expect(await inputOf('indexer.hosts')).toBeDisabled();
      expect(screen.getByText('cluster:read_secrets')).toBeInTheDocument();
    });
  });

  describe('nodes', () => {
    it('ignores the file of a node that is no longer selected', async () => {
      const pending: Record<string, (text: string) => void> = {};
      fetchFile.mockImplementation(
        (node: string) =>
          new Promise(resolve => {
            pending[node] = resolve;
          }),
      );
      const { selectNode } = await renderPage();
      selectNode('node02');

      await act(async () => {
        pending.node02(FILE.replace('1517', '2222'));
        await Promise.resolve();
      });
      await act(async () => {
        pending.node01(FILE);
        await Promise.resolve();
      });

      expect(await inputOf('remote.https.port')).toHaveValue('2222');
    });

    it('does not show the content of a node while another one loads', async () => {
      const { selectNode } = await renderPage();
      await inputOf('remote.https.port');
      fetchFile.mockReturnValue(new Promise(() => {}));

      selectNode('node02');

      expect(queryField('remote.https.port')).not.toBeInTheDocument();
    });

    it('does not mark a node as saved when the save was for another one', async () => {
      let finishSave: () => void = () => {};
      saveFile.mockReturnValue(
        new Promise<void>(resolve => {
          finishSave = resolve;
        }),
      );
      const { selectNode } = await renderPage();
      await type('remote.https.port', '1600');
      click('Save changes');
      fetchFile.mockResolvedValue(FILE.replace('1517', '2222'));
      selectNode('node02');
      await inputOf('remote.https.port');

      await act(async () => {
        finishSave();
        await Promise.resolve();
      });

      await waitFor(() => expect(mockAddSuccess).toHaveBeenCalled());
      expect(await inputOf('remote.https.port')).toHaveValue('2222');
      expect(
        screen.queryByText(/will not take effect/),
      ).not.toBeInTheDocument();
    });

    it('says why the nodes or the file cannot be read', async () => {
      const { unmount } = await renderPage(new Error('No nodes'));
      expect(screen.getByText('API not reachable')).toBeInTheDocument();
      expect(fetchFile).not.toHaveBeenCalled();
      unmount();

      fetchFile.mockRejectedValue({ response: { status: 403 } });
      await renderPage();
      await screen.findByText('No permissions');
    });
  });
});
