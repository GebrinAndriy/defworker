type Range = readonly [base: bigint, prefix: number];

export function parseIpv4(text: string): bigint | null {
  const parts = text.split(".");
  if (parts.length !== 4) return null;
  let value = 0n;
  for (const part of parts) {
    if (!/^(0|[1-9]\d{0,2})$/.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = (value << 8n) | BigInt(octet);
  }
  return value;
}

function parseGroups(text: string): number[] | null {
  if (text === "") return [];
  const groups = text.split(":").map((group) => (/^[0-9a-f]{1,4}$/i.test(group) ? parseInt(group, 16) : NaN));
  return groups.some(Number.isNaN) ? null : groups;
}

export function parseIpv6(input: string): bigint | null {
  let text = input.startsWith("[") && input.endsWith("]") ? input.slice(1, -1) : input;
  if (text.includes("%")) return null;

  const tail: number[] = [];
  const lastColon = text.lastIndexOf(":");
  if (lastColon === -1) return null;
  if (text.slice(lastColon + 1).includes(".")) {
    const v4 = parseIpv4(text.slice(lastColon + 1));
    if (v4 === null) return null;
    tail.push(Number(v4 >> 16n), Number(v4 & 0xffffn));
    text = text.endsWith("::", lastColon + 1) ? text.slice(0, lastColon + 1) : text.slice(0, lastColon);
  }

  const halves = text.split("::");
  if (halves.length > 2) return null;
  const head = parseGroups(halves[0] ?? "");
  const rest = halves.length === 2 ? parseGroups(halves[1] ?? "") : [];
  if (!head || !rest) return null;

  const used = head.length + rest.length + tail.length;
  if (halves.length === 1 ? used !== 8 : used > 7) return null;
  const groups = [...head, ...Array<number>(8 - used).fill(0), ...rest, ...tail];
  return groups.reduce((value, group) => (value << 16n) | BigInt(group), 0n);
}

function v4(text: string, prefix: number): Range {
  return [parseIpv4(text) ?? 0n, prefix];
}

function v6(text: string, prefix: number): Range {
  return [parseIpv6(text) ?? 0n, prefix];
}

function inRange(value: bigint, [base, prefix]: Range, bits: number): boolean {
  const shift = BigInt(bits - prefix);
  return value >> shift === base >> shift;
}

// IANA special-purpose ranges that are not reachable on the public internet.
const BLOCKED_V4: Range[] = [
  v4("0.0.0.0", 8),
  v4("10.0.0.0", 8),
  v4("100.64.0.0", 10),
  v4("127.0.0.0", 8),
  v4("169.254.0.0", 16),
  v4("172.16.0.0", 12),
  v4("192.0.0.0", 24),
  v4("192.0.2.0", 24),
  v4("192.88.99.0", 24),
  v4("192.168.0.0", 16),
  v4("198.18.0.0", 15),
  v4("198.51.100.0", 24),
  v4("203.0.113.0", 24),
  v4("224.0.0.0", 4),
  v4("240.0.0.0", 4),
];

const GLOBAL_UNICAST_V6 = v6("2000::", 3);
const BLOCKED_V6: Range[] = [v6("2001::", 23), v6("2001:db8::", 32), v6("2002::", 16), v6("3fff::", 20)];
// These carry an IPv4 address in their last 32 bits, which decides.
const EMBEDDED_V4: Range[] = [v6("::ffff:0:0", 96), v6("64:ff9b::", 96)];

function isPublicV4(value: bigint): boolean {
  return !BLOCKED_V4.some((range) => inRange(value, range, 32));
}

export function isPublicIp(text: string): boolean {
  const ipv4 = parseIpv4(text);
  if (ipv4 !== null) return isPublicV4(ipv4);

  const ipv6 = parseIpv6(text);
  if (ipv6 === null) return false;
  if (EMBEDDED_V4.some((range) => inRange(ipv6, range, 128))) return isPublicV4(ipv6 & 0xffffffffn);
  return inRange(ipv6, GLOBAL_UNICAST_V6, 128) && !BLOCKED_V6.some((range) => inRange(ipv6, range, 128));
}

export function isIpLiteral(host: string): boolean {
  return parseIpv4(host) !== null || parseIpv6(host) !== null;
}
