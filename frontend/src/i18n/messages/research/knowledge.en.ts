import type vi from './knowledge.vi';

const en: typeof vi = {
  revenue: {
    label: 'Revenue',
    explanation: 'The value of goods and services recognized under accounting standards. The money has not necessarily been collected.',
    example: 'Handing over a home can create revenue while the customer still owes part of the price.',
  },
  'gross-profit': {
    label: 'Gross profit',
    explanation: 'Net revenue minus cost of goods sold, before all operating costs, interest and tax are taken off.',
    example: 'A restaurant may sell plenty of dishes, but if ingredients and waste cost a lot, little gross profit is left.',
  },
  'operating-profit': {
    label: 'Operating profit',
    explanation: 'The result from operations as defined in the report. Check whether financial and one-off items are included.',
    example: 'Two companies may use different measures. Do not compare them just because the name is the same.',
  },
  'net-profit': {
    label: 'Net profit',
    explanation: 'The result after costs and tax. Consolidated profit and the part attributable to shareholders of the parent company are two different measures.',
    example: "A company's profit does not turn into a gain for demo backers.",
  },
  'cash-flow': {
    label: 'Cash flow',
    explanation: 'Money actually received and paid, split into operating, investing and financing activities.',
    example: 'Receiving equity capital increases cash, but it is not sales revenue.',
  },
  capex: {
    label: 'Capital expenditure',
    explanation: 'Money spent buying or building assets used over many periods. It usually affects cash flow before depreciation is fully recognized.',
    example: 'Buying sensors or building a kitchen takes cash right away.',
  },
  'working-capital': {
    label: 'Working capital',
    explanation: 'The resources needed for inventory, receivables and payables during the operating cycle. The simple definition is current assets minus current liabilities.',
    example: 'Paying suppliers before customers pay you creates a need for capital.',
  },
  debt: {
    label: 'Debt',
    explanation: 'An obligation to repay under a contract, usually principal and interest. The order of priority depends on the terms and the law.',
    example: 'Borrowing to build homes creates pressure to pay even before the homes are sold.',
  },
  equity: {
    label: 'Equity',
    explanation: 'Ownership of the assets left after obligations. Voting and distribution rights depend on the class of shares.',
    example: 'Putting tokens into an escrow does not by itself grant shares in a company.',
  },
  dividend: {
    label: 'Dividend',
    explanation: 'A distribution to shareholders under a valid decision and the conditions that apply. It is not a guaranteed return.',
    example: 'A profitable company may still keep its earnings to reinvest.',
  },
  valuation: {
    label: 'Valuation',
    explanation: 'An agreed or estimated value. Pre-money is before the new capital; post-money is after the new equity capital, under a simplified assumption.',
    example: 'A higher valuation on paper does not prove that investors have sold shares for cash.',
  },
  roi: {
    label: 'Return on investment (ROI)',
    explanation: "The investor's own net gain after costs, divided by the capital invested. It needs complete benefits and costs; consolidated profit cannot stand in for it.",
    example: 'Without repayment cash flows and rights, the ROI of a demo backer cannot be calculated yet.',
  },
  irr: {
    label: 'Internal rate of return (IRR)',
    explanation: 'The rate that makes the net present value of a series of cash flows equal to 0. XIRR takes the actual dates into account. There may be no solution, or several.',
    example: 'Without knowing when money comes in, no conclusion about an annual return is possible.',
  },
  inflation: {
    label: 'Inflation',
    explanation: 'The rise in the general price level. Its effect on a business depends on the ability to raise selling prices and on the cost structure.',
    example: 'Rising food prices can squeeze the margin if the menu has not been repriced.',
  },
  interest: {
    label: 'Interest rate',
    explanation: 'The price of borrowed capital and a factor in discounting. High rates can increase financial obligations and change buying decisions.',
    example: 'Home buyers need to check whether they can repay once the introductory rate ends.',
  },
  exchange: {
    label: 'Exchange rate',
    explanation: 'The price of one currency in another. A conversion needs a rate with a date and a source. Do not mix USD with VND.',
    example: 'Imported sensors paid for with domestic revenue can carry exchange rate risk.',
  },
  liquidity: {
    label: 'Market liquidity',
    explanation: 'The ability to buy or sell an asset within a reasonable time without having to cut the price too much.',
    example: 'A high asking price does not prove that any buyer will pay it.',
  },
  'supply-demand': {
    label: 'Supply and demand',
    explanation: 'Demand backed by the ability to pay has to meet suitable supply. A social need does not turn into a purchase contract by itself.',
    example: 'A community needs clean water data but may not have a budget to buy the service.',
  },
  'unit-economics': {
    label: 'Unit economics',
    explanation: 'Revenue and costs tied to one customer, order or device. The costs of serving and of acquiring customers need to be measured.',
    example: 'A busy restaurant still loses money when discounts, rent and labor exceed what orders contribute.',
  },
  token: {
    label: 'Token economics',
    explanation: 'The supply, the demand for use and the rights attached to a token need a mechanism that can be verified. A token does not create profit or ownership by itself.',
    example: 'Testnet mUSDC is for practice. It does not represent real USD investment.',
  },
  milestone: {
    label: 'Milestone funding',
    explanation: 'Splitting payouts by accepted output reduces the capital handed over up front. It still depends on the quality of the evidence and of the reviewers.',
    example: 'A reviewer can approve evidence by mistake, so an independent check is needed.',
  },
};

export default en;
