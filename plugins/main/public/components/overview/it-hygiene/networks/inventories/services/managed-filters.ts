import { i18n } from '@osd/i18n';
import { LISTENING_ADDRESS_PRESETS } from './listening-address-presets';

// IPv4 and IPv6 addresses only have digits, hexadecimal letters, dots and colons
const IP_ADDRESS_CHARACTERS = /^[\da-f.:]+$/i;

export default [
  {
    type: 'multiSelectInput',
    key: 'source.ip',
    placeholder: i18n.translate(
      'wazuh.itHygiene.listenersFilters.sourceIp.placeholder',
      { defaultMessage: 'Source IP' },
    ),
    presets: LISTENING_ADDRESS_PRESETS,
    validate: (value: string) =>
      !value || IP_ADDRESS_CHARACTERS.test(value)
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
