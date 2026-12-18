import { describe, expect, it } from "vitest";
import { limitWindow, windowEdge, windowLabel } from "@/lib/plan-window";

const d = (s: string) => new Date(s);
describe("the billing window (counted from the billing day)", () => {
  const sub = { period_end: "2027-02-07T09:30:00Z", anchor_day: 7 };
  it("runs from the billing day to the next one, at UTC midnight", () => {
    const w = limitWindow(sub, d("2027-01-20T12:00:00Z"));
    expect(w.start.toISOString()).toBe("2027-01-07T00:00:00.000Z");
    expect(w.end.toISOString()).toBe("2027-02-07T00:00:00.000Z");
    expect(windowLabel(w.end)).toBe("7 February");
  });
  it("the billing day itself starts the new window; the day before is still the old one", () => {
    expect(limitWindow(sub, d("2027-02-07T00:00:00Z")).start.toISOString()).toBe("2027-02-07T00:00:00.000Z");
    expect(limitWindow(sub, d("2027-02-06T23:59:00Z")).start.toISOString()).toBe("2027-01-07T00:00:00.000Z");
  });
  it("a yearly plan still has a fresh window every month (the grid does not care about the period)", () => {
    const yearly = { period_end: "2027-11-07T00:00:00Z", anchor_day: 7 };
    expect(limitWindow(yearly, d("2027-03-10T00:00:00Z")).start.toISOString()).toBe("2027-03-07T00:00:00.000Z");
    expect(limitWindow(yearly, d("2027-04-01T00:00:00Z")).start.toISOString()).toBe("2027-03-07T00:00:00.000Z");
  });
  it("billing day 31: short months use their last day", () => {
    const s31 = { period_end: "2027-03-31T00:00:00Z", anchor_day: 31 };
    expect(windowEdge(2027, 1, 31).toISOString()).toBe("2027-02-28T00:00:00.000Z");
    expect(limitWindow(s31, d("2027-02-28T05:00:00Z")).start.toISOString()).toBe("2027-02-28T00:00:00.000Z");
    expect(limitWindow(s31, d("2027-02-27T05:00:00Z")).start.toISOString()).toBe("2027-01-31T00:00:00.000Z");
    expect(limitWindow(s31, d("2027-03-15T05:00:00Z")).end.toISOString()).toBe("2027-03-31T00:00:00.000Z");
    expect(windowEdge(2028, 1, 31).toISOString()).toBe("2028-02-29T00:00:00.000Z"); // leap year
  });
  it("a late renewal: the windows carry on from the same day while the plan waits to be paid", () => {
    // period ended 7 Feb and the payment is late: on 12 Feb the window is still the one that began on 7 Feb
    expect(limitWindow({ period_end: "2027-02-07T00:00:00Z", anchor_day: 7 }, d("2027-02-12T00:00:00Z")).start.toISOString()).toBe("2027-02-07T00:00:00.000Z");
  });
  it("December to January rolls the year", () => {
    const w = limitWindow({ period_end: "2027-01-20T00:00:00Z", anchor_day: 20 }, d("2026-12-25T00:00:00Z"));
    expect(w.start.toISOString()).toBe("2026-12-20T00:00:00.000Z");
    expect(w.end.toISOString()).toBe("2027-01-20T00:00:00.000Z");
  });
  it("no subscription: the UTC calendar month", () => {
    const w = limitWindow(null, d("2027-01-20T00:00:00Z"));
    expect(w.start.toISOString()).toBe("2027-01-01T00:00:00.000Z");
    expect(w.end.toISOString()).toBe("2027-02-01T00:00:00.000Z");
  });
});
