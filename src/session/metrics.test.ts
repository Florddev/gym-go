import { epley1RM, suggestNextWeight, totalVolume } from './metrics';

describe('epley1RM', () => {
  it('returns the load itself for a single rep', () => {
    expect(epley1RM(100, 1)).toBeCloseTo(103.33, 1);
  });

  it('grows with reps at the same load', () => {
    expect(epley1RM(100, 10)).toBeGreaterThan(epley1RM(100, 5));
  });

  it('is zero for bodyweight or unfinished sets', () => {
    expect(epley1RM(0, 10)).toBe(0);
    expect(epley1RM(60, 0)).toBe(0);
    expect(epley1RM(-5, 5)).toBe(0);
  });
});

describe('suggestNextWeight', () => {
  const hit = { targetReps: 10, actualReps: 10, actualWeight: 60 };

  it('proposes a step up when every target was reached', () => {
    expect(suggestNextWeight([hit, hit, hit])).toBe(62.5);
  });

  it('proposes nothing when a set fell short', () => {
    expect(suggestNextWeight([hit, { targetReps: 10, actualReps: 8, actualWeight: 60 }])).toBeNull();
  });

  it('counts exceeding the target as a hit', () => {
    expect(suggestNextWeight([{ targetReps: 8, actualReps: 12, actualWeight: 40 }])).toBe(42.5);
  });

  it('proposes nothing without usable history', () => {
    expect(suggestNextWeight([])).toBeNull();
    expect(suggestNextWeight([{ targetReps: 10, actualReps: null, actualWeight: null }])).toBeNull();
  });

  it('ignores bodyweight sets that carry no load', () => {
    expect(suggestNextWeight([{ targetReps: 10, actualReps: 10, actualWeight: 0 }])).toBeNull();
  });

  it('steps from the heaviest set, and honours a custom step', () => {
    const sets = [hit, { targetReps: 8, actualReps: 8, actualWeight: 80 }];
    expect(suggestNextWeight(sets)).toBe(82.5);
    expect(suggestNextWeight(sets, 5)).toBe(85);
  });
});

describe('totalVolume', () => {
  it('sums weight times reps and tolerates missing values', () => {
    expect(
      totalVolume([
        { actualWeight: 60, actualReps: 10 },
        { actualWeight: 80, actualReps: 5 },
        { actualWeight: null, actualReps: 12 },
      ]),
    ).toBe(1000);
  });
});
