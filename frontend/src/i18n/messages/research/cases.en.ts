import type vi from './cases.vi';

const en: typeof vi = {
  industries: {
    'ai-software': 'AI and software',
    restaurants: 'Restaurants and F&B',
    'real-estate': 'Real estate',
  },
  countries: {
    us: 'United States',
    vietnam: 'Vietnam',
  },
  sectionTitles: {
    overview: 'Overview',
    market: 'Product and market',
    model: 'How it makes money',
    financial: 'Revenue, costs and profit',
    cash: 'Cash flow',
    capital: 'Capital structure',
    investor: 'Fundraising and investor rights',
    macro: 'Economic and social factors',
    risk: 'Risks',
    unit: 'A busy restaurant can still lose money',
  },
  metricLabels: {
    REVENUE: 'Net revenue',
    COGS: 'Cost of goods sold (normalized to a positive number)',
    GROSS_PROFIT: 'Gross profit',
    OPERATING_PROFIT: 'Net operating profit',
    NET_INCOME: 'Consolidated profit after tax',
    OPERATING_CASH_FLOW: 'Net cash flow from operating activities',
    REVENUE_PRIOR: 'Net revenue (comparative column)',
    GROSS_MARGIN: 'Gross margin',
    NET_MARGIN: 'Net margin',
    OPERATING_MARGIN: 'Operating margin (B02 code 30)',
    COST_RATIO: 'Cost of goods sold ratio',
    PARENT_NET_INCOME: 'Profit after tax attributable to the parent company',
  },
  openaiLabels: {
    FUNDING_ANNOUNCED: 'New funding announced',
    PRE_MONEY: 'Pre-money valuation',
    REVENUE: 'Recognized revenue',
    REVENUE_RUN_RATE: 'Revenue run rate',
    NET_INCOME: 'Net profit',
    OPERATING_CASH_FLOW: 'Operating cash flow',
    CASH_INVESTED: 'Investment cash actually received',
  },
  sourcePages: {
    'golden-gate-REVENUE-2025': 'PDF 50 / printed pages 98–99 / B02 code 10',
    'golden-gate-COGS-2025': 'PDF 50 / B02 code 11',
    'golden-gate-GROSS_PROFIT-2025': 'PDF 50 / B02 code 20',
    'golden-gate-OPERATING_PROFIT-2025': 'PDF 50 / B02 code 30',
    'golden-gate-NET_INCOME-2025': 'PDF 50 / B02 code 60',
    'golden-gate-OPERATING_CASH_FLOW-2025': 'PDF 51 / printed pages 100–101 / B03 code 20',
    'golden-gate-REVENUE-2024': 'PDF 50 / B02 code 10, prior-year column',
    'vinhomes-REVENUE-2025': 'PDF 92 / printed pages 182–183 / B02 code 10; VND million × 1,000,000',
    'vinhomes-COGS-2025': 'PDF 92 / B02 code 11; VND million × 1,000,000',
    'vinhomes-GROSS_PROFIT-2025': 'PDF 92 / B02 code 20; VND million × 1,000,000',
    'vinhomes-OPERATING_PROFIT-2025': 'PDF 92 / B02 code 30; VND million × 1,000,000',
    'vinhomes-NET_INCOME-2025': 'PDF 92 / B02 code 60; VND million × 1,000,000',
    'vinhomes-PARENT_NET_INCOME-2025': 'PDF 92 / B02 code 61; VND million × 1,000,000',
    'vinhomes-OPERATING_CASH_FLOW-2025': 'PDF 93 / printed pages 184–185 / B03 code 20; VND million × 1,000,000',
    'vinhomes-REVENUE-2024': 'PDF 92 / B02 code 10, prior-year column; VND million × 1,000,000',
  },
  announcementPage: 'Funding announcement paragraph',
  consolidatedNote: 'Historical consolidated figure. It does not represent any single project or outlet.',
  derivedNote: (rounding: string) => `${rounding}. Reflects the consolidated statements only; it is not an investor return. Code 30 may include financial activities under VAS reporting.`,
  announcementNote: 'Announcement dated 27 Feb 2026. It does not confirm cash received, revenue or profit.',
  missingNote: (unknown: string) => `${unknown} The sources used here are not enough to confirm this metric, and we don't infer it from the valuation or the number of subscribers.`,
  studies: {
    openai: {
      summary: 'From AI research to subscriptions, an API and enterprise contracts: raising a lot of capital does not yet prove a profit.',
      coverage: 'There are sources for the products, the structure and the funding announcements, but no set of financial statements sufficient to draw a conclusion about profit.',
      verifiedPeriod: 'Announcement of 27 Feb 2026; historical structure as of 28 Oct 2025',
      sections: {
        overview: [
          'OpenAI was introduced on 11 Dec 2015 as a non-profit research organization. A for-profit entity followed in 2019. Under the structure published in October 2025, the Foundation controls the Group PBC.',
        ],
        market: [
          'ChatGPT serves individuals and organizations. The API serves developers who build AI into their own products. Business plans come with their own administration, support and terms.',
        ],
        model: [
          'How the model works: subscriptions bring in recurring revenue, the API ties income to usage, and enterprise contracts combine access, administration and support. List prices do not tell you how much revenue was actually earned.',
          'Customers may pay if the time saved and the quality of the output are worth more than the cost of using, integrating and checking it. Testing that hypothesis means measuring how many customers keep using the product and what it costs to serve them.',
        ],
        financial: [
          'On the cost side, training builds the capability of a model before anything is sold, while inference costs arise as requests are processed. GPUs, data centers, electricity, research staff and operations all take resources. The cost of one request depends on the model and the load, so it cannot simply be filled in.',
          'Profit is not calculated from user numbers or from a valuation. Revenue is the amount recognized over a period. A revenue run rate extrapolates the pace at one point in time and does not replace a full-year report.',
        ],
        cash: [
          'Investment capital is a financing cash flow. Customer receipts belong to the cycle of selling services, and infrastructure spending may go out before it generates revenue. Without a cash flow statement, we draw no conclusion that operating cash flow is positive.',
        ],
        capital: [
          'At the restructuring on 28 Oct 2025, the published split was 26% for the Foundation, about 27% for Microsoft and the remaining 47% for employees and investors. Those are the stakes at that date. They must not be read as the current ownership table after other funding rounds.',
        ],
        investor: [
          'Announcements, commitments and cash actually received need to be kept apart. The announcement of 27 Feb 2026 cites USD 110 billion in funding, a pre-money valuation of USD 730 billion, and SoftBank, NVIDIA and Amazon as participants. This data set does not confirm the schedule of the transfers.',
          'In principle, shareholders can receive cash by selling shares or through approved distributions. A higher valuation is only a gain on paper until a transaction takes place. Without knowing the terms, we draw no conclusion about exit rights or returns.',
        ],
        macro: [
          'Risk scenario: US export restrictions on chips could affect the ability to buy equipment, depending on the country and the time. The rules in force need to be checked before every decision. This page does not confirm that any specific ban currently applies.',
          'A historical example from the United States: a BIS PDF from May 2025 announced the start of the rescission of the AI Diffusion Rule and said the rule would not be enforced. It shows why you have to check the right version of a policy rather than treat old news as a current ban.',
          'EU: the GDPR has applied since 25 May 2018. Vietnam: the Law on Personal Data Protection 91/2025/QH15 took effect on 1 Jan 2026. This is context to review if a service is rolled out in the relevant territory. We do not conclude that OpenAI complies with or violates either one.',
          'The supply of computing power, electricity prices, interest rates and exchange rates can change the cost of capital. Data rights, copyright, security and the way organizations are used to working with AI can lengthen integration or limit the customer base. This is an analysis of conditions, not a measured finding of cause and effect.',
        ],
        risk: [
          "Anthropic's Claude and Google's Gemini are officially announced AI products. They are chosen here as a way to look at competition, not as a conclusion about market share. Competitors should be compared product by product: other paid AI tools, open models and in-house solutions can all put pressure on prices. Model quality, distribution and an ecosystem of integrations are advantages that may form, but they do not guarantee that customers stay.",
          'Wrong outputs, legal requirements that vary by market, computing costs, dependence on infrastructure partners and competition can all make the business model less sustainable. A successful fundraise is not evidence that a product is profitable.',
        ],
      },
      funding: [
        {
          title: 'Initial commitment to support research',
          description: 'A commitment of USD 1 billion in support was announced. This does not confirm that the full amount was spent.',
        },
        {
          title: 'Funding round announced with SoftBank',
          description: 'USD 40 billion in new funding announced, at a post-money valuation of USD 300 billion. It is not treated as cash transferred or as profit.',
        },
        {
          title: 'Funding and strategic partners announced',
          description: 'USD 110 billion in new funding announced, at a pre-money valuation of USD 730 billion. The cash actually received has not been verified.',
        },
      ],
      cashFlow: [
        'Customers → subscriptions / API usage',
        'Company → operations / inference',
        'Investors → financing capital',
        'Company → research / computing capacity',
      ],
    },
    'golden-gate': {
      summary: 'Why can a busy restaurant still lose money? Read the consolidated statements next to the economics of a single outlet.',
      coverage: '2025 consolidated financial statements from the audited annual report. There are no figures for individual outlets or for Vuvuzela.',
      verifiedPeriod: 'Financial year 2025; comparative column 2024',
      sections: {
        overview: [
          "This study looks at a restaurant chain through Golden Gate's consolidated figures. Every KPI here belongs to the group. None is attributed to the Vuvuzela brand or to any single restaurant.",
        ],
        market: [
          'For teaching purposes, a restaurant sells meals, service and a place to meet. A beer club such as Vuvuzela is an example for discussing demand for get-togethers and drinks, not a separate set of financial statements.',
          'Target customers depend on the menu, what people spend, the location and the occasion. Group dining habits, tourism and seasonality are hypotheses to be measured with customer data at each location. We do not conclude that every restaurant faces the same demand.',
        ],
        model: [
          "A chain can use a shared brand, shared processes and joint purchasing to serve many locations. An outlet's revenue depends on the number of paying customers, the average bill and how often people come back.",
          'A single restaurant needs to track each shift: the number of tables, table turnover, and bills after discounts and refunds. The formula is revenue = number of bills actually paid × average value after deductions. Without bill data, the number is left blank.',
        ],
        financial: [
          'Form B02 presents cost of goods sold separately from selling, administrative and financial expenses and tax. Gross margin is not net margin. Under VAS reporting, code 30 has a financial component, so it is not treated as pure restaurant EBIT.',
        ],
        unit: [
          'Ingredients, drinks, waste, staff, rent, marketing and depreciation of the kitchen all affect the result. Customers who come for a discount can leave each order contributing too little to cover rent and staff.',
          "Outlet profit = net revenue − cost of goods sold − reasonably allocated operating costs − depreciation − interest − tax. Working it out takes POS bills, inventory, shift schedules, the lease, electricity bills and the accounting books. Dividing the group's revenue by the number of restaurants does not give the actual revenue of each one.",
        ],
        cash: [
          'Sales receipts, inventory, supplier payables and expense payments make up operating cash flow. The table cites the 2025 operating cash flow from form B03. Profit is not used as a substitute for cash flow.',
        ],
        capital: [
          'Expanding a chain takes spending on kitchens, interiors, deposits for premises and working capital before an outlet settles in. Borrowing creates an obligation to pay principal and interest. Equity dilutes ownership according to its terms.',
          'The consolidated balance sheet discloses short-term borrowings, long-term borrowings and equity. This capital has not been allocated to individual restaurants.',
        ],
        investor: [
          'Shareholders, lenders and people who put in money under a business contract hold different rights. The terms and the distribution resolutions have to be read before anyone can say a dividend is paid. No dividend has been verified in this data set.',
          'A founder may receive a salary or a share of ownership benefits under the terms, while also carrying capital risk and obligations. If a restaurant has no complete record of money in and out, the return of its owner cannot be calculated yet.',
        ],
        macro: [
          'Food inflation can push up the cost of goods sold. Purchasing power and income affect the ability to hold selling prices. Tourist seasons and a culture of getting together can change customer numbers by area, and data is needed to check this.',
          'For alcoholic drinks in Vietnam, the rules on sales, age of buyers, advertising and road traffic need to be reviewed as they stand at the time of operation. This page does not quote any penalty or tax rate that has not been verified.',
        ],
        risk: [
          'Risks include food safety, expensive premises, unstable staffing, competition between menus and expanding too fast. A chain with large revenue can still run short of cash if investment and debt repayments exceed the money coming in.',
          'A blockchain can record a trace of documents or of funding progress. It does not by itself check kitchen hygiene, the quality of the food or whether a bill is valid.',
        ],
      },
      funding: [],
      cashFlow: [
        'Diners → pay the bill',
        'Outlet → ingredients / wages / rent',
        'Chain → investment in new locations',
        'Owners / banks → capital and repayment obligations',
      ],
    },
    vinhomes: {
      summary: "Follow the money from land, legal work and construction to handover, and keep the developer's profit apart from the buyer's benefit.",
      coverage: 'Audited 2025 consolidated financial statements from the annual report PDF. There is no cash flow series for individual projects or buyers.',
      verifiedPeriod: 'Financial year 2025; comparative column 2024',
      sections: {
        overview: [
          'The annual report includes audited consolidated financial statements. The disclosed activities cover developing and trading real estate and related services. The KPIs do not belong to any specific project.',
        ],
        market: [
          'People who buy a home to live in look for value in use: location, amenities, valid rights and the quality of the handover. People who buy to invest need to assess whether they can rent it out or resell it after costs. An asking price is not a completed transaction price.',
        ],
        model: [
          'A developer takes a project from finding land, land use rights, planning and completing the legal work, through infrastructure, design and construction, to sale and handover. This is a general economic chain. The conditions for selling each type of land or apartment need to be checked against the project and current law.',
          "The developer's profit is what remains after cost of goods sold, selling, administrative and financial expenses and tax. Consolidated profit may include other activities and must not be attributed to a single township.",
        ],
        financial: [
          'Form B02 separates revenue, cost of goods sold, financial income and expenses, and profit after tax. Consolidated profit after tax differs from the part attributable to the parent company. The original data in VND million has been normalized to VND, and the location of each line has been kept.',
        ],
        cash: [
          'Sales, customer prepayments, receivables and payables, and handover happen at different times. Money received in advance can create an obligation to deliver and is not the same as revenue or profit. Inventory and receivables can tie up capital for a long time.',
          'Read form B03 alongside B02. Accounting profit does not show that there is enough cash to repay debt.',
        ],
        capital: [
          'Equity, bank loans, bonds where the terms are suitable, and customer prepayments are sources that need to be told apart. Customer prepayments carry an obligation to hand over. Bonds and loans carry repayment dates, collateral or covenants.',
          'A long development cycle creates a need for working capital and brings liquidity risk. A deeper analysis takes the balance sheet, the maturity schedule and the legal documents. The ability to repay debt is not inferred from a single profit KPI.',
        ],
        investor: [
          'People who buy to live in the home enjoy the housing service and bear maintenance and financing costs. People who invest gain from net rent and/or a completed resale after fees, taxes and interest. An expected price rise is not counted as profit received.',
          "ROI is calculated only when the buyer's own capital and net benefits are fully known. IRR/XIRR needs dates and a series of cash flows in both directions; without that data there is no result. Vinhomes shareholders have rights attached to their shares, which differ from the rights of a home buyer or of a demo backer.",
        ],
        macro: [
          'Interest rates can affect construction costs and the ability to take out a mortgage. Exchange rates can affect the cost of imported equipment and of foreign currency capital. Income, migration and genuine housing demand are factors to be measured area by area.',
          'In Vietnam, land use rights, planning, sale conditions and contractual obligations must be checked against the documents in force and the project file. No legal conclusion has been verified for any individual project, and an on-chain status is not treated as a construction permit.',
        ],
        risk: [
          'Delays in legal work or construction can hold up handover and cash flow. Leverage, inventory and market liquidity can cause difficulties even when there is an accounting profit.',
          'Milestone escrow helps split payouts by output, but it does not replace the licensing authority, construction inspection or the ability to sell the product. There is no evidence that this company uses TrustLaunch.',
        ],
      },
      funding: [],
      cashFlow: [
        'Equity / loans / prepayments → project',
        'Project → land / infrastructure / construction',
        'Handover → revenue under the accounting policy',
        'Cash collected → debt repayment / reinvestment / valid distributions',
      ],
    },
  },
};

export default en;
