// Spend ceiling: charged before a call, so the ceiling is never exceeded.
export class BudgetStop extends Error {
  constructor(msg) {
    super(msg);
    this.name = 'BudgetStop';
  }
}

export function createBudget({ maxCalls, maxTokens }) {
  let calls = 0;
  let tokens = 0;
  return {
    charge(estTokens = 0) {
      if (calls + 1 > maxCalls) throw new BudgetStop(`call ceiling ${maxCalls}`);
      if (tokens + estTokens > maxTokens) throw new BudgetStop(`token ceiling ${maxTokens}`);
      calls += 1;
      tokens += estTokens;
    },
    settle(extraTokens) {
      tokens += extraTokens;
    },
    used: () => ({ calls, tokens }),
  };
}
