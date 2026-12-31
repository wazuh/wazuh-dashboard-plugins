import useObservable from 'react-use/lib/useObservable';
import { getCore } from '../../../kibana-services';

const NO_APPLICATIONS: ReadonlyMap<string, unknown> = new Map();

/** Applications registered by every plugin, to link only the ones that exist. */
export const useApplications = (): ReadonlyMap<string, unknown> =>
  useObservable(getCore().application.applications$, NO_APPLICATIONS);
