import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { Provider } from 'react-redux';
import { combineReducers, createStore, Reducer } from 'redux';
import { AppRootState } from '../../../redux/types';
import appConfigReducer from '../../../redux/reducers/appConfigReducers';
import { updateAppConfig } from '../../../redux/actions/appConfigActions';
import { RememberServerEndpointSwitch } from './remember-server-endpoint-switch';

const mockSet = jest.fn();
const mockRemove = jest.fn();
const mockHandleError = jest.fn();
/* The settings forced through `uiSettings.overrides`. */
let mockOverridden: string[] = [];

jest.mock('../../../kibana-services', () => ({
  getUiSettings: () => ({
    set: mockSet,
    remove: mockRemove,
    isOverridden: (key: string) => mockOverridden.includes(key),
  }),
}));

jest.mock(
  '../../../react-services/error-management/error-handler/error-handler',
  () => ({
    ErrorHandler: {
      handleError: (...args: unknown[]) => mockHandleError(...args),
    },
  }),
);

interface FieldState {
  value: string;
  error?: string;
}

const field = ({ value, error }: FieldState) => ({ value, error } as never);

let store: ReturnType<typeof createStore>;

const savedConfig = () =>
  (store.getState() as unknown as AppRootState).appConfig.data;

const saveConfig = (address: string, port = '', path = '') =>
  store.dispatch(
    updateAppConfig({
      'enrollment.dns': address,
      'enrollment.port': port,
      'enrollment.path': path,
    }) as never,
  );

const renderSwitch = (
  address: FieldState,
  port: FieldState = { value: '' },
  path: FieldState = { value: '' },
) => {
  const ui = (a: FieldState, p: FieldState, f: FieldState) => (
    <Provider store={store}>
      <RememberServerEndpointSwitch
        address={field(a)}
        port={field(p)}
        path={field(f)}
      />
    </Provider>
  );
  const view = render(ui(address, port, path));

  return {
    unmount: view.unmount,
    rerender: (a: FieldState, p: FieldState = port, f: FieldState = path) =>
      view.rerender(ui(a, p, f)),
  };
};

/* The id generator is stubbed in this environment, so an accessible-name query
cannot tell the controls apart: the switch is reached by its test subject. */
const toggle = () =>
  document.querySelector(
    '[data-test-subj="rememberServerEndpoint"]',
  ) as HTMLElement;

beforeEach(() => {
  mockSet.mockReset();
  mockSet.mockResolvedValue(true);
  mockRemove.mockReset();
  mockRemove.mockResolvedValue(true);
  store = createStore(
    combineReducers({ appConfig: appConfigReducer as Reducer }),
  );
  mockHandleError.mockReset();
  mockOverridden = [];
});

describe('RememberServerEndpointSwitch', () => {
  it('is on while the endpoint is the one saved already', () => {
    saveConfig('a.example');
    renderSwitch({ value: 'a.example' });
    expect(toggle()).toBeChecked();
  });

  it('saves the address, the port and the path prefix together', async () => {
    renderSwitch({ value: 'a.example' }, { value: '1517' }, { value: '/wz/' });

    fireEvent.click(toggle());

    await waitFor(() => expect(mockSet).toHaveBeenCalledTimes(3));
    expect(mockSet).toHaveBeenCalledWith('enrollment.dns', 'a.example');
    expect(mockSet).toHaveBeenCalledWith('enrollment.port', '1517');
    expect(mockSet).toHaveBeenCalledWith('enrollment.path', '/wz/');
    await waitFor(() => expect(toggle()).toBeChecked());
  });

  it('updates the app config in the store once saved', async () => {
    renderSwitch({ value: 'a.example' }, { value: '1517' });

    fireEvent.click(toggle());

    await waitFor(() =>
      expect(savedConfig()).toEqual({
        'enrollment.dns': 'a.example',
        'enrollment.port': '1517',
        'enrollment.path': '',
      }),
    );
  });

  it('forgets the three settings when it is turned off', async () => {
    saveConfig('a.example', '443', '/wz/');
    const endpoint = [
      { value: 'a.example' },
      { value: '443' },
      { value: '/wz/' },
    ] as const;
    const { unmount } = renderSwitch(...endpoint);

    fireEvent.click(toggle());

    await waitFor(() =>
      expect(savedConfig()).toEqual({
        'enrollment.dns': '',
        'enrollment.port': '',
        'enrollment.path': '',
      }),
    );
    expect(mockRemove.mock.calls.flat()).toEqual([
      'enrollment.dns',
      'enrollment.port',
      'enrollment.path',
    ]);
    expect(mockSet).not.toHaveBeenCalled();
    expect(toggle()).not.toBeChecked();

    /* The step that holds the switch is closed and opened again. */
    unmount();
    renderSwitch(...endpoint);
    expect(toggle()).not.toBeChecked();
  });

  it('stays on when the endpoint could not be forgotten', async () => {
    mockRemove.mockRejectedValue(new Error('forbidden'));
    saveConfig('a.example');
    renderSwitch({ value: 'a.example' });

    fireEvent.click(toggle());

    await waitFor(() => expect(mockHandleError).toHaveBeenCalled());
    await waitFor(() => expect(toggle()).toBeChecked());
    expect(savedConfig()['enrollment.dns']).toBe('a.example');
  });

  it('is still on after the step is closed and opened again', async () => {
    const { unmount } = renderSwitch({ value: 'a.example' });
    fireEvent.click(toggle());
    await waitFor(() =>
      expect(savedConfig()['enrollment.dns']).toBe('a.example'),
    );

    unmount();
    renderSwitch({ value: 'a.example' });

    expect(toggle()).toBeChecked();
  });

  it('goes off when any of the three is edited after saving', async () => {
    const { rerender } = renderSwitch({ value: 'a.example' });
    fireEvent.click(toggle());
    await waitFor(() =>
      expect(savedConfig()['enrollment.dns']).toBe('a.example'),
    );

    rerender({ value: 'a.example' }, { value: '443' });

    await waitFor(() => expect(toggle()).not.toBeChecked());
    /* Editing does not forget what was saved. */
    expect(mockRemove).not.toHaveBeenCalled();
  });

  it('reports a failed save and leaves the switch off', async () => {
    mockSet.mockRejectedValue(new Error('forbidden'));
    renderSwitch({ value: 'a.example' });

    fireEvent.click(toggle());

    await waitFor(() => expect(mockHandleError).toHaveBeenCalled());
    expect(savedConfig()).toEqual({});
    await waitFor(() => expect(toggle()).not.toBeChecked());
  });

  it('leaves the switch off and the store as it was when a setting is refused', async () => {
    mockSet.mockResolvedValueOnce(true).mockResolvedValue(false);
    renderSwitch({ value: 'a.example' });

    fireEvent.click(toggle());

    await waitFor(() => expect(mockSet).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(toggle()).not.toBeChecked());
    expect(savedConfig()).toEqual({});
  });

  it('stays on and disabled when a setting is forced in the configuration file', () => {
    mockOverridden = ['enrollment.port'];
    const { rerender } = renderSwitch({ value: 'a.example' }, { value: '443' });

    expect(toggle()).toBeChecked();
    expect(toggle()).toBeDisabled();

    rerender({ value: 'b.example' }, { value: '443' });
    fireEvent.click(toggle());

    expect(toggle()).toBeChecked();
    expect(mockSet).not.toHaveBeenCalled();
  });

  it('is disabled without an address or with an invalid field', () => {
    const { rerender } = renderSwitch({ value: '' });
    expect(toggle()).toBeDisabled();

    rerender({ value: 'a.example' }, { value: 'x', error: 'Invalid port' });
    expect(toggle()).toBeDisabled();
  });
});
