/*
 * MITRE ATT&CK objects that MITRE retired. The server API returns them next to the current ones:
 * `deprecated` is 0 or 1, and `revoked_by` holds the STIX ID of the object that replaces a revoked
 * one. Revoked objects keep `deprecated` at 0, so both fields have to be checked.
 */
import { getMitreResourcesByIds } from './get-mitre-resources-by-ids';

export type MitreResourceId =
  | 'techniques'
  | 'tactics'
  | 'mitigations'
  | 'groups'
  | 'software';

export type MitreObsoleteFields = {
  id?: string;
  deprecated?: number | boolean | null;
  revoked_by?: string | null;
};

export type ObsoleteStatus = 'deprecated' | 'revoked';

/**
 * `q` that keeps only the current objects. The server API needs to read `false` for `deprecated`
 * and `null` as "no value" for `revoked_by`.
 */
export const CURRENT_OBJECTS_QUERY = 'deprecated=false;revoked_by=null';

export const isRevoked = (item?: MitreObsoleteFields | null) =>
  Boolean(item?.revoked_by);

export const isDeprecated = (item?: MitreObsoleteFields | null) =>
  Boolean(item?.deprecated);

export const isObsolete = (item?: MitreObsoleteFields | null) =>
  isRevoked(item) || isDeprecated(item);

/** A revoked object has a replacement, so being revoked wins over being deprecated. */
export const getObsoleteStatus = (
  item?: MitreObsoleteFields | null,
): ObsoleteStatus | undefined => {
  if (isRevoked(item)) {
    return 'revoked';
  }
  return isDeprecated(item) ? 'deprecated' : undefined;
};

/**
 * Whether an item of a list is shown: obsolete items only when asked for, or when they have
 * findings, so the findings of an old rule stay where they belong.
 */
export const isObjectShown = (
  item: MitreObsoleteFields | null | undefined,
  showObsolete: boolean,
  findings = 0,
) => showObsolete || findings > 0 || !isObsolete(item);

/**
 * Adds the current objects filter to a `q`. The server API reads `q` as OR clauses (`,`) of AND
 * clauses (`;`) and does not group by parentheses, so the filter goes into every OR clause.
 */
export const addCurrentObjectsFilter = (q?: string) =>
  q
    ? q
        .split(',')
        .map(clause => `${clause};${CURRENT_OBJECTS_QUERY}`)
        .join(',')
    : CURRENT_OBJECTS_QUERY;

/** Request params of a list, with the current objects filter when obsolete objects are hidden. */
export const withCurrentObjectsFilter = <T extends { q?: string }>(
  params: T,
  hideObsolete: boolean,
): T =>
  hideObsolete ? { ...params, q: addCurrentObjectsFilter(params.q) } : params;

const RESOURCE_OF_STIX_TYPE: Record<string, MitreResourceId> = {
  'attack-pattern': 'techniques',
  'x-mitre-tactic': 'tactics',
  'course-of-action': 'mitigations',
  'intrusion-set': 'groups',
  malware: 'software',
  tool: 'software',
};

/** Resource of a STIX ID (`attack-pattern--…` → `techniques`), or undefined. */
export const getResourceOfStixId = (
  stixId?: string | null,
): MitreResourceId | undefined =>
  stixId ? RESOURCE_OF_STIX_TYPE[stixId.split('--')[0]] : undefined;

export type MitreReplacement<T> = { resource: MitreResourceId; item: T };

/** Gets the object that replaces a revoked one, from its `revoked_by` value. */
export const fetchReplacement = async <
  T extends { external_id: string; name: string },
>(
  revokedBy?: string | null,
): Promise<MitreReplacement<T> | undefined> => {
  const resource = getResourceOfStixId(revokedBy);
  if (!revokedBy || !resource) {
    return undefined;
  }
  const [item] = await getMitreResourcesByIds<T>(resource, [revokedBy]);
  return item ? { resource, item } : undefined;
};
