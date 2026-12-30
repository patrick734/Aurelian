import { describe, expect, it } from "vitest";
import { allocation, attestedValue, navChange, occupancy, portfolioValue, rentNextDays, rentPer1000, trailingYield } from "../src/lib/metrics";
import type { Distribution, Property, Report } from "../src/lib/protocol";

const DAY = 86400;
const now = 1_800_000_000;
const rep = (valuation: number, occ: number): Report => ({
  periodStart: now - 30 * DAY, periodEnd: now - DAY, time: now - DAY, occupancy: occ, valuation, grossRent: 0, expenses: 0,
  attester: "0x0000000000000000000000000000000000000001", attesterName: "", reportHash: "0x", reportURI: "",
});
const prop = (id: number, kind: Property["kind"], reports: Report[], soldAt = 0): Property => ({
  id, name: `P${id}`, location: "", kind, docsURI: "", docsHash: "0x", imageURI: "", listedAt: now - 100 * DAY, soldAt, reports,
});
const dist = (daysAgo: number, net: number): Distribution => ({
  index: 0, time: now - daysAgo * DAY, periodStart: now - (daysAgo + 30) * DAY, periodEnd: now - daysAgo * DAY,
  amount: net, managementFee: 0, toStakers: net,
});
const nav = (v: number, daysAgo = 0) => ({ nav: v, time: now - daysAgo * DAY, reportHash: "0x", reportURI: "", by: "0x0000000000000000000000000000000000000001" as const, byName: "" });

describe("metrics", () => {
  it("returns null when there is nothing to measure", () => {
    expect(portfolioValue({ nav: null, properties: [] })).toBeNull();
    expect(occupancy([])).toBeNull();
    expect(attestedValue([prop(0, "Residential", [])])).toBeNull();
    expect(trailingYield({ distributions: [], nav: nav(1_000), properties: [] }, now)).toBeNull();
    expect(navChange({ navHistory: [nav(10)] }, 30)).toBeNull();
  });

  it("weights occupancy by value and ignores sold properties", () => {
    const props = [prop(0, "Residential", [rep(3_000_000, 0.9)]), prop(1, "Commercial", [rep(1_000_000, 0.5)]), prop(2, "Industrial", [rep(9e9, 0)], now)];
    expect(occupancy(props)).toBeCloseTo(0.8);
    expect(attestedValue(props)).toBe(4_000_000);
    expect(portfolioValue({ nav: null, properties: props })).toBe(4_000_000); // falls back to the reports
    expect(portfolioValue({ nav: nav(5_000_000), properties: props })).toBe(5_000_000); // the published valuation wins
    expect(allocation(props).map((a) => [a.kind, a.share])).toEqual([["Residential", 0.75], ["Commercial", 0.25]]);
  });

  it("annualises trailing rent over the periods covered", () => {
    // two monthly payments of $10,000 covering 60 days, on a $2.4M portfolio
    const y = trailingYield({ distributions: [dist(30, 10_000), dist(0, 10_000)], nav: nav(2_400_000), properties: [] }, now);
    expect(y).toBeCloseTo((20_000 / (60 * DAY)) * 365 * DAY / 2_400_000);
  });

  it("rent per 1,000 staked AURE follows the live stream", () => {
    expect(rentPer1000({ streamRate: 1, streamEnd: now + 1, staked: 0 }, now)).toBeNull();
    expect(rentPer1000({ streamRate: 1, streamEnd: now - 1, staked: 100 }, now)).toBe(0);
    expect(rentPer1000({ streamRate: 1, streamEnd: now + 1, staked: 10_000 }, now)).toBeCloseTo((365 * DAY) / 10);
  });

  it("rent over the next 30 days stops where the stream ends", () => {
    // $500 streaming over 30 days, 15 days left, holder has all 1,000 staked: $250 left, not $500
    const p = { streamRate: 500 / (30 * DAY), streamEnd: now + 15 * DAY, staked: 1_000 };
    expect(rentNextDays(p, 1_000, now)).toBeCloseTo(250);
    expect(rentNextDays(p, 250, now)).toBeCloseTo(62.5);
    expect(rentNextDays({ ...p, streamEnd: now + 60 * DAY }, 1_000, now)).toBeCloseTo(500);
    expect(rentNextDays({ ...p, streamEnd: now - 1 }, 1_000, now)).toBe(0);
    expect(rentNextDays(p, 0, now)).toBe(0);
  });

  it("NAV change compares with the entry at or before the window", () => {
    expect(navChange({ navHistory: [nav(10, 40), nav(10.5, 10), nav(11, 0)] }, 30)).toBeCloseTo(0.1);
  });
});
