import { isIpAddress, isIpv4Address, isIpv6Address } from './ip-address';

describe('isIpv4Address', () => {
  it.each(['0.0.0.0', '127.0.0.1', '10.0.0.1', '255.255.255.255'])(
    'accepts %s',
    value => {
      expect(isIpv4Address(value)).toBe(true);
    },
  );

  it.each([
    '',
    '10.0.0.',
    '1.2',
    '1.2.3.4.5',
    '256.0.0.1',
    '01.2.3.4',
    '10.0.0.1/8',
    ' 10.0.0.1',
  ])('rejects "%s"', value => {
    expect(isIpv4Address(value)).toBe(false);
  });
});

describe('isIpv6Address', () => {
  it.each([
    '::',
    '::1',
    '1::',
    'fe80::1',
    '2001:DB8::1',
    '2001:0db8:0000:0000:0000:0000:0000:0001',
    '1:2:3:4:5:6:7::',
    '::ffff:127.0.0.1',
    '::127.0.0.1',
    '1:2:3:4:5:6:1.2.3.4',
  ])('accepts %s', value => {
    expect(isIpv6Address(value)).toBe(true);
  });

  it.each([
    '',
    'cafe',
    ':::',
    'a:b:c',
    'cafe:cafe:cafe',
    '1::2::3',
    '12345::1',
    'g::1',
    '1:2:3:4:5:6:7',
    '1:2:3:4:5:6:7:8:9',
    '1:2:3:4:5:6:7::8',
    '1:2:3:4:5:6:7:1.2.3.4',
    '::1.2.3.4:1',
    '::ffff:256.0.0.1',
    ':1::',
    'fe80::1%eth0',
    '[::1]',
  ])('rejects "%s"', value => {
    expect(isIpv6Address(value)).toBe(false);
  });
});

describe('isIpAddress', () => {
  it.each(['127.0.0.1', '::1', '::ffff:0.0.0.0'])('accepts %s', value => {
    expect(isIpAddress(value)).toBe(true);
  });

  it.each(['abc', 'cafe', '10.0.0.', '1.2', ':::', 'localhost'])(
    'rejects %s',
    value => {
      expect(isIpAddress(value)).toBe(false);
    },
  );
});
