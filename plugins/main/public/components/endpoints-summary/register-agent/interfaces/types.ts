import { tOperatingSystem } from '../config/os-commands-definitions';
import { MintedEnrollmentToken } from '../../../../services/enrollment-tokens';

interface RegisterAgentData {
  icon: string;
  title: tOperatingSystem['name'];
  /* The name shown to the user; `title` is the key of its commands. */
  label: string;
  architecture: tOperatingSystem['architecture'][];
}

/* The token the wizard deploys with: either one it just minted or one the
operator kept from an earlier mint and pasted back in. Only a minted one carries
metadata -- a stored token is just its text, so its lifetime, its address and
how many enrollments it has left cannot be shown or re-checked here. The
manager is what rejects an expired or exhausted one, at enrollment time. */
type EnrollmentToken =
  /* `inUse` lists the advanced options it was minted with, as the step shows
  them: editing them afterwards only affects the next token. */
  | ({ source: 'generated'; inUse?: string[] } & MintedEnrollmentToken)
  | { source: 'existing'; token: string };

export type { RegisterAgentData, EnrollmentToken };
