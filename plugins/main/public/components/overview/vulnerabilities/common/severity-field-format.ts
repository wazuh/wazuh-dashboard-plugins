import { i18n } from '@osd/i18n';
import { fieldFormats } from '../../../../../../../src/plugins/data/public';
import { DisplayFieldFormats } from '../../../common/dashboards/use-display-field-formats';
import { MISSING_VULNERABILITY_SEVERITY } from '../../../common/wazuh-discover/render-columns';

/** Label of the severity of a CVE under evaluation, which the scanner stores as "-". */
export const UNDER_EVALUATION_SEVERITY_LABEL = i18n.translate(
  'wazuh.vulnerabilityDetection.severityFieldFormat.underEvaluation',
  { defaultMessage: 'Under evaluation' },
);

/**
 * Formats the views of the module apply while they are shown: the native static lookup format
 * names the "-" severity, so the charts and the table show the label instead of the dash.
 */
export const vulnerabilitySeverityFieldFormats: DisplayFieldFormats = {
  'vulnerability.severity': {
    type: fieldFormats.StaticLookupFormat,
    params: {
      lookupEntries: [
        {
          key: MISSING_VULNERABILITY_SEVERITY,
          value: UNDER_EVALUATION_SEVERITY_LABEL,
        },
      ],
      unknownKeyValue: null,
    },
  },
};
