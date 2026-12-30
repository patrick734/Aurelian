import { describe, expect, it } from "vitest";
import { encodeFunctionData } from "viem";
import { routerAbi } from "../src/lib/abi";
import { ADDR } from "../src/lib/config";
import { describeAction, passing, splitDescription } from "../src/lib/governance";

describe("governance helpers", () => {
  it("reads router calls in plain words", () => {
    const fee = encodeFunctionData({ abi: routerAbi, functionName: "setManagementFee", args: [200n] });
    expect(describeAction(ADDR.router!, fee)).toBe("Set the management fee to 2.00% of rent");
    const payer = encodeFunctionData({ abi: routerAbi, functionName: "setPayer", args: ["0x00000000000000000000000000000000000000aa", false] });
    expect(describeAction(ADDR.router!, payer)).toMatch(/^Stop 0x0+aA sending rent$/i);
  });
  it("splits a markdown description", () => {
    expect(splitDescription("# Lower the fee\n\nBecause.")).toEqual({ title: "Lower the fee", body: "Because." });
    expect(splitDescription("Plain one line")).toEqual({ title: "Plain one line", body: "" });
  });
  it("needs more For than Against and the quorum", () => {
    expect(passing({ forVotes: 60, againstVotes: 40, abstainVotes: 0, quorum: 50 })).toBe(true);
    expect(passing({ forVotes: 30, againstVotes: 10, abstainVotes: 10, quorum: 50 })).toBe(false);
    expect(passing({ forVotes: 30, againstVotes: 10, abstainVotes: 20, quorum: 50 })).toBe(true);
    expect(passing({ forVotes: 30, againstVotes: 30, abstainVotes: 90, quorum: 50 })).toBe(false);
  });
});
