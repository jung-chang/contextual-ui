// The replies the README screenshots show. Made-up data only.
export const SPECS: Record<string, { ask?: string; answer: string; code: string }> = {
  dashboard: {
    ask: "How did signups do this quarter?",
    answer: "Signups grew 38% this quarter, driven by the referral program; paid search flattened in August.",
    code: `Card("Signups, Q3", [
  Row([Metric("Signups", "12,480", "+38% vs Q2", tone: "good"), Metric("Activation", "61%", "+4 pts"), Metric("Cost / signup", "$4.10", "−18%", tone: "good")]),
  Chart("line", ["Jun", "Jul", "Aug", "Sep"], {Referral: [900, 1600, 2300, 3100], "Paid search": [1500, 1700, 1650, 1620], Organic: [700, 760, 820, 900]}),
  Chart("bar", ["Jun", "Jul", "Aug", "Sep"], {Free: [1800, 2400, 2900, 3500], Pro: [900, 1200, 1400, 1700], Team: [400, 460, 470, 420]}, stacked: true)
])`,
  },
  claims: {
    ask: "Why does checkout time out for some users?",
    answer: "The payment client's new 30-second default timeout is the cause; I verified it locally and need two things confirmed before I patch it.",
    code: `Card("Checkout timeouts", [
  Claims([
    {text: "The timeout comes from the payment client, not the database", confidence: "verified", file: "src/payments/client.ts", line: 42, evidence: "Reproduced: /checkout hangs 30s inside createIntent()"},
    {text: "It started with the SDK upgrade to 14.2", confidence: "likely", evidence: "First report the day PR #812 shipped; the changelog adds a default timeout"},
    {text: "Only EU cards are affected", confidence: "guess", evidence: "3 of 3 reports are EU cards, a small sample"}
  ]),
  Assumptions([
    {text: "Fix it by passing an explicit 10s timeout with one retry", why: "Matches the other API clients in src/http"},
    "Ship it as a 1.4.3 patch release today"
  ], title: "Before I patch it")
])`,
  },
  planning: {
    ask: "What should we build next quarter?",
    answer: "SSO and faster search are the clear bets; offline mode costs the most for the least.",
    code: `Card("Next quarter", [
  Quadrant([
    {label: "SSO", x: 4, y: 5, note: "Blocks two enterprise deals"},
    {label: "Faster search", x: 2.5, y: 4.4},
    {label: "Dark mode", x: 1.8, y: 3.6},
    {label: "CSV export", x: 1.4, y: 2.2},
    {label: "Offline mode", x: 4.7, y: 2.4},
    {label: "Audit log", x: 3.4, y: 3.4}
  ], "Effort", "Impact", ["Quick wins", "Big bets", "Fill-ins", "Money pits"]),
  Range([
    {name: "SSO", low: 3, likely: 4, high: 7},
    {name: "Faster search", low: 1.5, likely: 2, high: 4},
    {name: "Dark mode", low: 1, likely: 1.5, high: 2}
  ], "weeks")
])`,
  },
  plan: {
    ask: "Fix the retry bug in the worker.",
    answer: "The retry bug has two causes; here is the fix plan.",
    code: `Card("Retry fix plan", [
  Plan([
    {title: "Keep the payload on requeue", detail: "requeue() passes only the job id, so a retried job runs with an empty payload.", files: ["src/worker/queue.ts:88"], estimate: "1h"},
    {title: "Cap the backoff", detail: "Delay doubles forever on a stuck job. Stop at a ceiling and send the job to the dead-letter queue.", files: ["src/worker/queue.ts:120"], estimate: "2h"},
    {title: "Release 1.4.2", detail: "Run the worker tests, then tag and deploy.", estimate: "30m"}
  ], comments: true),
  Button("Add a regression test", Queue("Also add a regression test.")),
  Button("Alert on dead letters", Queue("Alert when a job lands in the dead-letter queue.")),
  Other()
])`,
  },
};
