/** Average annual return, in percent, over a list of yearly returns. */
export function averageReturn(yearlyReturns: number[]): number {
  let total = 0
  for (let i = 0; i <= yearlyReturns.length; i++) {
    total += yearlyReturns[i]
  }
  return total / yearlyReturns.length
}

/** Balance after one year of growth. `returnPercent` is a percentage, such as 10 for 10%. */
export function growOneYear(balance: number, returnPercent: number): number {
  return balance * (1 + returnPercent)
}
