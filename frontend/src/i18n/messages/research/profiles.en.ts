import type vi from './profiles.vi';

const en: typeof vi = {
  costs: {
    fixed: 'Fixed costs',
    variable: 'Variable costs',
    operating: 'Operating costs and gross margin',
    operatingMechanism: 'There is a gross margin only when the cash collected for the service exceeds its direct costs. Staff, support, marketing, administration and tax come on top. There are no invoices and no cost allocation yet to put a number on it.',
  },
  investorEducation: [
    {
      name: 'Funding on TrustLaunch',
      description: 'The demo shows tokens being contributed to an escrow, milestones being accepted, payouts, and refunds of whatever is still eligible. There is no contract that evidences shares, dividends, loan interest, a profit token or a right to revenue.',
    },
    {
      name: 'Equity',
      description: 'Ownership of a company under a contract and the law. It does not come into being by contributing mUSDC.',
    },
    {
      name: 'Debt',
      description: 'An obligation to repay principal and interest under the terms of a loan. It is not a right that demo backers have been given.',
    },
    {
      name: 'Token funding',
      description: 'You need to read the rights, the supply and how the token is used. A testnet token does not by itself create economic rights or market value.',
    },
    {
      name: 'Revenue share / profit share',
      description: 'A revenue share is based on sales as defined in the agreement; a profit share is based on the result after costs. Both need an agreement, accounts and rights that can be verified. TrustLaunch does not grant these rights at present.',
    },
  ],
  commonRisks: [
    {
      name: 'Financial and liquidity risk',
      mechanism: 'Raising enough demo tokens does not provide the money to pay real suppliers. Funds that have been paid out may no longer be there to give back.',
      mitigation: 'Check the budget, obligations, actual cash flow and refund conditions before providing real funding.',
    },
    {
      name: 'Governance and evidence risk',
      mechanism: 'Reviewers or voters may overlook quality, collude, or approve evidence that does not reflect the real output.',
      mitigation: 'Require independent checks and publish conflicts of interest and acceptance criteria. Staking creates an incentive but does not guarantee the truth.',
    },
    {
      name: 'Smart contract risk',
      mechanism: 'A contract, configuration or wallet fault, or a lost key, can cut off access to the funds. A safe contract still does not create paying customers.',
      mitigation: 'Test the contracts, get them audited and manage keys carefully. TrustLaunch has not been audited. This analysis page does not change any contract logic.',
    },
  ],
  commonQuestions: [
    {
      question: 'Why is revenue not the same as profit?',
      answer: 'You have to subtract cost of goods sold, staff, operations, finance costs and tax. A sales invoice is not enough to prove that the cash has been collected.',
    },
    {
      question: 'Do investors actually receive a return?',
      answer: 'Demo backers have no evidenced right to equity or to a share of profit. Without the full benefits, the costs and the dates of cash in and out, ROI/IRR is not calculated.',
    },
    {
      question: 'Does on-chain evidence prove that a business is profitable?',
      answer: 'A hash can help check content and a timestamp. It does not by itself verify an invoice, a paying customer, the accuracy of a sensor or profit in the real world.',
    },
    {
      question: 'What if a reviewer approves a milestone that falls short on quality?',
      answer: 'Funds can be paid out for an output that is not good enough to use, and there is no guarantee that what has been paid out will be returned. An independent off-chain assessment is needed.',
    },
  ],
  dataLawJurisdiction: 'Vietnam / EU',
  studies: {
    opentrace: {
      problem: 'Cooperatives and distributors need to check where a batch came from across many parties. Scattered or wrongly entered records can cost them trust.',
      marketValidation: 'GS1 has EPCIS, a standard for sharing supply chain events. That shows a traceability problem exists. It does not yet prove that OpenTrace has customers or reduces counterfeits.',
      customers: 'Farming cooperatives, exporters and food chain auditors.',
      consequence: 'When a batch cannot be checked, verification can take longer and an incident is harder to contain.',
      value: 'Batch records with timestamps and a history of checks between the parties.',
      willingnessToPay: 'Hypothesis: customers will pay if record keeping and dispute resolution become cheaper. This needs to be tested with real contracts.',
      competitors: 'ERP systems, QR traceability, EPCIS databases and existing certification bodies.',
      advantage: 'Interoperable data standards and easy data entry could be an advantage. Neither has been measured yet.',
      blockchain: 'Useful when several independent parties want to check the same trail without giving any one of them full power to edit it.',
      web2: 'An EPCIS database, digital signatures and a central audit log may cost less when there is a trusted coordinator.',
      limitations: 'A hash cannot stop someone entering a false origin. It has to be tied to the physical batch, an inspector and supporting documents. Do not publish trade secrets on-chain.',
      revenueStreams: [
        {
          name: 'Traceability subscription per organization',
          mechanism: 'Proposed pricing per batch, per account or as a service plan, once willingness to pay has been tested.',
        },
        {
          name: 'Integration and support services',
          mechanism: 'Contracts for ERP integration and training. There are no real contracts yet.',
        },
      ],
      fixedCosts: 'Engineering team, security testing and standards documentation.',
      variableCosts: 'Batch storage, data entry support, record verification and gas.',
      acquisition: 'Pilots with cooperatives and distributors that need to check records.',
      retention: 'Workflow integration, record exports and support for new standards.',
      workingCapital: 'Integration costs may fall due before the customer accepts the work and pays.',
      capex: 'Scanning devices and integration infrastructure if needed. The budget has not been verified.',
      sustainability: 'Recurring cash receipts must cover support and verification, without relying on a rise in the token price.',
      fundingPurpose: 'Research on data standards, an integration toolkit and an audit before the service can be sold.',
      milestoneMeanings: [
        'Reduce design risk with a specification and a prototype.',
        'Check that customers can use scanning and the SDK in their real workflow.',
        'Assess safety and operability before scaling up.',
      ],
      evidenceNeeded: 'Real batch logs, confirmation from cooperatives, interoperability tests and an independent audit report. A QR image is not enough to prove origin.',
      failureCondition: 'If partners do not enter correct data or do not accept the cost of use, the system adds no value as a way to check records.',
      factors: [
        {
          name: 'Import, export and transparency',
          mechanism: 'Buyer and market requirements can change which records must be collected. Each market has to be checked; compliance is not assumed.',
        },
        {
          name: 'Inflation and farm supply',
          mechanism: 'Swings in farm costs can shrink the budget for software. Traceability data does not stabilize supply by itself.',
        },
        {
          name: 'Supply chain data security',
          mechanism: 'If prices, locations or partners are made public, customers may be reluctant to join. Viewing rights need to be limited.',
        },
      ],
      risks: [
        {
          name: 'Market and adoption',
          mechanism: 'Farmers may not see enough benefit to justify the work of entering data.',
          mitigation: 'Measure usage and willingness to pay before scaling up.',
        },
        {
          name: 'Technology, operations and input data',
          mechanism: 'Someone may assign the wrong batch, and an off-chain certificate may be fake.',
          mitigation: 'Check samples and confirm with the certification body.',
        },
        {
          name: 'Compliance by market',
          mechanism: 'Missing mandatory documents can lead buyers to refuse the goods.',
          mitigation: 'Review the requirements of each contract and country.',
        },
      ],
      questions: [
        {
          question: 'Why might OpenTrace need to raise funds?',
          answer: 'Integration and audit costs usually come before revenue. Milestones should check those outputs instead of marketing metrics.',
        },
        {
          question: 'What if it did not use a blockchain?',
          answer: 'EPCIS and digital signatures with a coordinator could be used. Add a blockchain only if the need for checks between several parties makes up for the cost.',
        },
        {
          question: 'What if support costs rise or the market says no?',
          answer: 'The service margin falls. The product may have to be simplified and willingness to pay verified again.',
        },
      ],
      linkReasons: [
        'Food chain: ingredient costs and supplier verification. Restaurant revenue is not attributed to OpenTrace.',
      ],
    },
    'desci-water-grid': {
      problem: 'Residents and managing bodies need water quality data that can be checked for a specific place and time.',
      marketValidation: 'WHO describes the risks of contaminated water and safe management. This source does not confirm that the demo sensors meet any standard or have orders.',
      customers: 'Research bodies, community organizations and environmental managers with a monitoring budget.',
      consequence: 'A lack of reliable information can delay the detection of an incident. Wrong sensor data can also cause false alarms.',
      value: 'A measuring network and open data with a history of checks, combined with field measurements.',
      willingnessToPay: 'Customers may pay for reliability, coverage and maintenance. It must be made clear who has a budget and who only shares in the community benefit.',
      competitors: 'Laboratories, dedicated monitoring stations and centralized IoT networks.',
      advantage: 'Open hardware and low maintenance costs may help if the accuracy is independently tested.',
      blockchain: 'Hashes of datasets and calibration records could be stored so that changes can be checked.',
      web2: 'LoRaWAN, a data server and device signatures are a simpler solution for a single managing body.',
      limitations: 'pH/TDS readings do not replace full heavy metal testing. A blockchain does not detect sensor drift or bad sampling.',
      revenueStreams: [
        {
          name: 'Sensor kit sales or rental',
          mechanism: 'Proposed equipment contracts after testing. There is no revenue yet.',
        },
        {
          name: 'Maintenance and data services',
          mechanism: 'Recurring fees for calibration, alerts or an API if buyers see the value.',
        },
      ],
      fixedCosts: 'Hardware research, mapping software and measurement standards.',
      variableCosts: 'Components, data transmission, field visits, sensor replacement and control tests.',
      acquisition: 'Pilots with researchers and organizations that have an environmental budget.',
      retention: 'Availability commitments, a calibration schedule and incident support.',
      workingCapital: 'Cash is needed to buy components before acceptance or before service fees come in.',
      capex: 'Measuring devices, transmission stations and calibration tools.',
      sustainability: 'Service fees must cover replacement and testing costs. Community funding may not be stable.',
      fundingPurpose: 'Build prototypes, test them, run field trials, then build the alert system.',
      milestoneMeanings: [
        'Check that the hardware is durable and can be manufactured.',
        'Check continuous data against control measurements in the field.',
        'Turn the data into an alert tool that can be operated.',
      ],
      evidenceNeeded: 'Calibration certificates, raw data, records of lost connections and laboratory control samples. A hash does not confirm water quality.',
      failureCondition: 'Accuracy is too low, there is no money for maintenance, or no organization takes responsibility for alerts.',
      factors: [
        {
          name: 'Environmental budgets',
          mechanism: 'Community need may be large, but there is not yet a budget to buy the data or an acceptance process.',
        },
        {
          name: 'Exchange rates and IoT components',
          mechanism: 'The price of imported sensors or their delivery times can raise costs and slow the rollout.',
        },
        {
          name: 'Climate and field operations',
          mechanism: 'Floods, drought or corrosive water can damage devices. Each measuring site needs its own assessment.',
        },
      ],
      risks: [
        {
          name: 'Market and budget',
          mechanism: 'The people who benefit are not the ones who buy the service.',
          mitigation: 'Identify who pays and plan the maintenance.',
        },
        {
          name: 'Technology and operations',
          mechanism: 'Devices that drift, lose power or are vandalized can produce wrong data.',
          mitigation: 'Calibrate, take control measurements and report periods of missing data.',
        },
        {
          name: 'Responsibility for information',
          mechanism: 'A wrong alert can mislead people about water safety.',
          mitigation: 'Publish the limits of the sensors. They do not replace laboratory tests or expert decisions.',
        },
      ],
      questions: [
        {
          question: 'Why is funding needed before revenue?',
          answer: 'Customers need prototype devices and test data to assess before any service contract is formed.',
        },
        {
          question: 'What if Web2 replaced the blockchain?',
          answer: 'One server with signatures and auditing may be enough. A blockchain only adds the ability for several parties to check.',
        },
        {
          question: 'What if maintenance costs rise or nobody buys the data?',
          answer: 'Coverage has to shrink or a maintenance contract has to be found. Reaching a milestone does not guarantee that operating costs are funded in the long term.',
        },
      ],
      linkReasons: [
        'Compares the concepts of upfront investment, operating costs and the timing of cash receipts. It does not compare the profits of the two industries.',
      ],
    },
    'zk-id-vault': {
      problem: 'Verifying age or identity can mean sharing more personal data than the service needs.',
      marketValidation: 'W3C VC 2.0 describes the issuer, holder and verifier roles along with privacy considerations. It does not prove that KYC organizations accept the demo wallet.',
      customers: 'Service providers that need to check eligibility, and users who want to expose less data.',
      consequence: 'Copying identity documents can raise the risk of a leak. Unreliable verification can also let ineligible people through.',
      value: 'Proves the attributes that are needed while limiting data disclosure, if the system is designed and tested correctly.',
      willingnessToPay: 'Verifiers may pay if the burden of handling information falls and requirements are still met. Free users do not prove that there is revenue.',
      competitors: 'Centralized KYC services, identity logins and verifiable credential systems without a blockchain.',
      advantage: 'Easy integration, trusted credential issuers and circuit audits could be an advantage.',
      blockchain: 'Credential status or a revocation list could be checked under a suitable trust model.',
      web2: 'Digitally signed VCs, a status API and off-chain verification may be enough for many organizations.',
      limitations: 'ZK does not confirm that the original credential is correct. Revocation, lost keys, identity binding and the cost of generating proofs still need to be designed.',
      revenueStreams: [
        {
          name: 'Attribute verification service',
          mechanism: 'Proposed pricing per verification or per plan. No sale has been verified.',
        },
        {
          name: 'Integration for organizations',
          mechanism: 'Contracts for integration and support with access policies.',
        },
      ],
      fixedCosts: 'Cryptography experts, circuit audits and security design.',
      variableCosts: 'Generating and checking proofs, recovery support, status storage and infrastructure fees.',
      acquisition: 'Trial integrations with credential issuers and verifiers.',
      retention: 'Maintaining quality, compatibility and the revocation process.',
      workingCapital: 'Security and legal reviews can take a long time before the customer pays.',
      capex: 'Proof processing infrastructure if the service is rolled out.',
      sustainability: 'The ability to charge depends on how trusted the issuer is and whether verifiers accept it. Privacy alone is not enough to win customers.',
      fundingPurpose: 'Build the circuits, audit security and integrate attribute verification.',
      milestoneMeanings: [
        'Check the proving circuit and its cryptographic assumptions.',
        'Check key storage, recovery and the mobile experience.',
        'Check the SDK with verifiers. The OAuth3 label in the metadata is simulated and does not confirm a recognized standard.',
      ],
      evidenceNeeded: 'A circuit audit report, revocation tests and issuer certification. Do not put ID cards or sensitive data on-chain.',
      failureCondition: 'The issuer is not trusted, verifiers do not accept it, or generating proofs costs too much.',
      factors: [
        {
          name: 'Personal data protection',
          mechanism: 'Vietnam: Law 91/2025/QH15 took effect on 1 Jan 2026. EU: the GDPR has applied since 25 May 2018. Scope and obligations must be reviewed for each place of operation. Using ZK is not assumed to mean compliance.',
        },
        {
          name: 'Acceptance of digital identity',
          mechanism: 'Verifiers need to understand the trust model and how revocation is handled. Integration requirements can take a long time.',
        },
        {
          name: 'Computing costs and technology policy',
          mechanism: 'Weak user devices or expensive infrastructure can limit use.',
        },
      ],
      risks: [
        {
          name: 'Market and integration',
          mechanism: 'Users like privacy, but organizations may still need other documents.',
          mitigation: 'Test with verifiers before scaling up.',
        },
        {
          name: 'Technology and source data',
          mechanism: 'A circuit bug, a lost key or a wrongly issued credential makes the proof unreliable.',
          mitigation: 'Audit and test the issuing and revocation processes.',
        },
        {
          name: 'Compliance and operations',
          mechanism: 'The way data is processed or identities are recovered may not meet the requirements that apply.',
          mitigation: 'Do a legal review for each country and keep data to a minimum.',
        },
      ],
      questions: [
        {
          question: 'Why is funding needed for audits?',
          answer: 'A circuit bug can destroy the value of both privacy and verification, so testing is needed before the service is sold.',
        },
        {
          question: 'Can verification work without a blockchain?',
          answer: 'Digitally signed VCs and a status system can work off-chain.',
        },
        {
          question: 'What if proof costs rise or verifiers say no?',
          answer: 'The design and the integration approach have to change. Wallet downloads are no substitute for paid contracts.',
        },
      ],
      linkReasons: [
        'API model and enterprise contracts: separates usage from revenue, and computing costs from profit margin.',
      ],
    },
    'aurora-gas-profiler': {
      problem: 'Development teams need to spot changes in the cost of running a smart contract before release.',
      marketValidation: 'Ethereum documentation describes gas and fees. The user and download counts in the metadata are a demo story, not verified business results.',
      customers: 'Solidity development teams, auditors and organizations that run EVM applications.',
      consequence: 'Without gas regression checks, fees can be wasted or some transactions can become hard to execute within the gas limit.',
      value: 'Reports gas changes in the CLI/CI and shows the lines of code to check.',
      willingnessToPay: 'Teams may pay if it saves time finding faults and maintaining tools. It has to be compared with free tools.',
      competitors: 'Foundry/Hardhat gas reports, profilers and existing audit processes.',
      advantage: 'CI integration, compiler support and clear explanations of changes could be an advantage.',
      blockchain: 'EVM execution data feeds the analysis. The tool does not necessarily need to store every report on-chain.',
      web2: 'An IDE plugin and CI reports kept in the repository are usually enough. Signed releases can help with checking.',
      limitations: 'Measuring gas does not prove that a contract is safe or that an application is profitable. Results depend on the compiler configuration and the network.',
      revenueStreams: [
        {
          name: 'Tool plan for teams',
          mechanism: 'Proposed pricing per team/CI, once demand for a paid plan is confirmed.',
        },
        {
          name: 'Integration support and gas audits',
          mechanism: 'Help with configuration and with reading reports. There are no real customers yet.',
        },
      ],
      fixedCosts: 'A team to maintain compiler support, plugins and tests.',
      variableCosts: 'Running analyses, storing reports, and support for configuration and network compatibility.',
      acquisition: 'Release open tools and integration documentation so teams can try them.',
      retention: 'Useful CI reports and correct updates when compilers change.',
      workingCapital: 'Enterprise contracts that pay after integration can create receivables.',
      capex: 'Machines to run the analysis. Neither GPUs nor large hardware spending is assumed.',
      sustainability: 'It must add value beyond free tools to cover maintenance costs.',
      fundingPurpose: 'Develop the CLI and then the extension, and test configurations and the developer experience.',
      milestoneMeanings: [
        'Prove that measurements can be reproduced in the build environment.',
        'Check that the extension helps developers make decisions without slowing down their workflow.',
      ],
      evidenceNeeded: 'Reproducible benchmarks with a specific compiler, a repository, CI results and feedback from trial teams. Demo downloads do not confirm sales.',
      failureCondition: 'Results cannot be reproduced, free tools are good enough, or support costs exceed the cash collected.',
      factors: [
        {
          name: 'EVM and compiler upgrades',
          mechanism: 'What execution costs depends on the environment. The profiler needs updates, and no single benchmark fits every network.',
        },
        {
          name: 'Development team budgets',
          mechanism: 'The application market can change budgets for developer tools. Demand from organizations needs to be measured.',
        },
        {
          name: 'Open source culture',
          mechanism: 'Users who are used to free tools can limit the price. Support and integration need to add value of their own.',
        },
      ],
      risks: [
        {
          name: 'Market and adoption',
          mechanism: 'There is no reason to pay when gas reports are already available.',
          mitigation: 'Measure time saved and intent to buy.',
        },
        {
          name: 'Technology and operations',
          mechanism: 'A wrong configuration produces misleading gas reports.',
          mitigation: 'Attach the environment, compiler and commit to every result.',
        },
        {
          name: 'Legal and distribution',
          mechanism: 'Code licenses or marketplace policies can restrict sales and integration.',
          mitigation: 'Review licenses and distribution channels.',
        },
      ],
      questions: [
        {
          question: 'Why raise funds when there is no revenue yet?',
          answer: 'Keeping up compatibility with many environments takes work before organizations decide to buy.',
        },
        {
          question: 'What if nothing is stored on-chain?',
          answer: 'Reports and signatures can stay in CI. Reproducibility matters more than where the hash is stored.',
        },
        {
          question: 'What if support costs rise or teams do not pay?',
          answer: 'The scope of support has to shrink or the service plan has to change. Free downloads do not prove sustainability.',
        },
      ],
      linkReasons: [
        'Software for organizations: check the cost per use and the rights in the contract instead of inferring profit from user numbers.',
      ],
    },
    'peer-tutor-guild': {
      problem: 'Learners need a suitable, good tutor and a reliable timetable within what they can afford.',
      marketValidation: 'UNESCO GEM 2023 analyses the benefits and limits of education technology. It does not confirm that the demo platform has a license or that learners pay.',
      customers: 'Students who need tutoring and student tutors. The payer may be the learner or a supporting organization.',
      consequence: 'A poor tutor match can waste time and tuition money and reduce trust.',
      value: 'Matching, scheduling, payment and dispute handling with a clear process.',
      willingnessToPay: 'People may pay if quality and reliability are better than in free matching groups. Learning results and repeat use need to be measured.',
      competitors: 'Tutor groups, tutoring centers, online learning platforms and centralized marketplaces.',
      advantage: 'Quality selection and dispute resolution could be an advantage. An on-chain rating does not yet prove quality.',
      blockchain: 'Commitments and payment history between the parties could be checked, if that is really needed.',
      web2: 'A centralized platform with video, ratings and support may be easier to use than a blockchain wallet.',
      limitations: 'It does not verify a tutor’s ability, the quality of a lesson or anyone’s identity by itself. Public ratings can expose learner data.',
      revenueStreams: [
        {
          name: 'Matching fee / lesson service fee',
          mechanism: 'Proposed fee per completed lesson. There is no real revenue yet.',
        },
        {
          name: 'Learning support plan for organizations',
          mechanism: 'Contracts with organizations if the results are verified.',
        },
      ],
      fixedCosts: 'Selection, product and support teams.',
      variableCosts: 'Video, payments, quality checks and dispute resolution.',
      acquisition: 'Trials with student communities and learning organizations.',
      retention: 'Suitable tutors, stable timetables and quality that can be checked.',
      workingCapital: 'Money collected from learners and amounts owed to tutors need to be reconciled. Tuition as a whole is not treated as platform revenue.',
      capex: 'Classroom infrastructure. There is no actual capital spending yet.',
      sustainability: 'Fees must be enough to cover support and attract both sides, beyond a rise in sign-ups.',
      fundingPurpose: 'Survey demand, design the reputation system, then trial an online classroom.',
      milestoneMeanings: [
        'Check demand and the rating method. The survey figures in the metadata are simulated.',
        'Check the classroom and service quality. The rejected/terminated status is a demo scenario.',
      ],
      evidenceNeeded: 'Feedback with consent to use the data, real lessons, quality results, terms and compliance records. A hash of feedback is not treated as verified quality.',
      failureCondition: 'Quality is too low, nobody pays, or the applicable requirements are not met. The terminated status in the demo does not prove a real legal case.',
      factors: [
        {
          name: 'Tutoring culture and income',
          mechanism: 'Demand and ability to pay vary by term and community. A survey with a sound method is needed.',
        },
        {
          name: 'Technology and access to education',
          mechanism: 'Devices, connections and class design can affect access. They do not guarantee learning results.',
        },
        {
          name: 'Education and data protection requirements',
          mechanism: 'Licenses, minors, learner data and contracts must be reviewed for the place of operation. The legal conclusion in the demo has not been verified.',
        },
      ],
      risks: [
        {
          name: 'Market and two sides',
          mechanism: 'There are learners but no suitable tutors, or the other way round.',
          mitigation: 'Measure match and return rates by subject.',
        },
        {
          name: 'Technology and operations',
          mechanism: 'Video fails, lessons do not take place or ratings are manipulated.',
          mitigation: 'A process for reconciliation and dispute support.',
        },
        {
          name: 'Compliance and privacy',
          mechanism: 'Missing operating conditions or a leak of learner information can cause disruption.',
          mitigation: 'Review where the service is provided and how data is managed.',
        },
      ],
      questions: [
        {
          question: 'Why is funding needed for a survey?',
          answer: 'Subjects, timetables and payers need to be identified before the full system is built, and the results must be verifiable.',
        },
        {
          question: 'What if it did not use a blockchain?',
          answer: 'A marketplace with payment reconciliation and a support team may be enough. It lowers the barrier of using a wallet.',
        },
        {
          question: 'What if acquiring customers costs more or the market does not accept it?',
          answer: 'Fees may not cover support, so the scope has to change. A refund of the eligible part does not give back study time or funds that have been paid out.',
        },
      ],
      linkReasons: [
        'Services delivered by people: separates customer numbers from the profit left after staff and service costs.',
      ],
    },
    'ecochain-regenerative': {
      problem: 'Farmers and buyers of environmental benefits need a way to measure, report and verify changes in soil over time.',
      marketValidation: 'FAO describes how hard it is to measure and monitor soil organic carbon. It does not confirm that the demo token is a carbon credit recognized by the market.',
      customers: 'Farmers, farming support organizations and buyers with environmental verification requirements.',
      consequence: 'Without a baseline and independent measurement, environmental spending may not be able to prove its benefit.',
      value: 'Sampling records, methods and a verification history for checking claims.',
      willingnessToPay: 'Buyers may pay for benefits that are recognized and not double counted. That takes a contract, a suitable method and independent verification.',
      competitors: 'Measurement and testing bodies, credit registries and off-chain MRV solutions.',
      advantage: 'Good field data, an accepted method and low MRV costs could be an advantage.',
      blockchain: 'The issue and transfer of certificates could be checked within one system, limiting changes to the history.',
      web2: 'A centralized registry with audits and independent testing may meet the same need.',
      limitations: 'Minting a token does not create real carbon. A satellite image does not by itself confirm additionality, permanence or the absence of double counting with other systems.',
      revenueStreams: [
        {
          name: 'Measurement, reporting and verification (MRV) services',
          mechanism: 'Proposed sampling and monitoring contracts. There is no revenue yet.',
        },
        {
          name: 'Management fee for recognized certificates',
          mechanism: 'Possible only once the rights and standard behind the certificate are verified. A mock token must not be treated as a real credit.',
        },
      ],
      fixedCosts: 'Methods, research and laboratory partnerships.',
      variableCosts: 'Sampling, laboratory tests, inspection, satellite data and regular monitoring.',
      acquisition: 'Trials with farmer support organizations and buyers that have clear criteria.',
      retention: 'Keeping data up over time and an independent checking process.',
      workingCapital: 'Money for measurement and monitoring may go out before the records are accepted.',
      capex: 'Sampling tools and data infrastructure if needed.',
      sustainability: 'Cash receipts must be enough to keep monitoring going. A token price does not replace verified revenue.',
      fundingPurpose: 'Take soil samples, test the estimation model, then issue trial certificates.',
      milestoneMeanings: [
        'Create baseline data and establish sample quality.',
        'Check the model error against control data.',
        'Trial the registration and transfer of certificates. Completing the demo does not prove environmental revenue.',
      ],
      evidenceNeeded: 'A baseline, laboratory results, error margins, independent verification and records that rule out double counting. A testnet token is only an illustration.',
      failureCondition: 'The method is not accepted, measurements are not reliable enough, or nobody buys the verified benefits.',
      factors: [
        {
          name: 'Climate and soil carbon',
          mechanism: 'Changes in farming and environmental conditions call for suitable monitoring. FAO points out how hard it is to track soil carbon.',
        },
        {
          name: 'Environmental markets and standards',
          mechanism: 'Standards or buyer conditions can change. A certificate is not assumed to suit every market.',
        },
        {
          name: 'Labor and testing costs',
          mechanism: 'The price of sampling, laboratories and monitoring can make each record too expensive.',
        },
      ],
      risks: [
        {
          name: 'Market and economic rights',
          mechanism: 'Nobody buys the certificates, or they are not recognized.',
          mitigation: 'Check standards and contracts before any real issue.',
        },
        {
          name: 'Technology, operations and oracles',
          mechanism: 'Unrepresentative samples or a wrong model lead to unfounded claims.',
          mitigation: 'Sample with a sound method, report the error and test independently.',
        },
        {
          name: 'Compliance and double counting',
          mechanism: 'Land rights or certificates outside the system may conflict.',
          mitigation: 'Check land records, registry rules and ownership.',
        },
      ],
      questions: [
        {
          question: 'Why is funding needed for measurement before certificates are sold?',
          answer: 'Environmental benefits need baseline data and monitoring. They do not come into being when a token is issued.',
        },
        {
          question: 'What if a centralized registry replaced the blockchain?',
          answer: 'It may be suitable if the registry is trusted and there is independent testing. The off-chain data is still what matters most.',
        },
        {
          question: 'What if MRV costs more or buyers do not accept it?',
          answer: 'The model is not sustainable even if everything has been paid out. The method has to change or the project has to stop. Do not infer ROI from a completed status.',
        },
      ],
      linkReasons: [
        'The concepts of capital tied up in assets or projects and the timing of cash receipts. Real estate profit is not attributed to environmental certificates.',
      ],
    },
  },
};

export default en;
