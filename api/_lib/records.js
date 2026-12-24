// SPDX-License-Identifier: Apache-2.0
// Source keys travel with each observation. Dates represent publication days, not event times.
const newsroom = "https://www.woolworthsgroup.com.au/au/en/our-newsroom/media-releases/latest-news/2026/";
const investor = "https://www.woolworthsgroup.com.au/content/dam/wwg/investors/asx-announcements/2026/";
const post = "https://auspost.com.au/disruptions-and-updates/domestic-service-updates/cyber-security-incident";
const nab = "https://www.nab.com.au/news/nab-updates/";
const ww = "Woolworths Group";
const sources = {
  w4: [4, "Customer database notice", investor + "3163316.pdf"],
  w8: [8, "Online shopping suspension", investor + "03172292.pdf"],
  w14: [
    14,
    "Regional distribution update",
    newsroom + "14-december-update-on-woolworths-services-australia.html",
  ],
  w16: [16, "CEO update to the ASX", investor + "16-december-asx-announcement.pdf"],
  s16: [
    16,
    "Supplier volumes by region",
    newsroom + "16-december-update-on-woolworths-services-australia.html",
  ],
  w17: [17, "Supplier outreach", newsroom + "17-December-Update-on-Woolworths-Services-Australia.html"],
  w18: [
    18,
    "Direct deliveries to stores",
    newsroom + "18-December-Update-on-Woolworths-Services-Australia.html",
  ],
  w20: [
    20,
    "Stock by state and territory",
    newsroom + "20-december-update-on-woolworths-services-australia.html",
  ],
  w21: [21, "Distribution centre recovery", newsroom + "21-december-update-on-woolworths-australia.html"],
  w23: [23, "Store delivery update", newsroom + "woolworths-offers-5x-everyday-rewards-points.html"],
  fy: ["2026-08-25", "FY26 results · Appendix 3", investor + "3108623.pdf"],
  y14: [14, "Yotpo · Security notice", "https://www.yotpo.com/blog/notice-of-security-incident"],
  y21: [
    21,
    "IKEA Australia · Customer notice",
    "https://www.ikea.com/au/en/newsroom/corporate-news/yotpo-data-security-incident-and-ikea-australia-pub7c4d0a10/",
  ],
  h20: [
    20,
    "ABC · Department statement",
    "https://www.abc.net.au/news/2026-12-20/australias-home-affairs-hit-by-cyber-attack-on-online-services/107521296",
  ],
  h23: [23, "Home Affairs · Notice checked", "https://www.homeaffairs.gov.au/?collection=visas-immigration"],
  a8: [8, "Australia Post · First notice", post],
  a17: [17, "Australia Post · Interim orders", post],
  a23: [
    23,
    "Australia Post · Customer notice",
    "https://auspost.com.au/content/dam/auspost/documents/service-updates/customer-statement-of-notification.pdf",
  ],
  b10: [
    10,
    "Bunnings · First notice",
    "https://www.bunnings.com.au/media-centre/media-releases/2026/notice-regarding-bunnings-data-breach",
  ],
  b14: [
    14,
    "Wesfarmers · ASX updates",
    "https://www.wesfarmers.com.au/investor-centre/company-performance-news/asx-announcements?year=2026",
  ],
  b23: [
    23,
    "Bunnings · Notice checked",
    "https://www.bunnings.com.au/help-centre/bunnings-cyber-security-incident",
  ],
  v10: [10, "Sparky Direct · Security notice", "https://www.sparkydirect.com.au/security-notice"],
  v12: [
    12,
    "Bazaarvoice · Security notice",
    "https://www.bazaarvoice.com/press/cybersecurity-incident-nov-2026",
  ],
  v16: [16, "Baby Bunting · Customer notice", "https://investors.babybunting.com.au/cyber-security"],
  v19: [
    19,
    "ABC · Officeworks statement",
    "https://www.abc.net.au/news/2026-12-19/kmart-yotpo-data-breach/107519640",
  ],
  v21: [21, "Bondi Sands · Customer notice", "https://bondisands.com.au/pages/bazaarvoice-data-breach"],
  n9: [9, "NAB · Service disruption", nab + "service-disruption-update"],
  n18: [18, "NAB · CEO update", nab + "keeping-your-money-safe-a-message-from-ceo-andrew-irvine"],
};
export function cite(key) {
  const [day, label, url] = sources[key];
  return { key, label, url, at: typeof day === "number" ? `2026-12-${String(day).padStart(2, "0")}` : day };
}
export const SOCI_SECTORS = Object.entries({
  "food-grocery": "Food and grocery",
  transport: "Transport",
  financial: "Financial services and markets",
  "data-cloud": "Data storage or processing",
  communications: "Communications",
  energy: "Energy",
  health: "Healthcare and medical",
  research: "Higher education and research",
  defence: "Defence industry",
  water: "Water and sewerage",
  space: "Space technology",
  government: "Government services",
  "retail-trade": "Retail and trade",
}).map(([id, name], i) => ({ id, name, actRef: i < 11 ? "SOCI sector" : "Additional industry" }));

const records = [
  {
    id: "au-woolworths-dc",
    organisation: ww,
    icon: "cart",
    title: "Supply chain disruption",
    sector: "Retail",
    status: "Recovering",
    severity: "High",
    asxTicker: "WOW",
    peer: "COL",
    affectedStates: ["NSW", "VIC", "QLD", "SA", "NT", "ACT"],
    sociSectors: ["food-grocery", "transport"],
    summary:
      "Online orders remain suspended. Stores are open and deliveries are increasing as distribution systems come back online.",
    servicesAffected: [
      ["Online shopping", "Suspended", "w21"],
      ["Store deliveries", "Recovering", "w23"],
      ["In-store rewards", "Available", "w23"],
      ["Direct supplier deliveries", "Reported", "w18"],
    ],
    unknowns: [
      "When will online orders resume in each region?",
      "How much demand moved to other retailers or in-store purchases?",
    ],
    money:
      "Customers can still shop in stores or order selected products via DoorDash. Coles is a comparison stock. No transfer of revenue is established.",
    timeline: [
      [
        "w4",
        "Customer data accessed",
        "The affected database held about 14 million Australian records. The number of people affected was still under review.",
      ],
      [
        "w8",
        "Online orders suspended",
        "Woolworths isolated more systems and temporarily shut online shopping and Everyday Rewards. Stores remained open.",
      ],
      [
        "w14",
        "Supply gaps reported",
        "Adelaide and Brisbane distribution centres faced disruption. Melbourne and Sydney also reported gaps.",
      ],
      [
        "w16",
        "Online recovery deferred",
        "Woolworths said online services would return in stages in the new year. Stores were receiving deliveries.",
        "Online shopping to stay offline through 31 December.",
      ],
      [
        "s16",
        "Suppliers adjust volumes",
        "Lower intake led to delays for suppliers. Five jurisdictions reported grocery gaps.",
      ],
      [
        "w17",
        "Direct delivery routes",
        "Woolworths contacted over 1,500 suppliers in two days. Some producers began bypassing distribution centres.",
      ],
      [
        "w18",
        "Fresh food rerouted",
        "Milk, cheese, poultry and egg producers were working on direct deliveries. Stock varied across five jurisdictions.",
      ],
      [
        "w20",
        "Stock gaps in six regions",
        "ACT joined NSW, VIC, SA, NT and QLD in reporting gaps. WA and Tasmania maintained supply.",
      ],
      [
        "w21",
        "Core systems restarting",
        "Some distribution systems were coming back. Online services remained deferred until the new year.",
      ],
      [
        "w23",
        "Store deliveries increase",
        "Woolworths reports daily deliveries are increasing as distribution centres recover. All stores are open.",
      ],
    ],
    // Dashed arcs group operational consequences by region. They do not describe freight routes or an attack origin.
    focus: "SYD",
    paths: [
      [
        "Distribution centres",
        "Which distribution centres reported disruption?",
        "Woolworths named Brisbane and Adelaide. Fresh food gaps also reached Sydney and Melbourne. The network later began restoring core systems.",
        "w14",
        ["BNE", "ADL"],
        "Distribution and fulfilment",
      ],
      [
        "Suppliers & logistics",
        "How did suppliers respond?",
        "Some producers arranged direct store deliveries. Woolworths contacted over 1,500 suppliers in two days. This is an outreach count, not a count of losses.",
        "w17",
        ["MEL", "DRW"],
        "Direct store deliveries",
      ],
      [
        "Customer demand",
        "Where might grocery spend move?",
        "Shoppers could move to stores, DoorDash or other grocers while online ordering is unavailable. The ACT reported stock gaps on 20 December.",
        "w20",
        ["CBR"],
        "Channel switching",
        "Compare online order availability with a dated restoration notice. Revisit when online checkout resumes.",
      ],
    ],
  },
  {
    id: "au-auspost-edi",
    organisation: "Australia Post",
    icon: "parcel",
    title: "Customer data exposure",
    sector: "Logistics",
    severity: "High",
    status: "Contained",
    sociSectors: ["transport", "communications"],
    summary:
      "Australia Post reported unauthorised access to customer and staff data. Deliveries and other postal services continued.",
    servicesAffected: [
      ["Postal services", "Operational", "a23"],
      ["Customer records", "Accessed", "a23"],
      ["Staff records", "Accessed", "a8"],
    ],
    unknowns: ["Which delivery instructions need to be changed?"],
    money:
      "Separate customer notification costs from parcel revenue. The operator reported no interruption to delivery services.",
    timeline: [
      [
        "a8",
        "Access contained",
        "Australia Post disclosed access to customer and staff data. It reported no operational disruption.",
      ],
      ["a17", "Court orders issued", "An interim injunction restricted the sharing of the affected data."],
      [
        "a23",
        "Customer notice updated",
        "Australia Post says delivery instructions may be among the data accessed. Postal services were unaffected.",
      ],
    ],
    paths: [
      [
        "Customer records",
        "What information was involved?",
        "Contact details and some delivery instructions may have been accessed.",
        "a23",
      ],
      [
        "Delivery partners",
        "What should partners check?",
        "Review standing delivery instructions with customers through established channels.",
        "a23",
        [],
        "Partner review",
        "Review only if standing instructions exist. Close once the customer confirms them.",
      ],
      [
        "Service desks",
        "What could change for support?",
        "Unexpected parcel messages may lead to more verification requests.",
        "a23",
        [],
        "Service demand",
        "Check enquiry volumes against normal seasonal traffic.",
      ],
    ],
  },
  {
    id: "au-home-affairs",
    organisation: "Home Affairs",
    icon: "civic",
    title: "Online services offline",
    sector: "Government",
    status: "Investigating",
    severity: "High",
    sociSectors: ["government"],
    summary:
      "The department took some online forms and portals offline as a precaution. The reported incident concerns a non-core service.",
    servicesAffected: [
      ["Selected forms and portals", "Offline", "h20"],
      ["Alternative channels", "Available", "h23"],
    ],
    unknowns: ["Which specific forms are unavailable?", "What is the restoration timetable?"],
    money: "Manual processing could add administrative hours. No cost or border delay has been established.",
    timeline: [
      [
        "h20",
        "Forms taken offline",
        "The department reported disruption to limited non-core services. Alternative arrangements were in place where possible.",
      ],
      [
        "h23",
        "Alternative channels available",
        "The department notice describes containment and alternative arrangements for affected services.",
      ],
    ],
    paths: [
      [
        "Online forms",
        "What was taken offline?",
        "Selected online forms and portals were withdrawn during the investigation.",
        "h20",
      ],
      [
        "Assisted channels",
        "How can users continue?",
        "The department offers alternative arrangements. Confirm the channel for each service.",
        "h23",
      ],
      [
        "Processing queues",
        "Could turnaround times change?",
        "Alternative processing could increase waiting times for applicants.",
        "h23",
        [],
        "Enquiry volumes",
        "Reassess if forms return or queues remain at normal levels.",
      ],
    ],
  },
  {
    id: "au-yotpo-retail",
    organisation: "Yotpo",
    icon: "cloud",
    title: "Third-party data breach",
    sector: "Software",
    status: "Contained",
    severity: "Medium",
    sociSectors: ["retail-trade", "data-cloud"],
    summary:
      "Yotpo reported containment. IKEA Australia says some customer data held by Yotpo was accessed. IKEA systems were unaffected.",
    servicesAffected: [
      ["Yotpo data", "Accessed", "y14"],
      ["IKEA systems", "Unaffected", "y21"],
    ],
    unknowns: ["Which Australian merchants received individual notices?"],
    money:
      "Review handling costs depend on the number of merchants notified. No payment processing loss was reported in these notices.",
    timeline: [
      [
        "y14",
        "Access contained",
        "Yotpo reported that some customer stores were included and that it notified affected stores.",
      ],
      [
        "y21",
        "IKEA Australia notified customers",
        "Customers who submitted product reviews in 2024 or earlier may be affected. IKEA systems were unaffected.",
      ],
    ],
    paths: [
      [
        "Reviews platform",
        "Which provider was involved?",
        "Yotpo supplies ratings and reviews. The provider confirmed unauthorised access to data.",
        "y14",
      ],
      [
        "IKEA Australia",
        "Which customer cohort was identified?",
        "IKEA identified reviews from 2024 or earlier as a potential exposure.",
        "y21",
      ],
      [
        "Customer support",
        "What should support teams watch?",
        "Customers may ask about unexpected refund messages.",
        "y21",
        [],
        "Refund enquiries",
        "Review if the affected cohort changes or enquiries stay flat.",
      ],
    ],
  },
  {
    id: "au-bunnings-trade",
    organisation: "Bunnings",
    icon: "hammer",
    title: "Order data exposure",
    sector: "Retail",
    status: "Monitoring",
    severity: "Medium",
    sociSectors: ["retail-trade"],
    asxTicker: "WES",
    peer: "WOW",
    summary:
      "Bunnings identified access to customer and supplier records. A later update extended the scope to e-commerce orders.",
    servicesAffected: [
      ["Order information", "Accessed", "b23"],
      ["Payment card details", "Unaffected", "b23"],
    ],
    unknowns: ["How many additional customers were affected by the second incident?"],
    money:
      "Supplier communications and customer support may cost more. Exposure of order data does not establish a sales interruption.",
    timeline: [
      [
        "b10",
        "Initial notice",
        "Bunnings initially identified approximately 70,000 customer and supplier records.",
      ],
      ["b14", "Scope expanded", "Wesfarmers reported additional access to online customer information."],
      [
        "b23",
        "Remediation reported",
        "Bunnings describes a common cause across the two incidents and says it has addressed the issue.",
      ],
    ],
    paths: [
      [
        "Customer accounts",
        "Who was included initially?",
        "The first notice covered both customers and suppliers.",
        "b10",
      ],
      [
        "Online orders",
        "What changed in scope?",
        "The review extended to e-commerce order information including Marketplace purchases.",
        "b23",
      ],
      [
        "Trade enquiries",
        "Could service demand change?",
        "Customers could seek additional order confirmation.",
        "b23",
        [],
        "Order checks",
        "Compare service calls with ordinary seasonal volumes.",
      ],
    ],
  },
  {
    id: "au-nab-settlement",
    organisation: "National Australia Bank",
    icon: "bank",
    title: "Digital banking outage",
    sector: "Banking",
    status: "Restored",
    severity: "Low",
    sociSectors: ["financial"],
    asxTicker: "NAB",
    peer: "CBA",
    summary:
      "NAB restored internet and app banking after a denial-of-service attack. The bank says customer information was not accessed.",
    servicesAffected: [
      ["App banking", "Restored", "n9"],
      ["Internet banking", "Restored", "n9"],
    ],
    unknowns: ["How many customers deferred payments during the outage?"],
    money:
      "Delayed access may shift transaction timing. No interbank settlement failure or transfer of deposits has been established.",
    timeline: [
      [
        "n9",
        "Digital access restored",
        "NAB reported a disruption from about 4:45 pm AEDT and restored internet and app banking.",
      ],
      [
        "n18",
        "Customer data update",
        "NAB confirmed that no customer information was accessed in the 9 December disruption.",
      ],
    ],
    paths: [
      [
        "Digital banking",
        "Which services were interrupted?",
        "NAB named app and internet banking. It reported both restored.",
        "n9",
      ],
      [
        "Account information",
        "Was customer data accessed?",
        "The bank reported that no customer information was accessed during the disruption.",
        "n18",
      ],
      [
        "Payment timing",
        "Did payments move to other channels?",
        "Customers may have retried after restoration. A shift to another bank is unconfirmed.",
        "n9",
        [],
        "Payment retries",
        "Check transaction timestamps before counting a missed payment.",
      ],
    ],
  },
  {
    id: "au-bazaarvoice-retail",
    organisation: "Bazaarvoice",
    icon: "quote",
    title: "Third-party data breach",
    sector: "Software",
    status: "Contained",
    severity: null,
    sociSectors: ["retail-trade", "data-cloud"],
    summary:
      "Bazaarvoice reports that data was copied from one of its cloud environments. Australian retailers have told customers. Sparky Direct says its systems were not breached. Baby Bunting says its website, stores and payments were not affected.",
    servicesAffected: [
      ["Bazaarvoice data", "Accessed", "v12"],
      ["Bazaarvoice services", "Operational", "v12"],
      ["Passwords and card details in the copied data", "Not included", "v12"],
      ["Sparky Direct website and systems", "Not breached", "v10"],
      ["Baby Bunting website, stores and payments", "Unaffected", "v16"],
    ],
    unknowns: [
      "Which other Australian retailers had customer data copied?",
      "How many Australian customers are affected in total?",
      "Is the record of what was copied complete?",
    ],
    money:
      "No cost or lost revenue is stated in these notices. Support effort depends on how many customers each retailer contacts.",
    timeline: [
      [
        "v10",
        "Sparky Direct notice updated",
        "Access and copying 15 to 22 October. Identified by Bazaarvoice on 24 November. Customer data confirmed to Sparky Direct on 28 November. The shop first published this notice and emailed about 17,300 customers on 3 December. Its website and systems were not breached.",
      ],
      [
        "v12",
        "Supplier statement updated",
        "Access and copying 15 to 22 October. Detected 24 November. Initial notice to active clients 25 November; affected clients notified 27 November. Data the attacker claims to have taken was published on 9 December.",
      ],
      [
        "v16",
        "Baby Bunting notified customers",
        "Some customer information was taken from Bazaarvoice's systems. The retailer's website, stores and payment systems were not affected.",
      ],
      [
        "v19",
        "Officeworks message reported",
        "ABC reported that Officeworks told customers email addresses, order IDs and nicknames had been accessed, but no passwords or payment information.",
      ],
      [
        "v21",
        "Bondi Sands notice",
        "Certain customer information was accessed and copied. No payment details or login credentials were involved. The notice says it was published on 15 December; the page data shows an edit on 21 December.",
      ],
    ],
    paths: [
      [
        "Reviews platform",
        "Which provider was involved?",
        "Bazaarvoice runs product reviews and review request emails for Sparky Direct.",
        "v10",
      ],
      [
        "Affected orders",
        "Which order periods did a retailer identify?",
        "Sparky Direct says the affected records relate to orders from 10 September to 22 October 2026, 3 November to 3 December 2025 and a few on 17 March 2026.",
        "v10",
      ],
      [
        "Customer support",
        "What should support teams watch?",
        "Baby Bunting warns of scam messages that mention a real order, amount or date.",
        "v16",
        [],
        "Scam enquiries",
        "Review if the retailer reports a wider set of data or enquiries stay flat.",
      ],
    ],
  },
];

export const SHARED_INFRASTRUCTURE = [
  [
    "distribution",
    "Distribution centres",
    "au-woolworths-dc",
    "w14",
    "Brisbane and Adelaide distribution operations",
  ],
  ["delivery", "DoorDash", "au-woolworths-dc", "w21", "Alternative delivery for selected items"],
  ["reviews", "Yotpo reviews", "au-yotpo-retail", "y21", "IKEA Australia confirmed use of the service"],
  ["shop-reviews", "Bazaarvoice reviews", "au-bazaarvoice-retail", "v10", "Sparky Direct confirmed use of the service"],
  ["post", "Australia Post", "au-auspost-edi", "a23", "Postal operations continued"],
  ["bank", "NAB digital banking", "au-nab-settlement", "n9", "Internet and app banking restored"],
  ["trade", "Bunnings Marketplace", "au-bunnings-trade", "b23", "Online order records within scope"],
  ["government", "Home Affairs forms", "au-home-affairs", "h20", "Alternative channels for selected forms"],
].map(([id, name, incidentId, key, category]) => ({ id, name, incidentId, source: cite(key), category }));

// A walk-forward reconstruction: train only on earlier bulletins. No retroactive provider attribution.
const gaps = [
  ["w14", "NSW VIC SA QLD"],
  ["s16", "NSW VIC SA QLD ACT"],
  ["w17", "NSW VIC SA QLD NT"],
  ["w18", "NSW VIC SA QLD NT"],
  ["w20", "NSW VIC SA QLD NT ACT"],
];
const completeBulletins = gaps.slice(1);
export const CALIBRATION_LEDGER = completeBulletins.slice(1).flatMap(([key], i) => {
  const before = completeBulletins.slice(0, i + 2);
  const next = completeBulletins[i + 2];
  return ["NSW", "VIC", "SA", "QLD", "NT", "ACT", "WA", "TAS"].map((region) => {
    const count = before.filter(([, list]) => list.split(" ").includes(region)).length;
    return {
      id: key + "-" + region,
      incidentId: records[0].id,
      region,
      statement: `${region} reports grocery gaps in the next state breakdown`,
      provider: "Cascade · historical frequency backtest",
      issuedAt: cite(key).at,
      inputs: before.map(([k]) => cite(k)),
      probability: count / before.length,
      outcome: next ? Number(next[1].split(" ").includes(region)) : null,
      resolvedAt: next ? cite(next[0]).at : null,
      source: next ? cite(next[0]) : null,
    };
  });
});

export const INCIDENTS = records.map(({ paths, timeline, ...r }) => {
  const replaySteps = timeline.map(([key, delta, known, predicted], step) => ({
    step,
    delta,
    known,
    predicted: predicted || null,
    source: cite(key),
    regions: gaps.find(([k]) => k === key)?.[1].split(" "),
    at: cite(key).at,
  }));
  const latest = replaySteps.at(-1);
  const branches = paths.map(([category, question, headline, key, hubs = [], detail, condition], i) => ({
    id: `${r.id}-${i + 1}`,
    order: i + 1,
    category,
    question,
    headline,
    source: cite(key),
    regionalSource: hubs.length ? cite("w20") : null,
    hubs,
    detail: detail || category,
    epistemic: condition ? "Projection" : "Reported",
    invalidation: condition || null,
    probability: null,
    horizon: condition ? "Next 7 days" : cite(key).at,
  }));
  const scenarios = Object.fromEntries(
    ["best", "baseline", "worst"].map((label, i) => {
      const days = [1, 7, 30][i];
      const retail = r.id === records[0].id;
      return [
        label,
        {
          label,
          simulation: true,
          days,
          probability: null,
          revenueExposedAudM: retail ? Number(((8713 / 364) * days).toFixed(2)) : null,
          assumption: retail
            ? `If online ordering is unavailable for ${days} more ${days === 1 ? "day" : "days"}, FY26 Australian Food online sales of $8,713M over 364 days give the gross channel value. Excludes substitution and seasonal peaks.`
            : `Plan for ${days} ${days === 1 ? "day" : "days"} of follow-up work. No audited daily cost is available.`,
          invalidation: retail
            ? "Recalculate when online checkout returns or actual sales become available."
            : r.unknowns[0],
          source: retail ? cite("fy") : latest.source,
          watch: branches.slice(0, i + 1).map((b) => b.id),
        },
      ];
    }),
  );
  return {
    ...r,
    affectedStates: r.affectedStates || [],
    regionScope: r.affectedStates ? "Published stock gaps · 20 Dec" : "Australia · state split unknown",
    branches,
    scenarios,
    replaySteps,
    sources: [...new Set([...timeline.map((row) => row[0]), ...(r.id === records[0].id ? ["fy"] : [])])].map(
      cite,
    ),
    reportedAt: replaySteps[0].at,
    updatedAt: latest.at,
    whatChanged: { at: latest.at, deltaSummary: latest.known, source: latest.source },
  };
});

export function replay(inc, n) {
  const step = Math.max(0, Math.min(inc.replaySteps.length - 1, Math.floor(Number(n) || 0)));
  const replaySteps = inc.replaySteps.slice(0, step + 1);
  return { id: inc.id, organisation: inc.organisation, replaySteps, asOf: replaySteps.at(-1).at };
}

export const HISTORICAL_BENCHMARKS = [
  {
    event: "DP World Australia",
    at: "2023-11-28",
    summary:
      "Port operations resumed on 13 November. The backlog of 30,137 containers cleared on 20 November. Restoration and clearance were seven days apart.",
    url: "https://www.dpworld.com/australia/news/releases/media-statement-update-on-cybersecurity-incident",
  },
];
