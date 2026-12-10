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

jest.mock('../../../react-services', () => ({
  WzRequest: {
    get serverAPIAvailable$() {
      return mockServerAPIAvailable$;
    },
    get serverAPIAvailableChanged$() {
      return mockServerAPIAvailableChanged$;
    },
    setupAPI: (...args: unknown[]) => mockSetupAPI(...args),
  },
}));

const Page = withServerAPIAvailable(() => <div>Groups table</div>);
const retryButton = () => screen.getByRole('button', { name: 'Retry' });

describe('withServerAPIAvailable', () => {
  beforeEach(() => {
    mockServerAPIAvailable$.next(false);
    mockSetupAPI.mockReset();
  });

  it('renders the page when the server API is available', () => {
    mockServerAPIAvailable$.next(true);
    render(<Page />);

    expect(screen.getByText('Groups table')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Retry' }),
    ).not.toBeInTheDocument();
  });

  it('shows the page again when Retry finds the API', async () => {
    mockSetupAPI.mockImplementation(() => {
      mockServerAPIAvailable$.next(true);
      return Promise.resolve();
    });
    render(<Page />);

    expect(screen.getByText(/The server API is not available/)).toBeTruthy();

    await act(async () => {
      fireEvent.click(retryButton());
    });

    expect(mockSetupAPI).toHaveBeenCalledWith({ notifyUnavailable: true });
    expect(screen.getByText('Groups table')).toBeInTheDocument();
  });

  it('keeps the prompt when the API is still down', async () => {
    mockSetupAPI.mockResolvedValue(undefined);
    render(<Page />);

    await act(async () => {
      fireEvent.click(retryButton());
    });

    expect(mockSetupAPI).toHaveBeenCalledTimes(1);
    expect(retryButton()).not.toBeDisabled();
    expect(screen.queryByText('Groups table')).not.toBeInTheDocument();
  });

  it('lets the user retry again when the API check throws', async () => {
    mockSetupAPI.mockRejectedValue(new Error('Health check unavailable'));
    render(<Page />);

    await act(async () => {
      fireEvent.click(retryButton());
    });

    expect(retryButton()).not.toBeDisabled();
  });
});
