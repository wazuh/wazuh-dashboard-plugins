import React, { useState } from 'react';
import { i18n } from '@osd/i18n';
import { connect } from 'react-redux';
import {
  EuiContextMenuItem,
  EuiContextMenuPanel,
  EuiPopover,
} from '@elastic/eui';
import { getHttp } from '../../../../kibana-services';
import * as FileSaver from '../../../../services/file-saver';
import {
  SBOM_AGENT_ROUTE,
  SBOM_FORMATS,
  SbomFormat,
} from '../../../../../common/sbom/constants';
import { AppState } from '../../../../react-services/app-state';
import {
  ErrorFactory,
  ErrorHandler,
  HttpError,
} from '../../../../react-services/error-management';
import { WzButton } from '../../../common/buttons';
import { useAsyncAction } from '../../hooks';

interface ButtonDownloadSbomProps {
  agent?: { id?: string; name?: string };
}

const mapStateToProps = state => ({
  agent: state.appStateReducers.currentAgentData,
});

/**
 * Downloads the CycloneDX SBOM of the selected agent: all its packages, whatever the
 * filters of the table are.
 */
export const ButtonDownloadSbom = connect(mapStateToProps)(
  ({ agent }: ButtonDownloadSbomProps) => {
    const [isOpen, setIsOpen] = useState(false);
    const agentId = agent?.id;

    const download = useAsyncAction(
      async (format: SbomFormat) => {
        setIsOpen(false);
        try {
          const sbom: unknown = await getHttp().get(
            `${SBOM_AGENT_ROUTE}/${encodeURIComponent(agentId as string)}`,
            // The cluster of the page: another one can have an agent with this id
            { query: { format, cluster: AppState.getClusterInfo().cluster } },
          );
          // The HTTP client parses every response that is valid JSON
          const content =
            typeof sbom === 'string' ? sbom : JSON.stringify(sbom, null, 2);
          FileSaver.saveAs(
            new Blob([content], {
              type: `application/vnd.cyclonedx+${format}`,
            }),
            `${agent?.name}-${agentId}.cdx.${format}`,
          );
        } catch (error) {
          ErrorHandler.handleError(
            ErrorFactory.create(HttpError, {
              error,
              message: i18n.translate('wazuh.common.downloadSbom.error', {
                defaultMessage: 'Error downloading the SBOM',
              }),
            }),
          );
        }
      },
      [agentId, agent?.name],
    );

    return (
      <EuiPopover
        isOpen={isOpen}
        closePopover={() => setIsOpen(false)}
        panelPaddingSize='none'
        anchorPosition='downCenter'
        button={
          <WzButton
            buttonType='empty'
            iconType='importAction'
            isLoading={download.running}
            isDisabled={!agentId}
            onClick={() => setIsOpen(open => !open)}
            tooltip={{
              position: 'top',
              content: agentId
                ? i18n.translate('wazuh.common.downloadSbom.tooltip', {
                    defaultMessage:
                      'Software bill of materials (CycloneDX) with all the packages of the agent',
                  })
                : i18n.translate('wazuh.common.downloadSbom.noAgentTooltip', {
                    defaultMessage:
                      'Select an agent with Explore agent to download its SBOM',
                  }),
            }}
          >
            {i18n.translate('wazuh.common.downloadSbom.button', {
              defaultMessage: 'Download SBOM',
            })}
          </WzButton>
        }
      >
        <EuiContextMenuPanel
          items={SBOM_FORMATS.map(format => (
            <EuiContextMenuItem
              key={format}
              icon='document'
              onClick={() => download.run(format)}
            >
              {i18n.translate('wazuh.common.downloadSbom.format', {
                defaultMessage: 'CycloneDX {format}',
                values: { format: format.toUpperCase() },
              })}
            </EuiContextMenuItem>
          ))}
        />
      </EuiPopover>
    );
  },
);
