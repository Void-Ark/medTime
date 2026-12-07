import { Medicine } from "../../storage/medicines";
import {
  buildTodaySchedule,
  isMedicineDueOnDate,
  isWithinDateWindow,
} from "../schedule";

function med(partial: Partial<Medicine> & Pick<Medicine, "id" | "name">): Medicine {
  return {
    dosage: "1 tablet",
    frequency: 1,
    timings: ["08:00"],
    startDate: new Date(2026, 0, 1).toISOString(),
    stockCount: 10,
    taken: false,
    reminder: true,
    type: "pill",
    patternType: "daily",
    ...partial,
  };
}

describe("isWithinDateWindow", () => {
  it("respects start and optional end", () => {
    const m = med({
      id: "1",
      name: "A",
      startDate: new Date(2026, 0, 10).toISOString(),
      endDate: new Date(2026, 0, 20).toISOString(),
    });
    expect(isWithinDateWindow(m, new Date(2026, 0, 5))).toBe(false);
    expect(isWithinDateWindow(m, new Date(2026, 0, 15))).toBe(true);
    expect(isWithinDateWindow(m, new Date(2026, 0, 25))).toBe(false);
  });

  it("allows ongoing meds without endDate", () => {
    const m = med({
      id: "1",
      name: "A",
      startDate: new Date(2026, 0, 1).toISOString(),
    });
    expect(isWithinDateWindow(m, new Date(2027, 5, 1))).toBe(true);
  });
});

describe("isMedicineDueOnDate", () => {
  it("weekly uses pattern weekdays", () => {
    const m = med({
      id: "1",
      name: "W",
      patternType: "weekly",
      pattern: [1, 3], // Mon, Wed
    });
    // 2026-12-07 is Monday
    expect(isMedicineDueOnDate(m, new Date(2026, 11, 7))).toBe(true);
    // 2026-12-08 is Tuesday
    expect(isMedicineDueOnDate(m, new Date(2026, 11, 8))).toBe(false);
  });

  it("custom interval from start date", () => {
    const m = med({
      id: "1",
      name: "C",
      patternType: "custom",
      pattern: [2],
      startDate: new Date(2026, 11, 1).toISOString(),
    });
    expect(isMedicineDueOnDate(m, new Date(2026, 11, 1))).toBe(true);
    expect(isMedicineDueOnDate(m, new Date(2026, 11, 2))).toBe(false);
    expect(isMedicineDueOnDate(m, new Date(2026, 11, 3))).toBe(true);
  });

  it("asNeeded is due within window", () => {
    const m = med({
      id: "1",
      name: "PRN",
      patternType: "asNeeded",
      timings: [],
    });
    expect(isMedicineDueOnDate(m, new Date())).toBe(true);
  });
});

describe("buildTodaySchedule", () => {
  it("creates one card per dose", () => {
    const m = med({
      id: "m1",
      name: "Multi",
      frequency: 3,
      timings: ["08:00", "14:00", "20:00"],
    });
    const now = new Date(2026, 11, 5, 10, 0, 0);
    const schedule = buildTodaySchedule([m], now);
    expect(schedule).toHaveLength(3);
    expect(schedule.map((d) => d.doseIndex)).toEqual([0, 1, 2]);
  });

  it("marks taken doses from takenDoseIndices", () => {
    const m = med({
      id: "m1",
      name: "Multi",
      timings: ["08:00", "20:00"],
      takenDate: "2026-12-05",
      takenDoseIndices: [0],
    });
    const now = new Date(2026, 11, 5, 10, 0, 0);
    const schedule = buildTodaySchedule([m], now);
    expect(schedule[0].status).toBe("taken");
    expect(schedule[1].status).toBe("pending");
  });
});
