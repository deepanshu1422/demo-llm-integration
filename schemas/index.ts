import { z } from "zod";

/**
 * Schema registry.
 *
 * Each entry pairs a human-facing description with a zod schema. The zod
 * schema is the single source of truth: it (1) generates the JSON Schema we
 * hand to the LLM's structured-output / tool-calling interface, and (2)
 * validates the model's response. If validation fails we re-prompt the model
 * with the validation errors (see lib/extract.ts).
 *
 * `.describe()` calls matter: they flow into the JSON Schema and meaningfully
 * improve extraction accuracy because the model sees per-field intent.
 */

// ---------------------------------------------------------------------------
// Invoice
// ---------------------------------------------------------------------------
const lineItem = z.object({
  description: z.string().describe("What the line item is for."),
  quantity: z.number().describe("Units billed. Use 1 if not stated."),
  unitPrice: z.number().describe("Price per unit in the invoice currency."),
  amount: z.number().describe("quantity * unitPrice for this line."),
});

export const invoiceSchema = z.object({
  invoiceNumber: z.string().describe("The invoice identifier / number."),
  issueDate: z
    .string()
    .describe("Date issued, normalised to ISO 8601 (YYYY-MM-DD)."),
  dueDate: z
    .string()
    .nullable()
    .describe("Payment due date as ISO 8601, or null if not present."),
  vendorName: z.string().describe("The company issuing the invoice."),
  billToName: z.string().nullable().describe("Who the invoice is billed to."),
  currency: z
    .string()
    .describe("ISO 4217 currency code, e.g. USD, EUR. Infer from symbols."),
  lineItems: z.array(lineItem).describe("Each billed line."),
  subtotal: z.number().nullable().describe("Pre-tax total, or null."),
  tax: z.number().nullable().describe("Tax amount, or null."),
  total: z.number().describe("Final amount due."),
});

// ---------------------------------------------------------------------------
// Contact (e.g. from an email signature or intro)
// ---------------------------------------------------------------------------
export const contactSchema = z.object({
  fullName: z.string().describe("The person's full name."),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  email: z
    .string()
    .nullable()
    .describe("Primary email address, or null if absent."),
  phone: z
    .string()
    .nullable()
    .describe("Phone number in E.164 if derivable, else as written."),
  jobTitle: z.string().nullable(),
  company: z.string().nullable(),
  website: z.string().nullable(),
  linkedin: z.string().nullable().describe("LinkedIn profile URL if present."),
});

// ---------------------------------------------------------------------------
// Job posting
// ---------------------------------------------------------------------------
export const jobPostingSchema = z.object({
  title: z.string().describe("The role title."),
  company: z.string().nullable(),
  location: z.string().nullable().describe("Location text as written."),
  remote: z
    .enum(["remote", "hybrid", "onsite", "unspecified"])
    .describe("Work arrangement."),
  employmentType: z
    .enum(["full-time", "part-time", "contract", "internship", "unspecified"])
    .describe("Employment type."),
  seniority: z
    .enum(["intern", "junior", "mid", "senior", "lead", "unspecified"])
    .describe("Seniority level inferred from the text."),
  salaryMin: z.number().nullable().describe("Lower salary bound, or null."),
  salaryMax: z.number().nullable().describe("Upper salary bound, or null."),
  salaryCurrency: z.string().nullable().describe("Currency code, or null."),
  skills: z
    .array(z.string())
    .describe("Required or named skills/technologies."),
  responsibilities: z.array(z.string()).describe("Key responsibilities."),
});

// ---------------------------------------------------------------------------
// Support ticket
// ---------------------------------------------------------------------------
export const supportTicketSchema = z.object({
  summary: z.string().describe("One-sentence summary of the issue."),
  category: z
    .enum(["billing", "bug", "feature-request", "account", "how-to", "other"])
    .describe("Best-fit category."),
  priority: z
    .enum(["low", "medium", "high", "urgent"])
    .describe("Inferred priority from tone and impact."),
  sentiment: z
    .enum(["positive", "neutral", "negative", "angry"])
    .describe("Customer sentiment."),
  customerName: z.string().nullable(),
  productArea: z
    .string()
    .nullable()
    .describe("Which product/feature the ticket concerns, or null."),
  actionRequired: z
    .boolean()
    .describe("True if the team must take action to resolve."),
  suggestedReply: z
    .string()
    .describe("A short, professional first-response draft."),
});

// ---------------------------------------------------------------------------
// Registry + sample inputs
// ---------------------------------------------------------------------------
export type SchemaKey = "invoice" | "contact" | "job-posting" | "support-ticket";

export interface SchemaDef {
  key: SchemaKey;
  label: string;
  description: string;
  schema: z.ZodTypeAny;
  /** A realistic sample input so reviewers can click "Load sample". */
  sample: string;
}

export const SCHEMAS: Record<SchemaKey, SchemaDef> = {
  invoice: {
    key: "invoice",
    label: "Invoice",
    description: "Extract structured billing data from invoice text.",
    schema: invoiceSchema,
    sample: `ACME SUPPLIES LLC
Invoice #INV-2024-0912
Date: March 4, 2024   Terms: Net 30

Bill To: Northwind Trading Co.

Qty  Description                 Unit       Amount
2    Standing desk (electric)    $480.00    $960.00
5    Ergonomic chair             $210.00    $1,050.00
1    Cable management kit        $45.00     $45.00

Subtotal: $2,055.00
Tax (8.5%): $174.68
Total Due: $2,229.68 USD`,
  },
  contact: {
    key: "contact",
    label: "Contact",
    description: "Pull a clean contact card from an email signature or intro.",
    schema: contactSchema,
    sample: `Hi — great chatting today. Looping in my details below.

Best,
Dr. Priya Raman
VP of Engineering, Lumina Robotics
priya.raman@luminarobotics.io | +1 (415) 555-0188
linkedin.com/in/priyaraman  ·  www.luminarobotics.io`,
  },
  "job-posting": {
    key: "job-posting",
    label: "Job posting",
    description: "Normalise a job ad into structured fields.",
    schema: jobPostingSchema,
    sample: `Senior Backend Engineer (Remote, US)
Stripeline — Payments Infrastructure

We're hiring a Senior Backend Engineer to own our ledger service.
$160,000–$195,000 + equity. Full-time.

You will:
- Design and operate high-throughput payment APIs
- Lead migrations to event-sourced architecture
- Mentor mid-level engineers

Must have: Go, PostgreSQL, Kafka, distributed systems, 5+ yrs.`,
  },
  "support-ticket": {
    key: "support-ticket",
    label: "Support ticket",
    description: "Triage a raw support message into routable fields.",
    schema: supportTicketSchema,
    sample: `Subject: Charged twice and now locked out??

This is ridiculous. I got billed $49 TWICE this month for the Pro plan
and when I tried to log in to fix it your app just says "account suspended".
I have a client demo in an hour. Please sort this out immediately.

— Marcus Webb`,
  },
};

export const SCHEMA_LIST: SchemaDef[] = Object.values(SCHEMAS);
