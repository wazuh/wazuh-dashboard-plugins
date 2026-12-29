import { IRouter } from 'opensearch_dashboards/server';
import { schema } from '@osd/config-schema';
import {
  SBOM_AGENT_ROUTE,
  SBOM_DEFAULT_FORMAT,
  SBOM_DEFAULT_SPEC_VERSION,
  SBOM_FORMATS,
  SBOM_SPEC_VERSIONS,
  SbomFormat,
  SbomSpecVersion,
} from '../../common/sbom/constants';
import { buildCycloneDx } from '../lib/sbom/cyclonedx';
import { readAgentPackages } from '../lib/sbom/package-inventory';
import { SbomError } from '../lib/sbom/sbom-error';

const oneOf = <T extends string>(values: readonly T[], defaultValue: T) =>
  schema.string({
    defaultValue,
    validate: value =>
      (values as readonly string[]).includes(value)
        ? undefined
        : `must be one of: ${values.join(', ')}`,
  });

const getFileName = (
  agentName: string | undefined,
  agentId: string,
  format: SbomFormat,
) =>
  `${[agentName, agentId]
    .filter(Boolean)
    .join('-')
    .replace(/[^\w.-]+/g, '_')}.cdx.${format}`;

/**
 * CycloneDX SBOM of an agent. Reads the inventory as the user who calls it, so the
 * indexer applies their permissions, from the UI and from scripts alike.
 */
export function SbomRoutes(router: IRouter) {
  router.get(
    {
      path: `${SBOM_AGENT_ROUTE}/{agentId}`,
      validate: {
        params: schema.object({
          agentId: schema.string({
            maxLength: 128,
            validate: value =>
              /^[\w.-]+$/.test(value) ? undefined : 'must be an agent id',
          }),
        }),
        query: schema.object({
          format: oneOf(SBOM_FORMATS, SBOM_DEFAULT_FORMAT),
          specVersion: oneOf(SBOM_SPEC_VERSIONS, SBOM_DEFAULT_SPEC_VERSION),
          cluster: schema.maybe(
            schema.string({ minLength: 1, maxLength: 256 }),
          ),
        }),
      },
    },
    async (context, request, response) => {
      const { agentId } = request.params;
      const format = request.query.format as SbomFormat;
      const specVersion = request.query.specVersion as SbomSpecVersion;
      try {
        const packages = await readAgentPackages(
          context.core.opensearch.client.asCurrentUser,
          agentId,
          request.query.cluster,
        );
        const fileName = getFileName(
          packages[0].source.wazuh?.agent?.name,
          agentId,
          format,
        );
        return response.ok({
          body: buildCycloneDx({ agentId, packages, format, specVersion }),
          headers: {
            'content-type': `application/vnd.cyclonedx+${format}; version=${specVersion}; charset=utf-8`,
            'content-disposition': `attachment; filename="${fileName}"`,
          },
        });
      } catch (error) {
        return response.customError({
          statusCode: error instanceof SbomError ? error.statusCode : 500,
          body: { message: (error as Error).message },
        });
      }
    },
  );
}
