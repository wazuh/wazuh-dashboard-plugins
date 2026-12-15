import { TAB_VIEW_ID_EVENTS } from '../../../../../../common/constants';
import { getMitreFindingsPath } from './mitre-findings-path';

describe('getMitreFindingsPath', () => {
  it('targets the Findings tab of the MITRE ATT&CK module', () => {
    const path = getMitreFindingsPath('511', '(filters:!())');

    expect(TAB_VIEW_ID_EVENTS).toBe('findings');
    expect(path).toBe(
      '#/overview?tab=mitre&tabView=findings&agentId=511&_g=(filters:!())',
    );
    expect(path).not.toContain('tabView=events');
  });
});
