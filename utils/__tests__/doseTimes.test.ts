import {
  clampFrequency,
  dateToTimeString,
  localDateKey,
  normalizeTimingString,
  syncTimingsToFrequency,
  timingToDate,
  timingToHourMinute,
} from "../doseTimes";

describe("clampFrequency", () => {
  it("clamps to 1–8", () => {
    expect(clampFrequency(0)).toBe(1);
    expect(clampFrequency(9)).toBe(8);
    expect(clampFrequency(3.9)).toBe(3);
    expect(clampFrequency(NaN)).toBe(1);
  });
});

describe("timing normalization", () => {
  it("parses HH:mm", () => {
    expect(timingToHourMinute("09:30")).toEqual({ hour: 9, minute: 30 });
  });

  it("parses legacy ISO strings", () => {
    const iso = new Date(2024, 0, 15, 14, 45).toISOString();
    const hm = timingToHourMinute(iso);
    expect(hm.hour).toBe(14);
    expect(hm.minute).toBe(45);
  });

  it("normalizes ISO to HH:mm", () => {
    const iso = new Date(2024, 5, 1, 8, 5).toISOString();
    expect(normalizeTimingString(iso)).toBe("08:05");
  });

  it("maps timing onto a given day", () => {
    const day = new Date(2026, 11, 5, 0, 0, 0);
    const d = timingToDate("20:15", day);
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(11);
    expect(d.getDate()).toBe(5);
    expect(d.getHours()).toBe(20);
    expect(d.getMinutes()).toBe(15);
  });

  it("round-trips Date to HH:mm", () => {
    const d = new Date(2026, 0, 1, 7, 9);
    expect(dateToTimeString(d)).toBe("07:09");
  });
});

describe("syncTimingsToFrequency", () => {
  it("trims when frequency decreases", () => {
    const times = [
      new Date(2026, 0, 1, 8, 0),
      new Date(2026, 0, 1, 14, 0),
      new Date(2026, 0, 1, 20, 0),
    ];
    const next = syncTimingsToFrequency(times, 2);
    expect(next).toHaveLength(2);
  });

  it("grows when frequency increases", () => {
    const times = [new Date(2026, 0, 1, 8, 0)];
    const next = syncTimingsToFrequency(times, 3);
    expect(next).toHaveLength(3);
  });
});

describe("localDateKey", () => {
  it("formats YYYY-MM-DD", () => {
    expect(localDateKey(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});
