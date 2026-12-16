import { renderHook } from '@testing-library/react';
import { useLeaveGuard } from './use-leave-guard';

const mockOnAppLeave = jest.fn();
const mockUnblock = jest.fn();
const mockBlock = jest.fn<() => void, [unknown]>(() => mockUnblock);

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
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => jest.useRealTimers());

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

    const prompt = mockBlock.mock.calls[0][0] as () => false | undefined;
    const confirm = jest.spyOn(window, 'confirm');
    const go = jest.spyOn(window.history, 'go').mockImplementation();
    const guardedUrl = window.location.href;

    confirm.mockReturnValue(true);
    expect(prompt()).toBeUndefined();

    /* Declined and undone by the router: nothing else to do. */
    confirm.mockReturnValue(false);
    expect(prompt()).toBe(false);
    expect(confirm).toHaveBeenCalledWith('Leave?');
    jest.runAllTimers();
    expect(go).not.toHaveBeenCalled();

    /* Declined with the URL still changed and no entry index to tell the
    direction: the URL is put back in place. */
    window.history.pushState(null, '', '#/elsewhere');
    expect(prompt()).toBe(false);
    jest.runAllTimers();
    expect(window.location.href).toBe(guardedUrl);
    expect(go).not.toHaveBeenCalled();

    rerender({ active: false });

    expect(answerOf(1)).toEqual({ type: 'default' });
    expect(mockUnblock).toHaveBeenCalled();
  });

  it.each([
    ['a declined Back', 3, 1],
    ['a declined link', 5, -1],
  ])('steps over the history to undo %s', (_case, indexReached, delta) => {
    const navigation = { currentEntry: { index: 4 } };

    Object.defineProperty(window, 'navigation', {
      value: navigation,
      configurable: true,
    });
    jest.spyOn(window, 'confirm').mockReturnValue(false);

    const go = jest.spyOn(window.history, 'go').mockImplementation();
    const { unmount } = renderHook(() => useLeaveGuard(true, 'Leave?'));
    const prompt = mockBlock.mock.calls[0][0] as () => false | undefined;
    const guardedUrl = window.location.href;

    window.history.pushState(null, '', '#/elsewhere');
    navigation.currentEntry.index = indexReached;
    prompt();
    jest.runAllTimers();

    expect(go).toHaveBeenCalledWith(delta);

    unmount();
    window.history.replaceState(null, '', guardedUrl);
    delete (window as unknown as { navigation?: unknown }).navigation;
  });
});
