const CM_PER_INCH = 2.54;
export const INCHES_PER_FOOT = 12;

// To the nearest whole inch, the precision the app shows.
export function cmToInches(cm: number): number {
  return Math.round(cm / CM_PER_INCH);
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  // Round the total first, so 182.8 cm is 6 ft 0 in and never 5 ft 12 in.
  const totalInches = cmToInches(cm);
  return { feet: Math.floor(totalInches / INCHES_PER_FOOT), inches: totalInches % INCHES_PER_FOOT };
}

export function feetInchesToCm(feet: number, inches: number): number {
  // To 0.1 cm, the precision of the metric inputs.
  return Math.round((feet * INCHES_PER_FOOT + inches) * CM_PER_INCH * 10) / 10;
}
