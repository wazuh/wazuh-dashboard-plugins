/* Strict IP address checks that accept only what an `ip` field of the indexer
takes as a literal value. Ranges (CIDR), zone ids and brackets are rejected. */

/** Four decimal octets from 0 to 255, without leading zeros. */
const IPV4 =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const IPV6_GROUP = /^[\da-f]{1,4}$/i;
const IPV6_GROUPS = 8;

export const isIpv4Address = (value: string): boolean => IPV4.test(value);

/**
 * Full or compressed (`::`) IPv6 address. The last 32 bits can be written as an
 * IPv4 address, as in `::ffff:127.0.0.1`.
 */
export const isIpv6Address = (value: string): boolean => {
  const halves = value.split('::');

  if (halves.length > 2) {
    return false;
  }

  const groups = halves.flatMap(half => (half ? half.split(':') : []));
  const last = groups[groups.length - 1];
  const hasIpv4Tail = last !== undefined && isIpv4Address(last);
  const hexGroups = hasIpv4Tail ? groups.slice(0, -1) : groups;

  if (!hexGroups.every(group => IPV6_GROUP.test(group))) {
    return false;
  }

  // An IPv4 tail takes the place of the last two groups
  const size = hexGroups.length + (hasIpv4Tail ? 2 : 0);

  // `::` stands for at least one group of zeros
  return halves.length === 2 ? size < IPV6_GROUPS : size === IPV6_GROUPS;
};

export const isIpAddress = (value: string): boolean =>
  isIpv4Address(value) || isIpv6Address(value);
