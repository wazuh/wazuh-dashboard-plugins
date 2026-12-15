import { TAB_VIEW_ID_EVENTS } from '../../../../../../common/constants';

/**
 * Builds the hash path of the MITRE ATT&CK module that opens the Findings tab
 * for an agent, with the already serialized filters in the global state.
 */
export const getMitreFindingsPath = (agentId: string, filtersParam: string) =>
  `#/overview?tab=mitre&tabView=${TAB_VIEW_ID_EVENTS}&agentId=${agentId}&_g=${filtersParam}`;
