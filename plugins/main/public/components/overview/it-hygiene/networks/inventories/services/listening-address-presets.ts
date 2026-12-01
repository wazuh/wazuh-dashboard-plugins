import { i18n } from '@osd/i18n';
import { FilterInputPreset } from '../../../../../common/custom-search-bar/filter-input-presets';

export const LISTENING_ADDRESS_FIELD = 'source.ip';

/* The address field is mapped as ip: a term query accepts CIDR notation, and 0.0.0.0 also
matches its IPv4-mapped IPv6 form (::ffff:0.0.0.0). */
const ANY_NETWORK_ADDRESSES = ['0.0.0.0', '::'];
const LOCAL_ADDRESSES = ['127.0.0.0/8', '::1'];

const addressTerms = (addresses: string[]) =>
  addresses.map(address => ({ term: { [LISTENING_ADDRESS_FIELD]: address } }));

/**
 * Scopes of a listening address, from the address the socket is bound to.
 * A bool query with only should clauses needs at least one of them to match.
 */
export const LISTENING_ADDRESS_PRESETS: FilterInputPreset[] = [
  {
    id: 'any-network',
    label: i18n.translate(
      'wazuh.itHygiene.listenersFilters.sourceIp.presets.anyNetwork.label',
      { defaultMessage: 'Any network' },
    ),
    values: i18n.translate(
      'wazuh.itHygiene.listenersFilters.sourceIp.presets.anyNetwork.values',
      { defaultMessage: '0.0.0.0, ::' },
    ),
    description: i18n.translate(
      'wazuh.itHygiene.listenersFilters.sourceIp.presets.anyNetwork.description',
      {
        defaultMessage:
          'Listens on all the addresses of the endpoint: any network that reaches it can connect.',
      },
    ),
    query: { bool: { should: addressTerms(ANY_NETWORK_ADDRESSES) } },
  },
  {
    id: 'specific-address',
    label: i18n.translate(
      'wazuh.itHygiene.listenersFilters.sourceIp.presets.specificAddress.label',
      { defaultMessage: 'Specific address' },
    ),
    values: i18n.translate(
      'wazuh.itHygiene.listenersFilters.sourceIp.presets.specificAddress.values',
      { defaultMessage: 'Any other address' },
    ),
    description: i18n.translate(
      'wazuh.itHygiene.listenersFilters.sourceIp.presets.specificAddress.description',
      {
        defaultMessage:
          'Listens on one address of the endpoint: only the networks that reach that address can connect.',
      },
    ),
    query: {
      bool: {
        filter: [{ exists: { field: LISTENING_ADDRESS_FIELD } }],
        // eslint-disable-next-line camelcase -- OpenSearch query DSL clause
        must_not: addressTerms([...ANY_NETWORK_ADDRESSES, ...LOCAL_ADDRESSES]),
      },
    },
  },
  {
    id: 'local-only',
    label: i18n.translate(
      'wazuh.itHygiene.listenersFilters.sourceIp.presets.localOnly.label',
      { defaultMessage: 'Local only' },
    ),
    values: i18n.translate(
      'wazuh.itHygiene.listenersFilters.sourceIp.presets.localOnly.values',
      { defaultMessage: '127.0.0.0/8, ::1' },
    ),
    description: i18n.translate(
      'wazuh.itHygiene.listenersFilters.sourceIp.presets.localOnly.description',
      {
        defaultMessage:
          'Listens on a loopback address: only processes of the same endpoint can connect.',
      },
    ),
    query: { bool: { should: addressTerms(LOCAL_ADDRESSES) } },
  },
];
