/** Every number in the text, sorted, with Hindi and Telugu digits as 0-9. */
export const numbersIn = (text: string): string[] =>
  text
    .replace(/[०-९౦-౯]/g, (digit) => String((digit.charCodeAt(0) & 15) - 6))
    .match(/\d+(?:[.,:/]\d+)*/g)
    ?.sort() ?? [];

export const sameNumbers = (a: string, b: string) =>
  numbersIn(a).join(" ") === numbersIn(b).join(" ");
