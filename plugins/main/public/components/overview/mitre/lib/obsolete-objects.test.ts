// The server API fields are snake_case
/* eslint-disable camelcase */
import { WzRequest } from '../../../../react-services/wz-request';
import {
  addCurrentObjectsFilter,
  CURRENT_OBJECTS_QUERY,
  fetchReplacement,
  getObsoleteStatus,
  getResourceOfStixId,
  isObjectShown,
  isObsolete,
  withCurrentObjectsFilter,
} from './obsolete-objects';

jest.mock('../../../../react-services/wz-request', () => ({
  WzRequest: { apiReq: jest.fn() },
}));

const apiReq = WzRequest.apiReq as jest.Mock;

const CURRENT = { deprecated: 0, revoked_by: null };
const DEPRECATED = { deprecated: 1, revoked_by: null };
const REVOKED = { deprecated: 0, revoked_by: 'attack-pattern--new' };

describe('getObsoleteStatus', () => {
  it.each([
    ['a current object', CURRENT, undefined],
    ['a deprecated object', DEPRECATED, 'deprecated'],
    ['a revoked object', REVOKED, 'revoked'],
    [
      'a revoked object also marked deprecated',
      { ...REVOKED, deprecated: 1 },
      'revoked',
    ],
    ['an object without the fields', {}, undefined],
    ['no object', undefined, undefined],
  ])('returns the status of %s', (_, item, expected) => {
    expect(getObsoleteStatus(item)).toBe(expected);
    expect(isObsolete(item)).toBe(Boolean(expected));
  });

  it('reads the boolean form of deprecated', () => {
    expect(getObsoleteStatus({ deprecated: true })).toBe('deprecated');
    expect(getObsoleteStatus({ deprecated: false })).toBeUndefined();
  });
});

describe('isObjectShown', () => {
  it('always shows a current object', () => {
    expect(isObjectShown(CURRENT, false)).toBe(true);
    expect(isObjectShown(CURRENT, false, 0)).toBe(true);
  });

  it('hides an obsolete object without findings unless asked for', () => {
    expect(isObjectShown(REVOKED, false)).toBe(false);
    expect(isObjectShown(DEPRECATED, false, 0)).toBe(false);
    expect(isObjectShown(REVOKED, true)).toBe(true);
  });

  it('shows an obsolete object that has findings', () => {
    expect(isObjectShown(REVOKED, false, 3)).toBe(true);
    expect(isObjectShown(DEPRECATED, false, 1)).toBe(true);
  });
});

describe('addCurrentObjectsFilter', () => {
  it('returns the filter alone when there is no query', () => {
    expect(addCurrentObjectsFilter()).toBe(CURRENT_OBJECTS_QUERY);
    expect(addCurrentObjectsFilter('')).toBe(CURRENT_OBJECTS_QUERY);
  });

  it('adds the filter to an AND query', () => {
    expect(addCurrentObjectsFilter('name~power;external_id~T1')).toBe(
      'name~power;external_id~T1;deprecated=false;revoked_by=null',
    );
  });

  it('adds the filter to every OR clause, as the server API does not group', () => {
    expect(
      addCurrentObjectsFilter('description~power,external_id~power,name~power'),
    ).toBe(
      'description~power;deprecated=false;revoked_by=null,' +
        'external_id~power;deprecated=false;revoked_by=null,' +
        'name~power;deprecated=false;revoked_by=null',
    );
  });

  it('keeps the parentheses of the query', () => {
    expect(addCurrentObjectsFilter('(name~a,name~b)')).toBe(
      '(name~a;deprecated=false;revoked_by=null,' +
        'name~b);deprecated=false;revoked_by=null',
    );
  });
});

describe('withCurrentObjectsFilter', () => {
  it('adds the filter to the params when obsolete objects are hidden', () => {
    expect(withCurrentObjectsFilter({ q: 'name~a', limit: 5 }, true)).toEqual({
      q: 'name~a;deprecated=false;revoked_by=null',
      limit: 5,
    });
    expect(withCurrentObjectsFilter({ limit: 5 }, true)).toEqual({
      q: CURRENT_OBJECTS_QUERY,
      limit: 5,
    });
  });

  it('keeps the params when obsolete objects are shown', () => {
    const params = { q: 'name~a', limit: 5 };
    expect(withCurrentObjectsFilter(params, false)).toBe(params);
  });
});

describe('getResourceOfStixId', () => {
  it.each([
    ['attack-pattern--1', 'techniques'],
    ['x-mitre-tactic--1', 'tactics'],
    ['course-of-action--1', 'mitigations'],
    ['intrusion-set--1', 'groups'],
    ['malware--1', 'software'],
    ['tool--1', 'software'],
    ['campaign--1', undefined],
    ['', undefined],
    [null, undefined],
  ])('maps %s to %s', (stixId, expected) => {
    expect(getResourceOfStixId(stixId)).toBe(expected);
  });
});

describe('fetchReplacement', () => {
  beforeEach(() => apiReq.mockReset());

  it('gets the object that replaces a revoked one', async () => {
    const item = { external_id: 'T1059.001', name: 'PowerShell' };
    apiReq.mockResolvedValue({ data: { data: { affected_items: [item] } } });

    await expect(fetchReplacement('attack-pattern--new')).resolves.toEqual({
      resource: 'techniques',
      item,
    });
    expect(apiReq).toHaveBeenCalledWith(
      'GET',
      '/mitre/techniques?technique_ids=attack-pattern--new',
      {},
    );
  });

  it('returns nothing when the replacement is not found', async () => {
    apiReq.mockResolvedValue({ data: { data: { affected_items: [] } } });
    await expect(fetchReplacement('tool--new')).resolves.toBeUndefined();
  });

  it('does not ask for an empty or unknown id', async () => {
    await expect(fetchReplacement(null)).resolves.toBeUndefined();
    await expect(fetchReplacement('campaign--1')).resolves.toBeUndefined();
    expect(apiReq).not.toHaveBeenCalled();
  });
});
