import React, { useState } from 'react';
import moment from 'moment';
import { i18n } from '@osd/i18n';
import {
  EuiAccordion,
  EuiButtonIcon,
  EuiCopy,
  EuiHealth,
  EuiIcon,
  EuiText,
  EuiTextColor,
  EuiToolTip,
} from '@elastic/eui';
import { formatUIDate } from '../../react-services/time-service';
import {
  DetailEntry,
  DetailGroup,
  DetailHealth,
  DetailNode,
  DetailValue,
} from './details';

const neverText = () =>
  i18n.translate('wazuh.serverReadiness.value.never', {
    defaultMessage: 'Never',
  });

/** Relative, with the exact date on hover. */
const TimeValue: React.FC<{ seconds: number }> = ({ seconds }) =>
  seconds > 0 ? (
    <EuiToolTip content={formatUIDate(seconds * 1000)}>
      <span tabIndex={0}>{moment.unix(seconds).fromNow()}</span>
    </EuiToolTip>
  ) : (
    <EuiTextColor color='subdued'>{neverText()}</EuiTextColor>
  );

/** Start and end of a hash, which is how people compare them, with the whole one to copy. */
const HashValue: React.FC<{ hash: string }> = ({ hash }) => (
  <span className='wzDaemonDetails__hash'>
    <EuiToolTip content={hash}>
      <code tabIndex={0}>
        {hash.length > 20 ? `${hash.slice(0, 8)}…${hash.slice(-8)}` : hash}
      </code>
    </EuiToolTip>
    <EuiCopy textToCopy={hash}>
      {copy => (
        <EuiButtonIcon
          iconType='copyClipboard'
          iconSize='s'
          color='text'
          onClick={copy}
          aria-label={i18n.translate('wazuh.serverReadiness.copyHash', {
            defaultMessage: 'Copy hash',
          })}
        />
      )}
    </EuiCopy>
  </span>
);

const HEALTH_COLORS: Record<DetailHealth, string> = {
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  subdued: 'subdued',
};

const Value: React.FC<{ value: DetailValue }> = ({ value }) => {
  switch (value.kind) {
    case 'boolean':
      return (
        <>
          {value.value
            ? i18n.translate('wazuh.serverReadiness.value.yes', {
                defaultMessage: 'Yes',
              })
            : i18n.translate('wazuh.serverReadiness.value.no', {
                defaultMessage: 'No',
              })}
        </>
      );
    case 'number':
      return <>{value.value.toLocaleString()}</>;
    case 'time':
      return <TimeValue seconds={value.value} />;
    case 'hash':
      return <HashValue hash={value.value} />;
    case 'status':
      return (
        <EuiHealth color={HEALTH_COLORS[value.health]}>
          <EuiText size='xs'>{value.label}</EuiText>
        </EuiHealth>
      );
    case 'text':
      return <>{value.value}</>;
    default:
      return <EuiTextColor color='subdued'>—</EuiTextColor>;
  }
};

const Fields: React.FC<{ nodes: DetailNode[] }> = ({ nodes }) => {
  const fields = nodes.filter(
    (node): node is Extract<DetailNode, { kind: 'field' }> =>
      node.kind === 'field',
  );
  if (!fields.length) {
    return null;
  }
  return (
    <EuiText size='xs'>
      <dl className='wzDaemonDetails__fields'>
        {fields.map(field => (
          <div
            key={field.key}
            className='wzDaemonDetails__field'
            data-test-subj='server-readiness-field'
          >
            <dt>
              <EuiTextColor color='subdued'>{field.label}</EuiTextColor>
            </dt>
            <dd>
              <Value value={field.value} />
            </dd>
          </div>
        ))}
      </dl>
    </EuiText>
  );
};

const Dot: React.FC<{ health?: DetailHealth }> = ({ health }) =>
  health ? (
    <EuiIcon
      type='dot'
      size='s'
      color={HEALTH_COLORS[health]}
      aria-hidden
      className='wzDaemonDetails__dot'
    />
  ) : (
    <span className='wzDaemonDetails__dot' />
  );

/** One line per entry; the line opens what it does not say. */
/** Groups and entries nest the details of any depth: they get the component that draws them. */
interface DetailsProps {
  nodes: DetailNode[];
  /** Keeps the ids of nested accordions unique. */
  path?: string;
}

type DetailsComponent = React.FC<DetailsProps>;

const EntryRow: React.FC<{
  entry: DetailEntry;
  path: string;
  Details: DetailsComponent;
}> = ({ entry, path, Details }) => {
  const [isOpen, setIsOpen] = useState(false);
  const expandable = entry.children.length > 0;
  const cells = (
    <>
      <span className='wzDaemonDetails__name'>
        <Dot health={entry.health} />
        <span className='wzDaemonDetails__ellipsis' title={entry.key}>
          {entry.key}
        </span>
      </span>
      <EuiTextColor
        color={
          entry.health && entry.health !== 'success'
            ? HEALTH_COLORS[entry.health]
            : 'default'
        }
      >
        {entry.status}
      </EuiTextColor>
      <EuiTextColor color='subdued'>
        {entry.time !== undefined &&
          (entry.time > 0
            ? moment.unix(entry.time).fromNow()
            : i18n.translate('wazuh.serverReadiness.value.neverSynced', {
                defaultMessage: 'Never synced',
              }))}
      </EuiTextColor>
      {expandable ? (
        <EuiIcon
          type={isOpen ? 'arrowDown' : 'arrowRight'}
          size='s'
          color='subdued'
          aria-hidden
        />
      ) : (
        <span />
      )}
    </>
  );
  return (
    <>
      {expandable ? (
        <button
          type='button'
          className='wzDaemonDetails__row wzDaemonDetails__row--button'
          aria-expanded={isOpen}
          onClick={() => setIsOpen(open => !open)}
          data-test-subj='server-readiness-entry'
        >
          {cells}
        </button>
      ) : (
        <div
          className='wzDaemonDetails__row'
          data-test-subj='server-readiness-entry'
        >
          {cells}
        </div>
      )}
      {expandable && isOpen && (
        <div className='wzDaemonDetails__entryDetails'>
          {/* The exact date of the time on the line, in the same list as the other fields. */}
          <Details
            nodes={[
              ...(entry.time !== undefined && entry.time > 0
                ? [
                    {
                      kind: 'field' as const,
                      key: 'time',
                      label: entry.timeLabel ?? '',
                      value: {
                        kind: 'text' as const,
                        value: formatUIDate(entry.time * 1000),
                      },
                    },
                  ]
                : []),
              ...entry.children,
            ]}
            path={path}
          />
        </div>
      )}
    </>
  );
};

const groupSummary = (group: DetailGroup) =>
  group.total !== undefined
    ? i18n.translate('wazuh.serverReadiness.group.summary', {
        defaultMessage: '{healthy} of {total} ready',
        values: { healthy: group.healthy, total: group.total },
      })
    : i18n.translate('wazuh.serverReadiness.group.count', {
        defaultMessage: '{count, plural, one {# entry} other {# entries}}',
        values: { count: group.entries.length },
      });

/** Opens by itself when something in it is wrong. */
const Group: React.FC<{
  group: DetailGroup;
  path: string;
  Details: DetailsComponent;
}> = ({ group, path, Details }) => (
  <EuiAccordion
    id={`wzDaemonDetails-${path}`}
    className='wzDaemonDetails__group'
    initialIsOpen={group.health === 'danger' || group.health === 'warning'}
    paddingSize='none'
    data-test-subj='server-readiness-group'
    buttonContent={
      <EuiText size='xs'>
        <strong>{group.label}</strong>
      </EuiText>
    }
    extraAction={
      <EuiText size='xs'>
        <EuiTextColor
          color={
            group.health && group.health !== 'success'
              ? HEALTH_COLORS[group.health]
              : 'subdued'
          }
        >
          {groupSummary(group)}
        </EuiTextColor>
      </EuiText>
    }
  >
    <EuiText size='xs'>
      <div className='wzDaemonDetails__rows'>
        {group.entries.map(entry => (
          <EntryRow
            Details={Details}
            key={entry.key}
            entry={entry}
            path={`${path}-${entry.key}`}
          />
        ))}
      </div>
    </EuiText>
  </EuiAccordion>
);

/** Fields as label and value; groups and sections below them, nested as deep as they come. */
export const DaemonDetails: React.FC<DetailsProps> = ({
  nodes,
  path = 'root',
}) => (
  <div className='wzDaemonDetails'>
    <Fields nodes={nodes} />
    {nodes.map(node => {
      const nodePath = `${path}-${node.key}`;
      if (node.kind === 'group') {
        return (
          <Group
            key={node.key}
            group={node}
            path={nodePath}
            Details={DaemonDetails}
          />
        );
      }
      if (node.kind === 'section') {
        return (
          <div
            key={node.key}
            className='wzDaemonDetails__section'
            data-test-subj='server-readiness-section'
          >
            <EuiText size='xs'>
              <strong>{node.label}</strong>
            </EuiText>
            <DaemonDetails nodes={node.children} path={nodePath} />
          </div>
        );
      }
      return null;
    })}
  </div>
);
