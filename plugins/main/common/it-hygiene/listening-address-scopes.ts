/* Scopes of a listening address, from the address the socket is bound to. The Source IP quick
filter of the listeners (listening-address-presets.ts) matches them with a query, and the
"Listening address scope" chart
(it-hygiene-networks-inventories-services-dashboard-tab.ndjson) repeats them in KQL. The test of
that dashboard builds the expected KQL from these values, so change both together. */

export const LISTENING_ADDRESS_FIELD = 'source.ip';

/* The address field is mapped as ip: a term query accepts CIDR notation, and 0.0.0.0 also
matches its IPv4-mapped IPv6 form (::ffff:0.0.0.0). */
export const ANY_NETWORK_ADDRESSES = ['0.0.0.0', '::'];
export const LOCAL_ADDRESSES = ['127.0.0.0/8', '::1'];
