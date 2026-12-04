import { i18n } from '@osd/i18n';
import { isIpAddress } from '../../../../../../../common/services/ip-address';
import {
  LISTENING_ADDRESS_FIELD,
  LISTENING_ADDRESS_PRESETS,
} from './listening-address-presets';

export default [
  {
    type: 'multiSelectInput',
    key: LISTENING_ADDRESS_FIELD,
    placeholder: i18n.translate(
      'wazuh.itHygiene.listenersFilters.sourceIp.placeholder',
      { defaultMessage: 'Source IP' },
    ),
    presets: LISTENING_ADDRESS_PRESETS,
    presetsTitle: i18n.translate(
      'wazuh.itHygiene.listenersFilters.sourceIp.presetsTitle',
      { defaultMessage: 'Scope' },
    ),
    validate: (value: string) =>
      !value || isIpAddress(value)
        ? undefined
        : i18n.translate(
            'wazuh.itHygiene.listenersFilters.sourceIp.validationError',
            { defaultMessage: 'Enter an IPv4 or IPv6 address' },
          ),
  },
  {
    type: 'multiSelectInput',
    key: 'source.port',
    placeholder: i18n.translate(
      'wazuh.itHygiene.listenersFilters.sourcePort.placeholder',
      { defaultMessage: 'Source port' },
    ),
    validate: value =>
      !value || /^\d+$/.test(value)
        ? undefined
        : i18n.translate(
            'wazuh.itHygiene.listenersFilters.sourcePort.validationError',
            { defaultMessage: 'Only numbers are allowed' },
          ),
  },
  {
    type: 'multiSelect',
    key: 'network.transport',
    placeholder: i18n.translate(
      'wazuh.itHygiene.listenersFilters.transportProtocol.placeholder',
      { defaultMessage: 'Transport protocol' },
    ),
  },
  {
    type: 'multiSelect',
    key: 'process.name',
    placeholder: i18n.translate(
      'wazuh.itHygiene.listenersFilters.processName.placeholder',
      { defaultMessage: 'Process name' },
    ),
  },
];
