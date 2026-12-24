import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { RestartNodeButton } from './restart-node-button';
import { restartNodeSelected } from '../utils/wz-fetch';

const mockHandleError = jest.fn();
const mockAddSuccess = jest.fn();

jest.mock('react-redux', () => ({ useDispatch: () => jest.fn() }));

jest.mock('../../../../../../kibana-services', () => ({
  getToasts: () => ({ addSuccess: mockAddSuccess }),
}));

jest.mock('../../../../../../react-services/common-services', () => ({
  getErrorOrchestrator: () => ({ handleError: mockHandleError }),
}));

jest.mock('../../../../../../redux/actions/appStateActions', () => ({
  updateWazuhNotReadyYet: jest.fn(),
}));

jest.mock('../../../../../../components/common/permissions/button', () => ({
  WzButtonPermissions: ({
    children,
    isDisabled,
    onClick,
  }: {
    children: React.ReactNode;
    isDisabled: boolean;
    onClick: () => void;
  }) => (
    <button type='button' disabled={isDisabled} onClick={onClick}>
      {children}
    </button>
  ),
}));

jest.mock('../utils/wz-fetch', () => ({ restartNodeSelected: jest.fn() }));

const restartNode = restartNodeSelected as jest.Mock;

const click = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

describe('RestartNodeButton', () => {
  const onRestarted = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    restartNode.mockResolvedValue(undefined);
    render(<RestartNodeButton node='node01' onRestarted={onRestarted} />);
  });

  it('does not restart the node until it is confirmed', () => {
    click('Restart node01');
    click('Cancel');
    expect(restartNode).not.toHaveBeenCalled();
  });

  it('restarts the selected node', async () => {
    click('Restart node01');
    click('Restart');

    await waitFor(() => expect(onRestarted).toHaveBeenCalledTimes(1));
    expect(restartNode).toHaveBeenCalledWith('node01', expect.any(Function));
    expect(mockAddSuccess).toHaveBeenCalledWith('node01 was restarted');
  });

  it('keeps the restart pending when it fails', async () => {
    restartNode.mockRejectedValue(new Error('Not recovered'));
    click('Restart node01');
    click('Restart');

    await waitFor(() => expect(mockHandleError).toHaveBeenCalledTimes(1));
    expect(onRestarted).not.toHaveBeenCalled();
    expect(
      await screen.findByRole('button', { name: 'Restart node01' }),
    ).toBeEnabled();
  });
});
