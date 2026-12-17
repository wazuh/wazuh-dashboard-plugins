import { i18n } from '@osd/i18n';
import { getDataPlugin } from '../../../../kibana-services';
import { getHttpStatus } from '../../query-error/classify-query-error';
import {
  ErrorDataSourceIndexerUnavailable,
  ErrorDataSourceNotFound,
} from '../../../../utils/errors';
import {
  PatternDataSourceRepository,
  tParsedIndexPattern,
} from './pattern-data-source-repository';

/**
 * Returns the HTTP status when the indexer did not answer the read of the index pattern (server
 * error), as opposed to the index pattern not existing. A 401 is not included: the security plugin
 * intercepts it in the browser and reloads the page or logs the user out, as the session expired.
 */
export const getIndexerAccessErrorStatus = (
  rawError: unknown,
): number | undefined => {
  const status = getHttpStatus(rawError);
  return typeof status === 'number' && status >= 500 ? status : undefined;
};

export const createPatternDataSourceRepositoryUseValue = (
  indexPattern: string,
) => {
  return class PatternDataSourceRepositoryUseSettingValue extends PatternDataSourceRepository {
    constructor() {
      super();
    }

    // TODO: this seems that is not used. Research to ensure if can be removed
    async get(id: string) {
      let compatibleIndexPattern;
      try {
        compatibleIndexPattern = await getDataPlugin().indexPatterns.get(id);
        return [compatibleIndexPattern];
      } catch (e) {}
      if (compatibleIndexPattern) {
        return compatibleIndexPattern;
      } else {
        throw new Error('Index pattern not found');
      }
    }

    /**
     * Get all the compatible index patterns. This searches by provided ID by the indexPattern parameter
     * @returns
     */
    async getAll() {
      /* WORKAROUND: Get the index pattern with the provided ID (indexPattern variable) using the
      indePatterns.get service. This could use the cached value avoiding the request. This returns the index pattern interface instead of the defined in the typing related to saved object. In the flow of the data usage, this seems to require the .id and .title fields that are provided in the indexPattern interfacte too. So for this case, both interfaces seems to be compatibles. The index pattern data (despite this is obtained using the indexPattern.get service) is obtained in plugins/main/public/components/common/data-source/pattern/pattern-data-source-factory.ts (await dataSource.init()).

      The data source could be refactored to be based in the index pattern interface instead of saved object + index pattern interfaces.
      */
      let compatibleIndexPattern;
      try {
        compatibleIndexPattern = await getDataPlugin().indexPatterns.get(
          indexPattern,
        );
        return [compatibleIndexPattern];
      } catch (e) {
        const status = getIndexerAccessErrorStatus(e);
        if (status) {
          throw new ErrorDataSourceIndexerUnavailable(
            i18n.translate(
              'wazuh.common.dataSource.indexerUnavailableError.message',
              {
                defaultMessage:
                  'The dashboard could not read the index pattern [id: {id}] from the indexer (HTTP status {status}). Check that the indexer is reachable and that the dashboard can log in to it: after a password change of the indexer user the dashboard uses, update the password in the dashboard keystore and restart the dashboard.',
                values: { id: indexPattern, status },
              },
            ),
            { indexPatternId: indexPattern, status },
          );
        }
      }
      return [];
    }

    async getDefault(
      dataSources: tParsedIndexPattern[],
    ): Promise<tParsedIndexPattern | null> {
      // This gets the index pattern obtained by getAll method
      const [dataSource] = dataSources;

      if (!dataSource) {
        throw new ErrorDataSourceNotFound(
          i18n.translate(
            'wazuh.common.dataSource.indexPatternNotFoundError.message',
            {
              defaultMessage:
                'Index pattern [id: {id}] not found. Check if it exists or create one in Dashboard management > Dashboards Management > Index patterns. If no matching indices are available, data collection may be disabled or failing.',
              values: { id: indexPattern },
            },
          ),
          { indexPatternId: indexPattern },
        );
      }
      return dataSource;
    }

    setDefault(dataSource: tParsedIndexPattern) {
      return;
    }
  };
};
