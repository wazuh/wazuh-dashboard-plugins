import { upgradeStatusState } from './upgrade-status-state';

describe('upgradeStatusState', () => {
  afterEach(() => {
    upgradeStatusState.reset();
    window.sessionStorage.clear();
  });

  it('has nothing pending by default', () => {
    expect(upgradeStatusState.hasPending()).toBe(false);
    expect(upgradeStatusState.getPendingAgents()).toEqual([]);
  });

  it('tracks agents and stamps a trackedAtMs', () => {
    const before = Date.now();
    upgradeStatusState.trackUpgrade([{ id: '001', version: '4.5.0' }]);
    const after = Date.now();

    expect(upgradeStatusState.hasPending()).toBe(true);
    const [pending] = upgradeStatusState.getPendingAgents();
    expect(pending.id).toBe('001');
    expect(pending.version).toBe('4.5.0');
    expect(pending.trackedAtMs).toBeGreaterThanOrEqual(before);
    expect(pending.trackedAtMs).toBeLessThanOrEqual(after);
  });

  it('accumulates agents across multiple trackUpgrade calls', () => {
    upgradeStatusState.trackUpgrade([{ id: '001', version: '4.5.0' }]);
    upgradeStatusState.trackUpgrade([{ id: '002', version: '4.5.0' }]);

    expect(
      upgradeStatusState.getPendingAgents().map(agent => agent.id),
    ).toEqual(['001', '002']);
  });

  it('does not duplicate an agent already being tracked', () => {
    upgradeStatusState.trackUpgrade([{ id: '001', version: '4.5.0' }]);
    upgradeStatusState.trackUpgrade([{ id: '001', version: '4.5.0' }]);

    expect(upgradeStatusState.getPendingAgents()).toHaveLength(1);
  });

  it('removeAgents drops only the given ids', () => {
    upgradeStatusState.trackUpgrade([
      { id: '001', version: '4.5.0' },
      { id: '002', version: '4.5.0' },
    ]);

    upgradeStatusState.removeAgents(['001']);

    expect(
      upgradeStatusState.getPendingAgents().map(agent => agent.id),
    ).toEqual(['002']);
  });

  it('trackUpgrade with an empty list is a no-op', () => {
    upgradeStatusState.trackUpgrade([{ id: '001', version: '4.5.0' }]);
    upgradeStatusState.trackUpgrade([]);

    expect(upgradeStatusState.getPendingAgents()).toHaveLength(1);
  });

  it('stores the tracked agents in sessionStorage', () => {
    upgradeStatusState.trackUpgrade([{ id: '001', version: '4.5.0' }]);

    expect(
      JSON.parse(
        window.sessionStorage.getItem('wz-pending-agent-upgrades') || '[]',
      ).map(agent => agent.id),
    ).toEqual(['001']);
  });

  it('restores the tracked agents after a page reload', async () => {
    const stored = [{ id: '001', version: '4.5.0', trackedAtMs: 1 }];
    window.sessionStorage.setItem(
      'wz-pending-agent-upgrades',
      JSON.stringify(stored),
    );

    jest.resetModules();
    const { upgradeStatusState: reloadedState } = await import(
      './upgrade-status-state'
    );
    expect(reloadedState.getPendingAgents()).toEqual(stored);
  });

  it('ignores a malformed stored value', async () => {
    window.sessionStorage.setItem('wz-pending-agent-upgrades', '{bad');

    jest.resetModules();
    const { upgradeStatusState: reloadedState } = await import(
      './upgrade-status-state'
    );
    expect(reloadedState.hasPending()).toBe(false);
  });

  it('reset clears all tracked agents', () => {
    upgradeStatusState.trackUpgrade([{ id: '001', version: '4.5.0' }]);
    upgradeStatusState.reset();

    expect(upgradeStatusState.hasPending()).toBe(false);
  });

  describe('subscribe', () => {
    it('notifies subscribers when an agent is tracked', () => {
      const listener = jest.fn();
      upgradeStatusState.subscribe(listener);

      upgradeStatusState.trackUpgrade([{ id: '001', version: '4.5.0' }]);

      expect(listener).toHaveBeenCalledTimes(1);
    });

    it('does not notify when trackUpgrade only contains already-tracked agents', () => {
      upgradeStatusState.trackUpgrade([{ id: '001', version: '4.5.0' }]);
      const listener = jest.fn();
      upgradeStatusState.subscribe(listener);

      upgradeStatusState.trackUpgrade([{ id: '001', version: '4.5.0' }]);

      expect(listener).not.toHaveBeenCalled();
    });

    it('notifies subscribers when agents are removed', () => {
      upgradeStatusState.trackUpgrade([{ id: '001', version: '4.5.0' }]);
      const listener = jest.fn();
      upgradeStatusState.subscribe(listener);

      upgradeStatusState.removeAgents(['001']);

      expect(listener).toHaveBeenCalledTimes(1);
    });

    it('notifies subscribers on reset', () => {
      const listener = jest.fn();
      upgradeStatusState.subscribe(listener);

      upgradeStatusState.reset();

      expect(listener).toHaveBeenCalledTimes(1);
    });

    it('stops notifying once unsubscribed', () => {
      const listener = jest.fn();
      const unsubscribe = upgradeStatusState.subscribe(listener);
      unsubscribe();

      upgradeStatusState.trackUpgrade([{ id: '001', version: '4.5.0' }]);

      expect(listener).not.toHaveBeenCalled();
    });
  });
});
