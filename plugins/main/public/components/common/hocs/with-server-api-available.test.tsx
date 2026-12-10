import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { BehaviorSubject } from 'rxjs';
import { distinctUntilChanged } from 'rxjs/operators';
import { withServerAPIAvailable } from './with-server-api-available';

const mockServerAPIAvailable$ = new BehaviorSubject(false);
const mockServerAPIAvailableChanged$ = mockServerAPIAvailable$.pipe(
  distinctUntilChanged(),
);
const mockSetupAPI = jest.fn();
const mockRefresh = jest.fn();

jest.mock('../../../react-services', () => ({
  WzRequest: {
    get serverAPIAvailable$() {
      return mockServerAPIAvailable$;
    },
    get serverAPIAvailableChanged$() {
      return mockServerAPIAvailableChanged$;
    },
    setupAPI: () => mockSetupAPI(),
  },
  WzAuthentication: { refresh: () => mockRefresh() },
}));

const Page = withServerAPIAvailable(() => <div>Groups table</div>);
const retryButton = () => screen.getByRole('button', { name: 'Retry' });

describe('withServerAPIAvailable', () => {
  beforeEach(() => {
    mockServerAPIAvailable$.next(false);
    mockSetupAPI.mockReset();
    mockRefresh.mockReset().mockResolvedValue(undefined);
  });

  it('renders the page when the server API is available', () => {
    mockServerAPIAvailable$.next(true);
    render(<Page />);

    expect(screen.getByText('Groups table')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Retry' }),
    ).not.toBeInTheDocument();
  });

  it('shows the page again when Retry finds the API, after loading the user token', async () => {
    mockSetupAPI.mockImplementation(() => {
      mockServerAPIAvailable$.next(true);
      return Promise.resolve();
    });
    render(<Page />);

    expect(screen.getByText(/The server API is not available/)).toBeTruthy();

    await act(async () => {
      fireEvent.click(retryButton());
    });

    expect(mockSetupAPI).toHaveBeenCalledTimes(1);
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Groups table')).toBeInTheDocument();
  });

  it('keeps the prompt and skips the token refresh when the API is still down', async () => {
    mockSetupAPI.mockResolvedValue(undefined);
    render(<Page />);

    await act(async () => {
      fireEvent.click(retryButton());
    });

    expect(mockSetupAPI).toHaveBeenCalledTimes(1);
    expect(mockRefresh).not.toHaveBeenCalled();
    expect(retryButton()).not.toBeDisabled();
    expect(screen.queryByText('Groups table')).not.toBeInTheDocument();
  });

  it('lets the user retry again when the token refresh fails', async () => {
    mockSetupAPI.mockImplementation(() => {
      mockServerAPIAvailable$.next(true);
      return Promise.resolve();
    });
    mockRefresh.mockImplementation(() => {
      mockServerAPIAvailable$.next(false);
      return Promise.reject(new Error('Error getting the authorization token'));
    });
    render(<Page />);

    await act(async () => {
      fireEvent.click(retryButton());
    });

    expect(retryButton()).not.toBeDisabled();
  });
});
