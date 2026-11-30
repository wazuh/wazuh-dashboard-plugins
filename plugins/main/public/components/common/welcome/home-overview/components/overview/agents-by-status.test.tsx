import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '../../test-utils/setup-home-overview-test';
import { AgentsByStatus } from './agents-by-status';
import { UI_DESCRIPTION_AGENT_STATUS } from '../../../../../../../common/constants';

// WzButtonPermissions pulls in a react-redux `useSelector` for RBAC checks —
// out of scope for this presentational widget's tests, so stub it down to a
// plain link/button.
jest.mock('../../../../permissions/button', () => ({
  WzButtonPermissions: ({
    children,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...rest}>{children}</a>
  ),
}));

describe('AgentsByStatus', () => {
  it('shows a "deploy new agent" prompt instead of counts when the fleet is empty', () => {
    const { container } = render(
      <AgentsByStatus
        data={{
          active: 0,
          disconnected: 0,
          pending: 0,
          neverConnected: 0,
          total: 0,
        }}
        deployAgentUrl='https://example.test/deploy'
      />,
    );
    expect(container.textContent).toContain(
      'This instance has no agents registered.',
    );
    const cta = screen.getByText('Deploy new agent').closest('a');
    expect(cta).toHaveAttribute('href', 'https://example.test/deploy');
    expect(screen.queryByText('agents active')).not.toBeInTheDocument();
  });

  it('shows the active/total headline and a distribution bar over all four statuses', () => {
    const { container } = render(
      <AgentsByStatus
        data={{
          active: 2,
          disconnected: 1,
          pending: 0,
          neverConnected: 3,
          total: 6,
        }}
        deployAgentUrl='https://example.test/deploy'
      />,
    );
    expect(container.textContent).toContain('2');
    expect(container.textContent).toContain('agents active');
    expect(screen.getByText('Disconnected')).toBeInTheDocument();
    expect(screen.getByText('Never connected')).toBeInTheDocument();
  });

  it('keeps every status count clickable through onStatusSelect', () => {
    const onStatusSelect = jest.fn();
    render(
      <AgentsByStatus
        data={{
          active: 2,
          disconnected: 1,
          pending: 0,
          neverConnected: 0,
          total: 3,
        }}
        deployAgentUrl='https://example.test/deploy'
        onStatusSelect={onStatusSelect}
      />,
    );
    fireEvent.click(screen.getByText('Disconnected').closest('button')!);
    expect(onStatusSelect).toHaveBeenCalledWith('disconnected');
  });

  describe('disconnected agents by reason', () => {
    const data = {
      active: 2,
      disconnected: 3,
      pending: 0,
      neverConnected: 0,
      total: 5,
      disconnectedByReason: [
        { reason: 3, count: 1 },
        { reason: 6, count: 1 },
        { reason: 'other', count: 1 },
      ],
    } as const;

    it('shows one entry per reason instead of disconnected', () => {
      render(
        <AgentsByStatus
          data={{
            ...data,
            disconnectedByReason: [...data.disconnectedByReason],
          }}
          deployAgentUrl='https://example.test/deploy'
        />,
      );
      expect(screen.getByText('Stopped')).toBeInTheDocument();
      expect(screen.getByText('Connection closed')).toBeInTheDocument();
      // Agents without a known reason keep the disconnected label
      expect(screen.getByText('Disconnected')).toBeInTheDocument();
      expect(screen.getByText('Active')).toBeInTheDocument();
    });

    it('selects the status and the reason', () => {
      const onStatusSelect = jest.fn();
      render(
        <AgentsByStatus
          data={{
            ...data,
            disconnectedByReason: [...data.disconnectedByReason],
          }}
          deployAgentUrl='https://example.test/deploy'
          onStatusSelect={onStatusSelect}
        />,
      );
      fireEvent.click(screen.getByText('Connection closed').closest('button')!);
      expect(onStatusSelect).toHaveBeenCalledWith('disconnected', 6);
      fireEvent.click(screen.getByText('Disconnected').closest('button')!);
      expect(onStatusSelect).toHaveBeenCalledWith('disconnected', 'other');
    });

    it('explains the reason in a tooltip on its legend entry', async () => {
      render(
        <AgentsByStatus
          data={{
            ...data,
            disconnectedByReason: [...data.disconnectedByReason],
          }}
          deployAgentUrl='https://example.test/deploy'
        />,
      );

      fireEvent.mouseOver(screen.getByText('Connection closed'));

      expect(
        await screen.findByRole('tooltip', { hidden: true }),
      ).toHaveTextContent('Connection closed without a shutdown message');
    });
  });

  it('explains each status in a tooltip on its legend entry', async () => {
    render(
      <AgentsByStatus
        data={{
          active: 2,
          disconnected: 1,
          pending: 0,
          neverConnected: 0,
          total: 3,
        }}
        deployAgentUrl='https://example.test/deploy'
      />,
    );

    fireEvent.mouseOver(screen.getByText('Pending'));

    expect(
      await screen.findByRole('tooltip', { hidden: true }),
    ).toHaveTextContent(UI_DESCRIPTION_AGENT_STATUS.pending);
  });

  it('shows the missing permissions when an empty fleet comes from missing agent:read', () => {
    const { container } = render(
      <AgentsByStatus
        data={{
          active: 0,
          disconnected: 0,
          pending: 0,
          neverConnected: 0,
          total: 0,
        }}
        deployAgentUrl='https://example.test/deploy'
        missingPermissions={[
          [
            { action: 'agent:read', resource: 'agent:id:*' },
            { action: 'agent:read', resource: 'agent:group:*' },
          ],
        ]}
      />,
    );
    expect(container.textContent).toContain('You have no permissions');
    expect(container.textContent).toContain('agent:id:*');
    expect(container.textContent).toContain('agent:group:*');
    expect(container.textContent).not.toContain(
      'This instance has no agents registered.',
    );
    expect(screen.queryByText('Deploy new agent')).not.toBeInTheDocument();
  });
});
