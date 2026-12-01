// The OEE formula. This file uses no database, no NestJS and no clock:
// the same input always gives the same result (pure function).
//
// null = cannot be calculated
// 0    = measured, and the result is 0

// All values of one machine, added up over the whole time range.
// We add up first and then calculate. The average of the percentages of each
// minute would be wrong: a minute with 1 part would count as much as one with 30.
export interface OeeTotals {
  runningSeconds: number;
  idleSeconds: number;
  errorSeconds: number;
  totalParts: number; // all parts, including scrap
  scrapParts: number;
}

// The factors are fractions: 0.8 means 80 %.
export interface OeeResult {
  availability: number | null;
  performance: number | null;
  quality: number | null;
  oee: number | null;
}

export function calculateOee(totals: OeeTotals, idealRatePerMin: number): OeeResult {
  const { runningSeconds, idleSeconds, errorSeconds, totalParts, scrapParts } = totals;

  // All recorded time counts as planned production time.
  // So idle time and error time both reduce the availability.
  const recordedSeconds = runningSeconds + idleSeconds + errorSeconds;
  const availability = divide(runningSeconds, recordedSeconds);

  // How many parts were possible while the machine was running?
  // The result can be above 1 (100 %), for example if the ideal rate is too low.
  // We do not limit it to 1, because that would hide the problem.
  const possibleParts = idealRatePerMin * (runningSeconds / 60);
  const performance = divide(totalParts, possibleParts);

  const goodParts = totalParts - scrapParts;
  const quality = divide(goodParts, totalParts);

  let oee: number | null;
  if (availability === null) {
    oee = null; // no data, so we know nothing
  } else if (performance === null || quality === null) {
    // There is data, but the machine never ran or made no parts.
    // This also covers parts without running time, which our simulator never
    // sends. They have no reliable performance, so the OEE is 0 as well.
    oee = 0;
  } else {
    oee = availability * performance * quality;
  }

  return { availability, performance, quality, oee };
}

// Returns null instead of dividing by zero.
function divide(value: number, divisor: number): number | null {
  return divisor === 0 ? null : value / divisor;
}
