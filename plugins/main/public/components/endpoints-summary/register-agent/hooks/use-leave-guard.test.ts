import { renderHook } from '@testing-library/react';
import { useLeaveGuard } from './use-leave-guard';

const mockOnAppLeave = jest.fn();
const mockUnblock = jest.fn();
const mockBlock = jest.fn(() => mockUnblock);

jest.mock('../../../../kibana-services', () => ({
  getOnAppLeave: () => mockOnAppLeave,
}));

jest.mock('../../../../react-services/navigation-service', () => ({
  __esModule: true,
  default: {
    getInstance: () => ({ getHistory: () => ({ block: mockBlock }) }),
  },
}));

const answerOf = (call: number) =>
  mockOnAppLeave.mock.calls[call][0]({
    confirm: (text: string) => ({ type: 'confirm', text }),
    default: () => ({ type: 'default' }),
  });

describe('useLeaveGuard', () => {
  beforeEach(() => jest.clearAllMocks());

  it('does nothing while inactive', () => {
    renderHook(() => useLeaveGuard(false, 'Leave?'));

    expect(mockOnAppLeave).not.toHaveBeenCalled();
    expect(mockBlock).not.toHaveBeenCalled();
  });

  it('asks before leaving while active and stops asking afterwards', () => {
    const { rerender } = renderHook(
      ({ active }) => useLeaveGuard(active, 'Leave?'),
      {
        initialProps: { active: true },
      },
    );

    expect(answerOf(0)).toEqual({ type: 'confirm', text: 'Leave?' });
    expect(mockBlock).toHaveBeenCalledWith('Leave?');

    rerender({ active: false });

    expect(answerOf(1)).toEqual({ type: 'default' });
    expect(mockUnblock).toHaveBeenCalled();
  });
});
