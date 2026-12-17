import { describe, expect, it } from "vitest";
import { isIpLiteral, isPublicIp, parseIpv4, parseIpv6 } from "./ip-address";

describe("parseIpv4", () => {
  it("reads a dotted quad", () => {
    expect(parseIpv4("192.168.1.10")).toBe(0xc0a8010an);
  });

  it.each(["1.2.3", "1.2.3.4.5", "256.1.1.1", "01.2.3.4", "1.2.3.a", ""])("refuses %j", (text) => {
    expect(parseIpv4(text)).toBeNull();
  });
});

describe("parseIpv6", () => {
  it.each([
    ["::", 0n],
    ["::1", 1n],
    ["[::1]", 1n],
    ["2001:db8::8a2e:370:7334", 0x20010db80000000000008a2e03707334n],
    ["::ffff:127.0.0.1", 0xffff7f000001n],
    ["::ffff:7f00:1", 0xffff7f000001n],
    ["1:2:3:4:5:6:7:8", 0x00010002000300040005000600070008n],
  ])("reads %s", (text, value) => {
    expect(parseIpv6(text)).toBe(value);
  });

  it.each(["1:2:3:4:5:6:7", "1::2::3", "12345::", "fe80::1%eth0", "1:2:3:4:5:6:7:8:9", "::1.2.3"])("refuses %j", (text) => {
    expect(parseIpv6(text)).toBeNull();
  });
});

describe("isPublicIp", () => {
  it.each(["8.8.8.8", "93.184.216.34", "1.1.1.1", "2606:4700:4700::1111", "2a00:1450:4001:80b::200e", "::ffff:8.8.8.8"])("allows %s", (ip) => {
    expect(isPublicIp(ip)).toBe(true);
  });

  it.each([
    ["0.0.0.0", "this network"],
    ["10.1.2.3", "private"],
    ["100.64.0.1", "carrier NAT"],
    ["127.0.0.1", "loopback"],
    ["169.254.169.254", "cloud metadata"],
    ["172.16.0.1", "private"],
    ["172.31.255.255", "private"],
    ["192.168.0.1", "private"],
    ["198.18.0.1", "benchmarking"],
    ["203.0.113.5", "documentation"],
    ["224.0.0.1", "multicast"],
    ["255.255.255.255", "broadcast"],
    ["::", "unspecified"],
    ["::1", "loopback"],
    ["fe80::1", "link-local"],
    ["fd00::1", "unique local"],
    ["ff02::1", "multicast"],
    ["::ffff:127.0.0.1", "IPv4-mapped loopback"],
    ["::ffff:a9fe:a9fe", "IPv4-mapped metadata"],
    ["64:ff9b::a00:1", "NAT64 of a private address"],
    ["2001:db8::1", "documentation"],
    ["2002:7f00:1::", "6to4"],
    ["2001::1", "Teredo"],
  ])("blocks %s (%s)", (ip) => {
    expect(isPublicIp(ip)).toBe(false);
  });

  it("keeps the edges of a range exact", () => {
    expect(isPublicIp("172.15.255.255")).toBe(true);
    expect(isPublicIp("172.32.0.0")).toBe(true);
  });

  it("refuses text that is not an address", () => {
    expect(isPublicIp("example.com")).toBe(false);
  });
});

describe("isIpLiteral", () => {
  it("tells addresses from host names", () => {
    expect(isIpLiteral("127.0.0.1")).toBe(true);
    expect(isIpLiteral("[::1]")).toBe(true);
    expect(isIpLiteral("northlane.studio")).toBe(false);
  });
});
