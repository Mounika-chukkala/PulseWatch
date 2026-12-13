const dns = require('node:dns').promises;
const net = require('node:net');

function ipv4ToInt(address) {
  const parts = address.split('.');
  if (parts.length !== 4) return null;

  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = value * 256 + octet;
  }

  return value >>> 0;
}

function inCidr(value, base, bits) {
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return (value & mask) === (base & mask);
}

function isBlockedIpv4(address) {
  const value = ipv4ToInt(address);
  if (value === null) return true;

  const ranges = [
    ['0.0.0.0', 8],
    ['10.0.0.0', 8],
    ['127.0.0.0', 8],
    ['169.254.0.0', 16],
    ['172.16.0.0', 12],
    ['192.168.0.0', 16],
  ];

  return ranges.some(([base, bits]) => inCidr(value, ipv4ToInt(base), bits));
}

function expandIpv6(address) {
  const lower = address.toLowerCase().split('%')[0];
  if (lower.includes('.')) return null;

  const halves = lower.split('::');
  if (halves.length > 2) return null;

  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  if (halves.length === 1 && left.length !== 8) return null;

  const missing = 8 - left.length - right.length;
  if (missing < 0) return null;

  const groups = [...left, ...Array(missing).fill('0'), ...right];
  if (groups.length !== 8) return null;

  const normalized = groups.map((group) => {
    if (!/^[0-9a-f]{1,4}$/.test(group)) return null;
    return group.padStart(4, '0');
  });

  if (normalized.some((group) => group === null)) return null;
  return normalized.join(':');
}

function isBlockedIpv6(address) {
  const lower = address.toLowerCase();
  if (lower === '::1' || lower === '::') return true;

  const dotted = lower.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (dotted) return isBlockedIpv4(dotted[1]);

  const expanded = expandIpv6(lower);
  if (!expanded) return true;
  if (expanded === '0000:0000:0000:0000:0000:0000:0000:0001') return true;
  if (expanded === '0000:0000:0000:0000:0000:0000:0000:0000') return true;

  if (expanded.startsWith('0000:0000:0000:0000:0000:ffff:')) {
    const parts = expanded.split(':').slice(6).map((part) => parseInt(part, 16));
    const mapped = `${(parts[0] >> 8) & 255}.${parts[0] & 255}.${(parts[1] >> 8) & 255}.${parts[1] & 255}`;
    return isBlockedIpv4(mapped);
  }

  const first = parseInt(expanded.slice(0, 4), 16);
  // fc00::/7 unique local, fe80::/10 link-local.
  if ((first & 0xfe00) === 0xfc00) return true;
  if ((first & 0xffc0) === 0xfe80) return true;
  return false;
}

function isBlockedIp(address) {
  const version = net.isIP(address);
  if (version === 4) return isBlockedIpv4(address);
  if (version === 6) return isBlockedIpv6(address);
  return true;
}

function decimalToIpv4(hostname) {
  if (!/^\d+$/.test(hostname)) return null;
  const value = Number(hostname);
  if (!Number.isSafeInteger(value) || value < 0 || value > 0xffffffff) return null;
  return [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255].join('.');
}

async function defaultLookup(hostname) {
  return dns.lookup(hostname, { all: true, verbatim: true });
}

async function inspectUrl(raw, { allowPrivateTargets = false, lookup = defaultLookup } = {}) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, reason: 'Enter a valid URL' };
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, reason: 'Only http and https URLs can be monitored' };
  }

  if (url.username || url.password) {
    return { ok: false, reason: 'URLs with embedded credentials are not allowed' };
  }

  const hostname = url.hostname.replace(/\.$/, '').toLowerCase();
  if (!hostname) {
    return { ok: false, reason: 'Enter a valid URL' };
  }

  if (!allowPrivateTargets && (hostname === 'localhost' || hostname.endsWith('.localhost'))) {
    return { ok: false, reason: 'Target address is not allowed' };
  }

  const literal = net.isIP(hostname) ? hostname : decimalToIpv4(hostname);
  let addresses;
  if (literal) {
    addresses = [{ address: literal, family: net.isIP(literal) }];
  } else {
    try {
      addresses = await lookup(hostname);
    } catch {
      return { ok: false, reason: 'Could not resolve host' };
    }
  }

  if (!Array.isArray(addresses) || addresses.length === 0) {
    return { ok: false, reason: 'Could not resolve host' };
  }

  for (const record of addresses) {
    if (!allowPrivateTargets && isBlockedIp(record.address)) {
      return { ok: false, reason: 'Target address is not allowed' };
    }
  }

  return {
    ok: true,
    href: url.href,
    addresses: addresses.map((record) => ({
      address: record.address,
      family: record.family,
    })),
  };
}

module.exports = {
  inspectUrl,
  isBlockedIp,
};
