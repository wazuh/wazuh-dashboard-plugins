import { useCallback, useEffect, useMemo, useState } from 'react';
import { getDataPlugin } from '../../../kibana-services';
import { WAZUH_FINDINGS_PATTERN } from '../../../../common/constants';
import { COMMON_FIELDS } from '../constants';
import type { FindingField } from '../types';

interface IndexPatternField extends FindingField {
  searchable?: boolean;
}

const SUPPORTED_TYPES = ['string', 'number', 'ip', 'boolean'];

/** Fields that a condition can use: the common ones first, then the rest of the findings. */
export const useFindingFields = () => {
  const [others, setOthers] = useState<FindingField[]>([]);

  useEffect(() => {
    let current = true;
    getDataPlugin()
      .indexPatterns.get(WAZUH_FINDINGS_PATTERN)
      .then(({ fields }: { fields: IndexPatternField[] }) => {
        if (current) {
          const common = COMMON_FIELDS.map(({ name }) => name);
          setOthers(
            [...fields]
              .filter(
                ({ name, type, searchable }) =>
                  searchable &&
                  SUPPORTED_TYPES.includes(type) &&
                  !name.startsWith('_') &&
                  !common.includes(name),
              )
              .map(({ name, type }) => ({ name, type }))
              .sort((a, b) => a.name.localeCompare(b.name)),
          );
        }
      })
      // The common fields are enough to work without the index pattern.
      .catch(() => {});
    return () => {
      current = false;
    };
  }, []);

  const types = useMemo(
    () =>
      new Map(
        [...COMMON_FIELDS, ...others].map(({ name, type }) => [name, type]),
      ),
    [others],
  );
  const getFieldType = useCallback(
    (field: string) => types.get(field),
    [types],
  );

  return { others, getFieldType };
};
