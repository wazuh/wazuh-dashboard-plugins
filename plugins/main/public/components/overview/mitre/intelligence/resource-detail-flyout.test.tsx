// The server API fields are snake_case
/* eslint-disable camelcase */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { WzRequest } from '../../../../react-services/wz-request';
import NavigationService from '../../../../react-services/navigation-service';
import { ModuleMitreAttackIntelligenceFlyout } from './resource_detail_flyout';

jest.mock('../../../../react-services/wz-request', () => ({
  WzRequest: { apiReq: jest.fn() },
}));
jest.mock('../../../../react-services', () => ({
  WzRequest: { apiReq: jest.fn() },
  formatUIDate: (value: string) => value,
}));
jest.mock('../../../../react-services/common-services', () => ({
  getErrorOrchestrator: () => ({ handleError: jest.fn() }),
}));
jest.mock('../../../../react-services/navigation-service', () => {
  const instance = { updateAndNavigateSearchParams: jest.fn() };
  return { __esModule: true, default: { getInstance: () => instance } };
});
jest.mock('../../../common/flyouts', () => ({
  WzFlyout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
jest.mock('../../../common/util', () => ({
  Markdown: ({ markdown }: { markdown: string }) => <div>{markdown}</div>,
}));
jest.mock('../../../wz-link/wz-link', () => ({
  WzLink: ({ children }: { children: React.ReactNode }) => (
    <span>{children}</span>
  ),
}));

const apiReq = WzRequest.apiReq as jest.Mock;

const bySubj = (subj: string) =>
  document.querySelector(`[data-test-subj="${subj}"]`);
const navigate = NavigationService.getInstance()
  .updateAndNavigateSearchParams as jest.Mock;

const NEW_GROUP = {
  id: 'intrusion-set--new',
  external_id: 'G0100',
  name: 'New group',
};

const renderFlyout = (details: object, onSelectResource = jest.fn()) =>
  render(
    <ModuleMitreAttackIntelligenceFlyout
      details={details}
      closeFlyout={jest.fn()}
      onSelectResource={onSelectResource}
    />,
  );

describe('ModuleMitreAttackIntelligenceFlyout', () => {
  beforeEach(() => {
    apiReq.mockReset();
    navigate.mockReset();
  });

  it('opens the object that replaces a revoked one', async () => {
    apiReq.mockResolvedValue({
      data: { data: { affected_items: [NEW_GROUP] } },
    });
    const onSelectResource = jest.fn();
    renderFlyout(
      {
        id: 'intrusion-set--old',
        external_id: 'G0001',
        name: 'Old group',
        deprecated: 0,
        revoked_by: 'intrusion-set--new',
      },
      onSelectResource,
    );

    expect(
      screen.getByText('This group is revoked in MITRE ATT&CK.'),
    ).toBeTruthy();
    fireEvent.click(await screen.findByText('G0100'));
    expect(apiReq).toHaveBeenCalledWith(
      'GET',
      '/mitre/groups?group_ids=intrusion-set--new',
      {},
    );
    expect(navigate).toHaveBeenCalledWith({
      tabRedirect: 'groups',
      idToRedirect: 'G0100',
      nameToRedirect: null,
    });
    expect(onSelectResource).toHaveBeenCalledWith(NEW_GROUP);
  });

  it('warns about a deprecated object', () => {
    renderFlyout({
      id: 'course-of-action--old',
      external_id: 'T1086',
      name: 'PowerShell Mitigation',
      deprecated: 1,
    });

    expect(bySubj('mitreObsoleteCallout-deprecated')).toBeTruthy();
  });

  it('has no warning for a current object', () => {
    renderFlyout({
      id: 'intrusion-set--current',
      external_id: 'G0002',
      name: 'Current group',
      deprecated: 0,
    });

    expect(bySubj('mitreObsoleteCallout-deprecated')).toBe(null);
    expect(bySubj('mitreObsoleteCallout-revoked')).toBe(null);
    expect(apiReq).not.toHaveBeenCalled();
  });
});
