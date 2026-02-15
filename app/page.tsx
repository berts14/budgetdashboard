"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type SectionKey = "profile" | "dashboard" | "bills" | "transactions" | "loans" | "import";

type Transaction = {
  id: string;
  date: string;
  description: string;
  amount: number;
  category: string;
  type: "income" | "expense";
  account?: "Checking" | "Savings" | "Unassigned";
  source?: "csv" | "bank" | "manual";
};

type Budget = {
  category: string;
  limit: number;
};

type Bill = {
  id: string;
  name: string;
  amount: number;
  dueDate: string; // ISO date string
  category?: string;
  paid?: boolean;
  frequency?: "manual" | "weekly" | "biweekly" | "monthly";
  anchorDate?: string; // ISO date string for recurring start
  lastPaidAt?: string;
};

type Loan = {
  id: string;
  type: string;
  name: string;
  amount: number;
  createdAt: string;
};

type LoanPayment = {
  id: string;
  loanId: string;
  date: string;
  amount: number;
  source: "manual" | "csv" | "scheduled";
};

type LoanCharge = {
  id: string;
  loanId: string;
  date: string;
  amount: number;
  source: "manual" | "scheduled";
};

type Rule = {
  id: string;
  keyword: string;
  category: string;
  account?: "Checking" | "Savings" | "Unassigned";
  type?: "income" | "expense" | "auto";
};

type ImportLog = {
  id: string;
  kind: "transactions" | "bills" | "loanPayments" | "loanCharges";
  fileName: string;
  parsed: number;
  skipped: number;
  timestamp: string;
};

type BudgetProfile = {
  name: string;
  savedAt: string;
  data: {
    transactions: Transaction[];
    budgets: Budget[];
    bills: Bill[];
    loans: Loan[];
    loanPayments: LoanPayment[];
    loanCharges: LoanCharge[];
    rules: Rule[];
    importLogs: ImportLog[];
    rolloverByCategory: Record<string, number>;
    rolloverMonth: string;
    rolloverEnabledByCategory: Record<string, boolean>;
    weeklyBudget: number;
    weeklyPay: number;
    currentBalance: number;
    incomeAdjustment: number;
    expenseAdjustment: number;
    statementYear: number;
    importAccount: typeof DEFAULT_IMPORT_ACCOUNT;
    showAllBills: boolean;
    includeTransactionIncome: boolean;
  };
};

const DEFAULT_WEEKLY_BUDGET = 500;
const DEFAULT_WEEKLY_PAY = 0;
const DEFAULT_CURRENT_BALANCE = 0;
const DEFAULT_IMPORT_ACCOUNT: "Auto" | "Checking" | "Savings" = "Checking";
const MIN_BILL_DATE = "2026-01-01";

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  Groceries: ["grocery", "market", "walmart", "costco", "aldi", "kroger", "trader joe", "whole foods"],
  Housing: ["rent", "mortgage", "zillow"],
  Transport: ["uber", "lyft", "gas", "shell", "exxon", "chevron", "bp", "parking"],
  Dining: ["restaurant", "cafe", "coffee", "bar", "grill", "mcdonald", "pizza", "chipotle", "starbucks"],
  Utilities: ["utility", "electric", "water", "internet", "comcast", "verizon", "att"],
  Entertainment: ["netflix", "spotify", "hulu", "disney", "movie", "ticket"],
  Subscriptions: ["subscription", "membership", "recurring", "prime", "icloud", "apple music", "app store", "google play"],
  Apple: ["apple", "itunes"],
  Health: ["pharmacy", "walgreens", "cvs", "clinic", "doctor", "health"],
  Travel: ["airbnb", "hotel", "delta", "united", "american airlines", "southwest"],
  Transfers: ["transfer", "zelle", "ach", "wire", "venmo", "cashapp", "cash app", "paypal", "p2p"],
  Fees: ["fee", "overdraft", "nsf", "service charge", "late fee", "monthly maintenance"],
  Taxes: ["tax", "irs", "state tax", "city tax"],
  Refunds: ["refund", "reversal", "chargeback", "credit"],
  Income: ["payroll", "paycheck", "stripe", "shopify", "deposit", "salary", "venmo"],
};

const DEFAULT_BUDGETS: Budget[] = [
  { category: "Groceries", limit: 550 },
  { category: "Housing", limit: 1500 },
  { category: "Transport", limit: 220 },
  { category: "Dining", limit: 320 },
  { category: "Entertainment", limit: 160 },
  { category: "Utilities", limit: 260 },
];

const STARTER_TRANSACTIONS: Transaction[] = [
  {
    id: "t1",
    date: "2026-02-02",
    description: "Payroll Deposit",
    amount: 2800,
    category: "Income",
    type: "income",
    account: "Checking",
    source: "bank",
  },
  {
    id: "t2",
    date: "2026-02-03",
    description: "Whole Foods",
    amount: -86.5,
    category: "Groceries",
    type: "expense",
    account: "Checking",
    source: "csv",
  },
];

const SAMPLE_TRANSACTION_IDS = new Set(["t3", "t4", "t5"]);

const DEFAULT_BILLS: Bill[] = [
  { id: "b1", name: "Rent", amount: 1500, dueDate: "2026-03-01", category: "Housing", paid: false, frequency: "monthly", anchorDate: "2026-03-01" },
  { id: "b2", name: "Electric", amount: 120, dueDate: "2026-02-12", category: "Utilities", paid: false, frequency: "monthly", anchorDate: "2026-02-12" },
  { id: "b3", name: "Internet", amount: 85, dueDate: "2026-02-20", category: "Utilities", paid: false, frequency: "monthly", anchorDate: "2026-02-20" },
  { id: "b4", name: "Credit Card", amount: 400, dueDate: "2026-02-15", category: "Debt", paid: false, frequency: "monthly", anchorDate: "2026-02-15" },
  { id: "b5", name: "Phone", amount: 70, dueDate: "2026-02-25", category: "Utilities", paid: false, frequency: "monthly", anchorDate: "2026-02-25" },
];

const STORAGE_KEYS = {
  transactions: "bc_transactions",
  budgets: "bc_budgets",
  lastSync: "bc_last_sync",
  weeklyBudget: "bc_weekly_budget",
  bills: "bc_bills",
  weeklyPay: "bc_weekly_pay",
  currentBalance: "bc_current_balance",
  statementYear: "bc_statement_year",
  profileLocked: "bc_profile_locked",
  incomeAdjustment: "bc_income_adjustment",
  expenseAdjustment: "bc_expense_adjustment",
  importAccount: "bc_import_account",
  profiles: "bc_profiles",
  activeProfile: "bc_active_profile",
  includeTxIncome: "bc_include_tx_income",
  loans: "bc_loans",
  loanPayments: "bc_loan_payments",
  loanCharges: "bc_loan_charges",
  rules: "bc_rules",
  importLogs: "bc_import_logs",
  rolloverByCategory: "bc_rollover_by_category",
  rolloverMonth: "bc_rollover_month",
  rolloverEnabledByCategory: "bc_rollover_enabled_by_category",
  ocrEnabled: "bc_ocr_enabled",
  autosaveProfiles: "bc_autosave_profiles",
};

const currency = (value: number) =>
  value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  });

const stripNonPrintable = (input: string) =>
  input.replace(/[^\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim();

const isValidIsoDate = (iso: string) => {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() + 1 === m && date.getUTCDate() === d;
};

const normalizeDate = (input: string): string | null => {
  // Accepts yyyy-mm-dd, yyyy/m/d, mm/dd/yyyy, mm-dd-yy
  const trimmed = input.trim();
  const iso = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (iso) {
    const normalized = `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
    return isValidIsoDate(normalized) ? normalized : null;
  }
  const mdy = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (mdy) {
    const [_, m, d, yRaw] = mdy;
    const y = yRaw.length === 2 ? `20${yRaw}` : yRaw.padStart(4, "20");
    const normalized = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    return isValidIsoDate(normalized) ? normalized : null;
  }
  return null;
};

const normalizeDateWithYear = (input: string, fallbackYear: number): string | null => {
  const trimmed = input.trim();
  const mmdd = trimmed.match(/^(\d{1,2})[-/](\d{1,2})$/);
  if (mmdd) {
    const normalized = `${fallbackYear}-${mmdd[1].padStart(2, "0")}-${mmdd[2].padStart(2, "0")}`;
    return isValidIsoDate(normalized) ? normalized : null;
  }
  return normalizeDate(trimmed);
};

const extractTransactionsFromLines = (
  lines: string[],
  fallbackYear?: number
): Omit<Transaction, "id" | "category" | "type">[] => {
  const rows: Omit<Transaction, "id" | "category" | "type">[] = [];
  for (const rawLine of lines) {
    const line = stripNonPrintable(rawLine);
    if (!line) continue;
    const dateMatch = line.match(/(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4})/);
    const amountMatch = line.match(/(-?\$?\(?\d{1,3}(?:,\d{3})*(?:\.\d{2})?\)?)(?!.*-?\$?\(?\d{1,3}(?:,\d{3})*(?:\.\d{2})?\)?)/);
    if (!dateMatch || !amountMatch) continue;
    const dateStr = normalizeDate(dateMatch[1]) || (fallbackYear ? normalizeDateWithYear(dateMatch[1], fallbackYear) : null);
    if (!dateStr) continue;
    const amountRaw = amountMatch[1].replace(/\$/g, "").replace(/,/g, "");
    const negative = /\(|-\d/.test(amountRaw) || amountRaw.endsWith(")");
    const numeric = parseFloat(amountRaw.replace(/[()]/g, ""));
    if (Number.isNaN(numeric)) continue;
    const amount = negative ? -numeric : numeric;
    const descStart = dateMatch.index !== undefined ? dateMatch.index + dateMatch[1].length : 0;
    const descEnd = amountMatch.index !== undefined ? amountMatch.index : line.length;
    const description = line.slice(descStart, descEnd).replace(/\s+/g, " ").trim() || "Transaction";
    rows.push({ date: dateStr, description, amount });
  }
  return rows;
};

const parseMoneyToken = (raw: string): number | null => {
  const cleaned = raw.replace(/\$/g, "").replace(/,/g, "");
  const negative = /\(|-\d/.test(cleaned) || cleaned.endsWith(")");
  const numeric = parseFloat(cleaned.replace(/[()]/g, ""));
  if (Number.isNaN(numeric)) return null;
  return negative ? -numeric : numeric;
};

const isLikelyGibberish = (text: string) => {
  const compact = text.replace(/\s+/g, "");
  if (!compact) return true;
  const alphaNum = compact.replace(/[^A-Za-z0-9]/g, "");
  return alphaNum.length / compact.length < 0.25;
};

const extractTransactionsFromPdfItems = (
  items: Array<{ str?: string; transform?: number[] }>,
  fallbackYear: number
): Omit<Transaction, "id" | "category" | "type">[] => {
  const linesMap = new Map<number, Array<{ str: string; x: number; y: number }>>();
  items.forEach((item) => {
    if (!item.str || !item.transform) return;
    const str = stripNonPrintable(item.str);
    if (!str) return;
    const x = item.transform[4];
    const y = item.transform[5];
    const key = Math.round(y / 2) * 2;
    if (!linesMap.has(key)) linesMap.set(key, []);
    linesMap.get(key)!.push({ str, x, y });
  });

  const lines = Array.from(linesMap.values())
    .map((itemsForLine) => itemsForLine.sort((a, b) => a.x - b.x))
    .sort((a, b) => (b[0]?.y || 0) - (a[0]?.y || 0));

  const rows: Omit<Transaction, "id" | "category" | "type">[] = [];
  let current: Omit<Transaction, "id" | "category" | "type"> | null = null;

  lines.forEach((parts) => {
    const text = parts.map((p) => p.str).join(" ").replace(/\s+/g, " ").trim();
    if (!text) return;
    const lower = text.toLowerCase();
    if (lower.includes("date") && lower.includes("amount") && lower.includes("description")) return;

    const datePart = parts.find((p) =>
      /(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}(?:[-/]\d{2,4})?)/.test(p.str)
    );
    const dateMatch = datePart?.str.match(
      /(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}(?:[-/]\d{2,4})?)/
    );

    if (!dateMatch) {
      if (current && /[a-zA-Z]/.test(text)) {
        current.description = `${current.description} ${text}`.trim();
      }
      return;
    }

    const dateStr = normalizeDateWithYear(dateMatch[1], fallbackYear);
    if (!dateStr) return;

    const moneyTokens = parts
      .map((p) => {
        const match = p.str.match(/-?\$?\(?\d{1,3}(?:,\d{3})*(?:\.\d{2})?\)?/);
        if (!match) return null;
        const value = parseMoneyToken(match[0]);
        if (value === null) return null;
        return { value, x: p.x, raw: match[0] };
      })
      .filter(Boolean) as Array<{ value: number; x: number; raw: string }>;

    if (!moneyTokens.length) return;
    moneyTokens.sort((a, b) => a.x - b.x);

    const signed = moneyTokens.filter((t) => /[(-]/.test(t.raw));
    const amountToken = signed.length ? signed[signed.length - 1] : moneyTokens.at(-2) || moneyTokens.at(-1)!;
    const amountX = amountToken.x;

    const dateX = datePart ? datePart.x : 0;
    const desc = parts
      .filter((p) => p.x > dateX + 5 && p.x < amountX - 5)
      .map((p) => p.str)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    const description = desc || "Transaction";
    current = { date: dateStr, description, amount: amountToken.value };
    rows.push(current);
  });

  return rows;
};

const parseCsv = (raw: string): Omit<Transaction, "id" | "category" | "type">[] => {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (!lines.length) return [];

  const hasHeader = /date/i.test(lines[0]) && /amount/i.test(lines[0]);
  const rows = hasHeader ? lines.slice(1) : lines;

  return rows
    .map((line) => line.split(",").map((cell) => cell.trim()))
    .map((cells) => {
      if (cells.length >= 3) {
        const date = cells[0];
        const amount = cells[cells.length - 1];
        const description = cells.slice(1, -1).join(" ").trim() || cells[1] || "Transaction";
        return {
          date: normalizeDate(date) || date,
          description,
          amount: parseFloat(amount || "0"),
        };
      }
      const [date, description, amount] = cells;
      return {
        date: normalizeDate(date || "") || (date || ""),
        description: description || "Transaction",
        amount: parseFloat(amount || "0"),
      };
    })
    .filter((r) => r.date && r.description && !Number.isNaN(r.amount));
};

const sanitizeImportedRows = (
  rows: Omit<Transaction, "id" | "category" | "type">[],
  fallbackYear?: number
) => {
  let skipped = 0;
  let invalidDate = 0;
  let invalidAmount = 0;
  let gibberish = 0;
  const cleaned = rows.flatMap((row) => {
    const date =
      normalizeDate(row.date) || (fallbackYear ? normalizeDateWithYear(row.date, fallbackYear) : null);
    if (!date) {
      skipped++;
      invalidDate++;
      return [];
    }
    const amount = Number(row.amount);
    if (Number.isNaN(amount)) {
      skipped++;
      invalidAmount++;
      return [];
    }
    const description = stripNonPrintable(row.description);
    if (!description || isLikelyGibberish(description)) {
      skipped++;
      gibberish++;
      return [];
    }
    return [{ ...row, date, description, amount }];
  });
  return { rows: cleaned, skipped, invalidDate, invalidAmount, gibberish };
};

const normalizeOfxDate = (raw: string) => {
  const match = raw.match(/(\d{4})(\d{2})(\d{2})/);
  if (!match) return null;
  const normalized = `${match[1]}-${match[2]}-${match[3]}`;
  return isValidIsoDate(normalized) ? normalized : null;
};

const getTagValue = (section: string, tag: string) => {
  const re = new RegExp(`<${tag}>([^<\\r\\n]+)`, "i");
  const match = section.match(re);
  return match ? match[1].trim() : "";
};

const parseOfxQfx = (raw: string): Omit<Transaction, "id" | "category" | "type">[] => {
  const entries = raw.split(/<STMTTRN>/i).slice(1);
  return entries
    .map((entry) => {
      const dateRaw = getTagValue(entry, "DTPOSTED") || getTagValue(entry, "DTUSER");
      const amountRaw = getTagValue(entry, "TRNAMT");
      const memo = getTagValue(entry, "MEMO") || getTagValue(entry, "NAME") || "Transaction";
      const date = normalizeOfxDate(dateRaw) || dateRaw;
      const amount = parseFloat(amountRaw || "0");
      return { date, description: memo, amount };
    })
    .filter((row) => row.date && row.description && !Number.isNaN(row.amount));
};

const parseQif = (raw: string, fallbackYear?: number): Omit<Transaction, "id" | "category" | "type">[] => {
  const entries = raw.split(/\r?\n\^\s*/);
  return entries
    .map((entry) => {
      const lines = entry.split(/\r?\n/);
      const dateLine = lines.find((l) => l.startsWith("D")) || "";
      const amountLine = lines.find((l) => l.startsWith("T")) || "";
      const payeeLine = lines.find((l) => l.startsWith("P")) || "";
      const memoLine = lines.find((l) => l.startsWith("M")) || "";
      const dateRaw = dateLine.slice(1).trim();
      const date = normalizeDate(dateRaw) || (fallbackYear ? normalizeDateWithYear(dateRaw, fallbackYear) : null) || dateRaw;
      const amount = parseFloat(amountLine.slice(1).replace(/,/g, ""));
      const description = (payeeLine.slice(1).trim() || memoLine.slice(1).trim() || "Transaction");
      return { date, description, amount };
    })
    .filter((row) => row.date && row.description && !Number.isNaN(row.amount));
};

const parseIcsDate = (raw: string): string | null => {
  const value = raw.trim();
  const match = value.match(/(\d{4})(\d{2})(\d{2})/);
  if (!match) return null;
  const normalized = `${match[1]}-${match[2]}-${match[3]}`;
  return isValidIsoDate(normalized) ? normalized : null;
};

const parseIcsEvents = (raw: string) => {
  const lines = raw.split(/\r?\n/);
  const unfolded: string[] = [];
  for (const line of lines) {
    if (/^[ \t]/.test(line) && unfolded.length) {
      unfolded[unfolded.length - 1] += line.trimStart();
    } else {
      unfolded.push(line);
    }
  }
  const text = unfolded.join("\n");
  const blocks = text.split("BEGIN:VEVENT").slice(1).map((chunk) => chunk.split("END:VEVENT")[0]);
  return blocks.map((block) => {
    const getValue = (key: string) => {
      const re = new RegExp(`^${key}(?:;[^:]*)?:(.*)$`, "im");
      const match = block.match(re);
      return match ? match[1].trim() : "";
    };
    return {
      summary: getValue("SUMMARY"),
      description: getValue("DESCRIPTION"),
      dtstart: getValue("DTSTART"),
    };
  });
};

const inferAccount = (description: string): "Checking" | "Savings" | "Unassigned" => {
  const normalized = description.toLowerCase();
  if (normalized.includes("checking") || normalized.includes("debit")) return "Checking";
  if (normalized.includes("savings") || normalized.includes("share") || normalized.includes("shares")) return "Savings";
  return "Unassigned";
};

const parseLoanCsv = (
  raw: string,
  fallbackLoanName?: string
): Array<{ date: string; amount: number; loanName?: string }> => {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return [];
  const hasHeader = /date/i.test(lines[0]) && /amount/i.test(lines[0]);
  const rows = hasHeader ? lines.slice(1) : lines;
  return rows
    .map((line) => line.split(",").map((cell) => cell.trim()))
    .map((cells) => {
      if (cells.length >= 3) {
        const date = cells[0];
        const amount = cells[cells.length - 1];
        const loanName = cells.slice(1, -1).join(" ").trim() || fallbackLoanName;
        return { date, amount: parseFloat(amount || "0"), loanName };
      }
      const [date, amount] = cells;
      return { date, amount: parseFloat(amount || "0"), loanName: fallbackLoanName };
    })
    .filter((r) => r.date && !Number.isNaN(r.amount));
};

const categorize = (
  description: string,
  amount: number,
  customRules: Rule[] = []
): { category: string; type: "income" | "expense"; account?: "Checking" | "Savings" | "Unassigned" } => {
  const normalized = description.toLowerCase();
  const has = (keywords: string[]) => keywords.some((k) => normalized.includes(k));

  const matchedRule = customRules.find((r) => r.keyword && normalized.includes(r.keyword.toLowerCase()));
  if (matchedRule) {
    const type =
      matchedRule.type === "auto"
        ? amount >= 0
          ? "income"
          : "expense"
        : matchedRule.type || (amount >= 0 ? "income" : "expense");
    const account = matchedRule.account && matchedRule.account !== "Unassigned" ? matchedRule.account : undefined;
    return { category: matchedRule.category, type, account };
  }

  if (has(CATEGORY_KEYWORDS.Fees)) return { category: "Fees", type: "expense" };
  if (has(CATEGORY_KEYWORDS.Taxes)) return { category: "Taxes", type: amount >= 0 ? "income" : "expense" };
  if (has(CATEGORY_KEYWORDS.Refunds)) return { category: "Refunds", type: amount >= 0 ? "income" : "expense" };
  if (has(CATEGORY_KEYWORDS.Transfers)) return { category: "Transfers", type: amount >= 0 ? "income" : "expense" };
  if (has(CATEGORY_KEYWORDS.Subscriptions)) return { category: "Subscriptions", type: "expense" };
  if (has(CATEGORY_KEYWORDS.Apple)) return { category: "Apple", type: "expense" };

  const matchedCategory =
    Object.entries(CATEGORY_KEYWORDS).find(([, keywords]) => keywords.some((k) => normalized.includes(k)))?.[0] ||
    (amount >= 0 ? "Income" : "Other");

  return { category: matchedCategory, type: amount >= 0 ? "income" : "expense" };
};

const getWeekStart = (anchor = new Date()) => {
  const date = new Date(anchor);
  const day = date.getDay(); // Sunday=0, Monday=1
  const diff = day === 0 ? -6 : 1 - day; // shift to Monday
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
};

const parseYmdLocal = (value: string) => {
  const normalized = normalizeDate(value);
  if (!normalized) return null;
  const [y, m, d] = normalized.split("-").map((v) => Number(v));
  const date = new Date(y, m - 1, d);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatYmd = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const addDays = (date: Date, days: number) => {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
};

const addMonthsSafe = (date: Date, months: number) => {
  const day = date.getDate();
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, maxDay));
  return target;
};

const formatMonthKey = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
};

const getMonthRange = (date: Date) => {
  const start = new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
  return { start, end };
};

const computeNextDueDate = (frequency: Bill["frequency"], anchorDate: string) => {
  if (!frequency || frequency === "manual") return anchorDate;
  const anchor = parseYmdLocal(anchorDate);
  if (!anchor) return anchorDate;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let next = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  const advance = () => {
    if (frequency === "weekly") next = addDays(next, 7);
    if (frequency === "biweekly") next = addDays(next, 14);
    if (frequency === "monthly") next = addMonthsSafe(next, 1);
  };
  while (next < today) advance();
  return formatYmd(next);
};

const advanceRecurringDate = (frequency: Bill["frequency"], dueDate: string) => {
  if (!frequency || frequency === "manual") return dueDate;
  const anchor = parseYmdLocal(dueDate);
  if (!anchor) return dueDate;
  if (frequency === "weekly") return formatYmd(addDays(anchor, 7));
  if (frequency === "biweekly") return formatYmd(addDays(anchor, 14));
  if (frequency === "monthly") return formatYmd(addMonthsSafe(anchor, 1));
  return dueDate;
};

const escapeCsvValue = (value: string | number | boolean | null | undefined) => {
  if (value === null || value === undefined) return "";
  const raw = String(value);
  if (/[",\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
};

const downloadCsv = (fileName: string, header: string[], rows: Array<Array<string | number | boolean>>) => {
  const lines = [header.map(escapeCsvValue).join(",")];
  rows.forEach((row) => {
    lines.push(row.map(escapeCsvValue).join(","));
  });
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
};

const downloadJson = (fileName: string, data: unknown) => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
};

const parseMonthKey = (value: string) => {
  const match = value.match(/^(\d{4})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  if (Number.isNaN(year) || Number.isNaN(month)) return null;
  return { year, month };
};

const getMonthCalendar = (year: number, month: number) => {
  const first = new Date(year, month, 1);
  const startDay = first.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<number | null> = [];
  for (let i = 0; i < startDay; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  return { cells, daysInMonth, startDay };
};

const nextDatesFromSchedule = (
  mode: "weekly" | "biweekly" | "specific-day" | "months-interval",
  startDate: string,
  count: number,
  dayOfMonth: number,
  monthsInterval: number
) => {
  const start = parseYmdLocal(startDate);
  if (!start) return [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dates: string[] = [];
  if (mode === "weekly") {
    let next = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    while (next < today) next = addDays(next, 7);
    while (dates.length < count) {
      dates.push(formatYmd(next));
      next = addDays(next, 7);
    }
  }
  if (mode === "biweekly") {
    let next = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    while (next < today) next = addDays(next, 14);
    while (dates.length < count) {
      dates.push(formatYmd(next));
      next = addDays(next, 14);
    }
  }
  if (mode === "specific-day") {
    const day = Math.min(Math.max(dayOfMonth, 1), 31);
    let cursor = new Date(start.getFullYear(), start.getMonth(), 1);
    while (true) {
      const maxDay = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
      const d = new Date(cursor.getFullYear(), cursor.getMonth(), Math.min(day, maxDay));
      if (d >= today) {
        let next = d;
        while (dates.length < count) {
          dates.push(formatYmd(next));
          next = addMonthsSafe(next, 1);
        }
        break;
      }
      cursor = addMonthsSafe(cursor, 1);
    }
  }
  if (mode === "months-interval") {
    const interval = Math.max(monthsInterval, 1);
    let next = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    while (next < today) next = addMonthsSafe(next, interval);
    while (dates.length < count) {
      dates.push(formatYmd(next));
      next = addMonthsSafe(next, interval);
    }
  }
  return dates;
};

export default function Home({
  searchParams,
  initialSection,
  visibleSections = "all",
}: {
  searchParams?: Record<string, string>;
  initialSection?: SectionKey;
  visibleSections?: "all" | SectionKey[];
} = {}) {
  const [transactions, setTransactions] = useState<Transaction[]>(STARTER_TRANSACTIONS);
  const [budgets, setBudgets] = useState<Budget[]>(DEFAULT_BUDGETS);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [weeklyBudget, setWeeklyBudget] = useState<number>(DEFAULT_WEEKLY_BUDGET);
  const [bills, setBills] = useState<Bill[]>(DEFAULT_BILLS);
  const [weeklyPay, setWeeklyPay] = useState<number>(DEFAULT_WEEKLY_PAY);
  const [currentBalance, setCurrentBalance] = useState<number>(DEFAULT_CURRENT_BALANCE);
  const [newBillName, setNewBillName] = useState("");
  const [newBillAmount, setNewBillAmount] = useState("");
  const [newBillDate, setNewBillDate] = useState("");
  const [newBillFrequency, setNewBillFrequency] = useState<Bill["frequency"]>("manual");
  const [newBillAnchorDate, setNewBillAnchorDate] = useState("");
  const [newBillCategory, setNewBillCategory] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [filterSource, setFilterSource] = useState<string>("all");
  const [filterAccount, setFilterAccount] = useState<string>("all");
  const [filterQuery, setFilterQuery] = useState<string>("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [statementYear, setStatementYear] = useState<number>(new Date().getFullYear());
  const [profileLocked, setProfileLocked] = useState<boolean>(false);
  const [incomeAdjustment, setIncomeAdjustment] = useState<number>(0);
  const [expenseAdjustment, setExpenseAdjustment] = useState<number>(0);
  const [recentExpanded, setRecentExpanded] = useState<boolean>(false);
  const [alertsExpanded, setAlertsExpanded] = useState<boolean>(false);
  const [importAccount, setImportAccount] = useState<typeof DEFAULT_IMPORT_ACCOUNT>(DEFAULT_IMPORT_ACCOUNT);
  const [showAllBills, setShowAllBills] = useState<boolean>(false);
  const [includeTransactionIncome, setIncludeTransactionIncome] = useState<boolean>(false);
  const [billCalendarMonth, setBillCalendarMonth] = useState<string>(formatMonthKey(new Date()));
  const [profiles, setProfiles] = useState<BudgetProfile[]>([]);
  const [activeProfileName, setActiveProfileName] = useState<string>("");
  const [profileNameInput, setProfileNameInput] = useState<string>("");
  const [autoSaveProfiles, setAutoSaveProfiles] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const sectionRefs: Record<SectionKey, React.RefObject<HTMLElement>> = {
    profile: useRef<HTMLElement>(null),
    dashboard: useRef<HTMLElement>(null),
    bills: useRef<HTMLElement>(null),
    transactions: useRef<HTMLElement>(null),
    loans: useRef<HTMLElement>(null),
    import: useRef<HTMLElement>(null),
  };
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loanPayments, setLoanPayments] = useState<LoanPayment[]>([]);
  const [loanCharges, setLoanCharges] = useState<LoanCharge[]>([]);
  const [newLoanType, setNewLoanType] = useState<string>("");
  const [newLoanName, setNewLoanName] = useState<string>("");
  const [newLoanAmount, setNewLoanAmount] = useState<string>("");
  const [paymentLoanId, setPaymentLoanId] = useState<string>("");
  const [paymentDate, setPaymentDate] = useState<string>("");
  const [paymentAmount, setPaymentAmount] = useState<string>("");
  const [loanCsvLoanId, setLoanCsvLoanId] = useState<string>("");
  const [scheduleLoanId, setScheduleLoanId] = useState<string>("");
  const [scheduleAmount, setScheduleAmount] = useState<string>("");
  const [scheduleStartDate, setScheduleStartDate] = useState<string>("");
  const [scheduleMode, setScheduleMode] = useState<"weekly" | "specific-day" | "months-interval">("weekly");
  const [scheduleDayOfMonth, setScheduleDayOfMonth] = useState<string>("1");
  const [scheduleEveryMonths, setScheduleEveryMonths] = useState<string>("2");
  const [scheduleCount, setScheduleCount] = useState<string>("1");
  const [chargeLoanId, setChargeLoanId] = useState<string>("");
  const [chargeDate, setChargeDate] = useState<string>("");
  const [chargeAmount, setChargeAmount] = useState<string>("");
  const [scheduleChargeLoanId, setScheduleChargeLoanId] = useState<string>("");
  const [scheduleChargeAmount, setScheduleChargeAmount] = useState<string>("");
  const [scheduleChargeStartDate, setScheduleChargeStartDate] = useState<string>("");
  const [scheduleChargeMode, setScheduleChargeMode] = useState<"weekly" | "biweekly" | "months-interval">("weekly");
  const [scheduleChargeEveryMonths, setScheduleChargeEveryMonths] = useState<string>("2");
  const [scheduleChargeCount, setScheduleChargeCount] = useState<string>("1");
  const [rules, setRules] = useState<Rule[]>([]);
  const [newRuleKeyword, setNewRuleKeyword] = useState<string>("");
  const [newRuleCategory, setNewRuleCategory] = useState<string>("");
  const [newRuleType, setNewRuleType] = useState<"auto" | "income" | "expense">("auto");
  const [newRuleAccount, setNewRuleAccount] = useState<"Unassigned" | "Checking" | "Savings">("Unassigned");
  const [rulesImportStatus, setRulesImportStatus] = useState<string>("");
  const [importLogs, setImportLogs] = useState<ImportLog[]>([]);
  const [rolloverByCategory, setRolloverByCategory] = useState<Record<string, number>>({});
  const [rolloverMonth, setRolloverMonth] = useState<string>("");
  const [rolloverEnabledByCategory, setRolloverEnabledByCategory] = useState<Record<string, boolean>>({});
  const [ocrEnabled, setOcrEnabled] = useState<boolean>(false);
  const [ocrStatus, setOcrStatus] = useState<string>("");
  const [billImportReport, setBillImportReport] = useState<{
    fileName: string;
    imported: number;
    skipped: number;
  } | null>(null);
  const [billFilterQuery, setBillFilterQuery] = useState<string>("");
  const [billFilterCategory, setBillFilterCategory] = useState<string>("all");
  const [billFilterStatus, setBillFilterStatus] = useState<string>("all");
  const [billFilterMin, setBillFilterMin] = useState<string>("");
  const [billFilterMax, setBillFilterMax] = useState<string>("");
  const [billSort, setBillSort] = useState<string>("category-az");
  const [editingBillId, setEditingBillId] = useState<string | null>(null);
  const [editBillName, setEditBillName] = useState<string>("");
  const [editBillAmount, setEditBillAmount] = useState<string>("");
  const [editBillDate, setEditBillDate] = useState<string>("");
  const [editBillFrequency, setEditBillFrequency] = useState<Bill["frequency"]>("manual");
  const [editBillAnchorDate, setEditBillAnchorDate] = useState<string>("");
  const [editBillCategory, setEditBillCategory] = useState<string>("");
  const [importReport, setImportReport] = useState<{
    fileName: string;
    fileType: string;
    parsed: number;
    skipped: number;
    invalidDate: number;
    invalidAmount: number;
    gibberish: number;
  } | null>(null);
  const [bootstrapped, setBootstrapped] = useState<boolean>(false);
  const [backupStatus, setBackupStatus] = useState<string>("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    setHydrated(true);

    const savedTx = window.localStorage.getItem(STORAGE_KEYS.transactions);
    const savedBudgets = window.localStorage.getItem(STORAGE_KEYS.budgets);
    const savedSync = window.localStorage.getItem(STORAGE_KEYS.lastSync);
    const savedWeekly = window.localStorage.getItem(STORAGE_KEYS.weeklyBudget);
    const savedBills = window.localStorage.getItem(STORAGE_KEYS.bills);
    const savedPay = window.localStorage.getItem(STORAGE_KEYS.weeklyPay);
    const savedBalance = window.localStorage.getItem(STORAGE_KEYS.currentBalance);
    const savedStatementYear = window.localStorage.getItem(STORAGE_KEYS.statementYear);
    const savedProfileLocked = window.localStorage.getItem(STORAGE_KEYS.profileLocked);
    const savedIncomeAdjustment = window.localStorage.getItem(STORAGE_KEYS.incomeAdjustment);
    const savedExpenseAdjustment = window.localStorage.getItem(STORAGE_KEYS.expenseAdjustment);
    const savedImportAccount = window.localStorage.getItem(STORAGE_KEYS.importAccount);
    const savedProfiles = window.localStorage.getItem(STORAGE_KEYS.profiles);
    const savedActiveProfile = window.localStorage.getItem(STORAGE_KEYS.activeProfile);
    const savedIncludeTxIncome = window.localStorage.getItem(STORAGE_KEYS.includeTxIncome);
    const savedLoans = window.localStorage.getItem(STORAGE_KEYS.loans);
    const savedLoanPayments = window.localStorage.getItem(STORAGE_KEYS.loanPayments);
    const savedLoanCharges = window.localStorage.getItem(STORAGE_KEYS.loanCharges);
    const savedRules = window.localStorage.getItem(STORAGE_KEYS.rules);
    const savedImportLogs = window.localStorage.getItem(STORAGE_KEYS.importLogs);
    const savedRolloverByCategory = window.localStorage.getItem(STORAGE_KEYS.rolloverByCategory);
    const savedRolloverMonth = window.localStorage.getItem(STORAGE_KEYS.rolloverMonth);
    const savedRolloverEnabled = window.localStorage.getItem(STORAGE_KEYS.rolloverEnabledByCategory);
    const savedOcrEnabled = window.localStorage.getItem(STORAGE_KEYS.ocrEnabled);
    const savedAutosave = window.localStorage.getItem(STORAGE_KEYS.autosaveProfiles);

    if (savedTx) {
      const parsed = JSON.parse(savedTx) as Transaction[];
      const filtered = parsed.filter((t) => !SAMPLE_TRANSACTION_IDS.has(t.id));
      const recat = filtered.map((t) => {
        const { category, type, account } = categorize(t.description, t.amount, rules);
        const nextAccount = account || t.account || inferAccount(t.description);
        return { ...t, category, type, account: nextAccount };
      });
      setTransactions(recat);
    }
    if (savedBudgets) setBudgets(JSON.parse(savedBudgets));
    if (savedSync) setLastSync(savedSync);
    if (savedWeekly) setWeeklyBudget(Number(savedWeekly) || DEFAULT_WEEKLY_BUDGET);
    if (savedBills) setBills(JSON.parse(savedBills));
    const locked = savedProfileLocked === "true";
    if (savedProfileLocked) setProfileLocked(locked);
    if (savedStatementYear) setStatementYear(Number(savedStatementYear) || new Date().getFullYear());
    if (savedImportAccount === "Checking" || savedImportAccount === "Savings" || savedImportAccount === "Auto") {
      setImportAccount(savedImportAccount);
    }
    if (savedProfiles) {
      try {
        setProfiles(JSON.parse(savedProfiles));
      } catch {
        setProfiles([]);
      }
    }
    if (savedActiveProfile) setActiveProfileName(savedActiveProfile);
    if (savedAutosave) setAutoSaveProfiles(savedAutosave === "true");
    if (savedIncludeTxIncome) setIncludeTransactionIncome(savedIncludeTxIncome === "true");
    if (savedLoans) {
      try {
        setLoans(JSON.parse(savedLoans));
      } catch {
        setLoans([]);
      }
    }
    if (savedLoanPayments) {
      try {
        setLoanPayments(JSON.parse(savedLoanPayments));
      } catch {
        setLoanPayments([]);
      }
    }
    if (savedLoanCharges) {
      try {
        setLoanCharges(JSON.parse(savedLoanCharges));
      } catch {
        setLoanCharges([]);
      }
    }
    if (savedRules) {
      try {
        setRules(JSON.parse(savedRules));
      } catch {
        setRules([]);
      }
    }
    if (savedImportLogs) {
      try {
        setImportLogs(JSON.parse(savedImportLogs));
      } catch {
        setImportLogs([]);
      }
    }
    if (savedRolloverByCategory) {
      try {
        setRolloverByCategory(JSON.parse(savedRolloverByCategory));
      } catch {
        setRolloverByCategory({});
      }
    }
    if (savedRolloverMonth) setRolloverMonth(savedRolloverMonth);
    if (savedRolloverEnabled) {
      try {
        setRolloverEnabledByCategory(JSON.parse(savedRolloverEnabled));
      } catch {
        setRolloverEnabledByCategory({});
      }
    }
    if (savedOcrEnabled) setOcrEnabled(savedOcrEnabled === "true");
    if (savedAutosave) setAutoSaveProfiles(savedAutosave === "true");
    if (locked) {
      if (savedPay) setWeeklyPay(Number(savedPay) || DEFAULT_WEEKLY_PAY);
      if (savedBalance) setCurrentBalance(Number(savedBalance) || DEFAULT_CURRENT_BALANCE);
      if (savedIncomeAdjustment) setIncomeAdjustment(Number(savedIncomeAdjustment) || 0);
      if (savedExpenseAdjustment) setExpenseAdjustment(Number(savedExpenseAdjustment) || 0);
    } else {
      setWeeklyPay(0);
      setCurrentBalance(0);
      setIncomeAdjustment(0);
      setExpenseAdjustment(0);
    }
    setBootstrapped(true);
  }, []);

  useEffect(() => {
    const target =
      (searchParams && (searchParams["section"] as SectionKey | undefined)) || initialSection;
    if (!target) return;
    const ref = sectionRefs[target];
    if (ref?.current) {
      ref.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [initialSection, searchParams]);

  const isVisible = (key: SectionKey) =>
    visibleSections === "all" || visibleSections.includes(key);

  const showSidebar = isVisible("dashboard") || isVisible("profile");

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.budgets, JSON.stringify(budgets));
  }, [budgets]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.weeklyBudget, String(weeklyBudget));
  }, [weeklyBudget]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.bills, JSON.stringify(bills));
  }, [bills]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.weeklyPay, String(weeklyPay));
  }, [weeklyPay]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.currentBalance, String(currentBalance));
  }, [currentBalance]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.statementYear, String(statementYear));
  }, [statementYear]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.profileLocked, String(profileLocked));
  }, [profileLocked]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.incomeAdjustment, String(incomeAdjustment));
  }, [incomeAdjustment]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.expenseAdjustment, String(expenseAdjustment));
  }, [expenseAdjustment]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.importAccount, importAccount);
  }, [importAccount]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.profiles, JSON.stringify(profiles));
  }, [profiles]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (activeProfileName) {
      window.localStorage.setItem(STORAGE_KEYS.activeProfile, activeProfileName);
    } else {
      window.localStorage.removeItem(STORAGE_KEYS.activeProfile);
    }
  }, [activeProfileName]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.includeTxIncome, String(includeTransactionIncome));
  }, [includeTransactionIncome]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.loans, JSON.stringify(loans));
  }, [loans]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.loanPayments, JSON.stringify(loanPayments));
  }, [loanPayments]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.loanCharges, JSON.stringify(loanCharges));
  }, [loanCharges]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.rules, JSON.stringify(rules));
  }, [rules]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.importLogs, JSON.stringify(importLogs));
  }, [importLogs]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.rolloverByCategory, JSON.stringify(rolloverByCategory));
  }, [rolloverByCategory]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.rolloverMonth, rolloverMonth);
  }, [rolloverMonth]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      STORAGE_KEYS.rolloverEnabledByCategory,
      JSON.stringify(rolloverEnabledByCategory)
    );
  }, [rolloverEnabledByCategory]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.ocrEnabled, String(ocrEnabled));
  }, [ocrEnabled]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.autosaveProfiles, String(autoSaveProfiles));
  }, [autoSaveProfiles]);

  const monthWindow = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    return { start, end };
  }, []);

  const getTxDate = (value: string) => {
    const normalized = normalizeDate(value) || normalizeDateWithYear(value, statementYear);
    if (!normalized) return null;
    const date = new Date(normalized);
    return Number.isNaN(date.getTime()) ? null : date;
  };

  useEffect(() => {
    if (!bootstrapped) return;
    const now = new Date();
    const currentKey = formatMonthKey(now);
    if (!rolloverMonth) {
      setRolloverMonth(currentKey);
      return;
    }
    if (rolloverMonth === currentKey) return;

    const prevRange = getMonthRange(addMonthsSafe(now, -1));
    const spentPrev = transactions.reduce<Record<string, number>>((acc, t) => {
      const d = getTxDate(t.date);
      if (!d || d < prevRange.start || d > prevRange.end) return acc;
      if (t.type !== "expense") return acc;
      const key = t.category;
      acc[key] = (acc[key] || 0) + Math.abs(t.amount);
      return acc;
    }, {});

    setRolloverByCategory((prev) => {
      const next = { ...prev };
      budgets.forEach((b) => {
        if (rolloverEnabledByCategory[b.category]) {
          const carry = Math.max(0, b.limit - (spentPrev[b.category] || 0));
          next[b.category] = (next[b.category] || 0) + carry;
        } else {
          next[b.category] = 0;
        }
      });
      return next;
    });
    setRolloverMonth(currentKey);
  }, [bootstrapped, rolloverMonth, transactions, budgets, rolloverEnabledByCategory]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .catch((err) => console.error("SW registration failed", err));
  }, []);

  const totals = useMemo(() => {
    const inMonth = transactions.filter((t) => {
      const d = getTxDate(t.date);
      return !!d && d >= monthWindow.start && d <= monthWindow.end;
    });
    const incomeBase = includeTransactionIncome
      ? inMonth.filter((t) => t.type === "income").reduce((sum, t) => sum + t.amount, 0)
      : 0;
    const expensesBase = inMonth.filter((t) => t.type === "expense").reduce((sum, t) => sum + Math.abs(t.amount), 0);
    const projectedIncome = weeklyPay * 4;
    const income = incomeBase + incomeAdjustment + projectedIncome;
    const expenses = expensesBase + expenseAdjustment;
    return { income, expenses, net: income - expenses, projectedIncome };
  }, [transactions, monthWindow, statementYear, incomeAdjustment, expenseAdjustment, weeklyPay, includeTransactionIncome]);

  const spendByCategory = useMemo(() => {
    return transactions.reduce<Record<string, number>>((acc, t) => {
      const d = getTxDate(t.date);
      if (!d || d < monthWindow.start || d > monthWindow.end) return acc;
      const key = t.category;
      const amount = t.type === "expense" ? Math.abs(t.amount) : 0;
      acc[key] = (acc[key] || 0) + amount;
      return acc;
    }, {});
  }, [transactions, monthWindow, statementYear]);

  const availableByCategory = useMemo(() => {
    return budgets.reduce<Record<string, number>>((acc, b) => {
      const rollover = rolloverEnabledByCategory[b.category] ? rolloverByCategory[b.category] || 0 : 0;
      acc[b.category] = b.limit + rollover;
      return acc;
    }, {});
  }, [budgets, rolloverByCategory, rolloverEnabledByCategory]);

  const categoryOptions = useMemo(
    () => Array.from(new Set(transactions.map((t) => t.category))).sort(),
    [transactions]
  );

  const accountOptions = useMemo(
    () =>
      Array.from(
        new Set(transactions.map((t) => t.account || inferAccount(t.description) || "Unassigned"))
      ).sort(),
    [transactions]
  );

  const filteredTransactions = useMemo(() => {
    return [...transactions]
      .filter((t) => (filterCategory === "all" ? true : t.category === filterCategory))
      .filter((t) => (filterSource === "all" ? true : (t.source || "manual") === filterSource))
      .filter((t) => (filterAccount === "all" ? true : (t.account || "Unassigned") === filterAccount))
      .filter((t) => {
        if (!filterQuery.trim()) return true;
        const q = filterQuery.toLowerCase();
        return (
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.source?.toLowerCase().includes(q) ||
          (t.account || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        sortDir === "desc" ? (a.date < b.date ? 1 : -1) : a.date > b.date ? 1 : -1
      );
  }, [transactions, filterCategory, filterSource, filterAccount, filterQuery, sortDir]);

  const recentActivity = useMemo(() => {
    const sorted = [...filteredTransactions]
      .map((t) => ({ tx: t, date: getTxDate(t.date) }))
      .filter((t) => t.date)
      .sort((a, b) => (a.date!.getTime() < b.date!.getTime() ? 1 : -1))
      .map((t) => t.tx);
    return recentExpanded ? sorted : sorted.slice(0, 5);
  }, [filteredTransactions, recentExpanded, statementYear]);

  const formatDate = (value: string) => {
    const normalized = normalizeDate(value) || normalizeDateWithYear(value, statementYear);
    if (!normalized) return value;
    return new Date(normalized).toLocaleDateString();
  };

  const weeklySpend = useMemo(() => {
    const startDate = getWeekStart();
    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + 6);
    endDate.setHours(23, 59, 59, 999);
    const start = startDate.getTime();
    const end = endDate.getTime();
    return transactions
      .filter((t) => {
        const ts = new Date(t.date).getTime();
        return ts >= start && ts <= end && t.type === "expense";
      })
      .reduce((sum, t) => sum + Math.abs(t.amount), 0);
  }, [transactions]);

  const weeklyRangeLabel = useMemo(() => {
    const start = getWeekStart();
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return `${start.toLocaleDateString()} - ${end.toLocaleDateString()}`;
  }, []);

  const weeklyPct = Math.min(100, weeklyBudget ? Math.round((weeklySpend / weeklyBudget) * 100) : 0);

  const fourWeekWindow = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 27);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }, []);

  const minBillDate = useMemo(() => parseYmdLocal(MIN_BILL_DATE) || new Date(`${MIN_BILL_DATE}T00:00:00`), []);

  const billsInWindow = useMemo(() => {
    const { start, end } = fourWeekWindow;
    const startMs = start.getTime();
    const endMs = end.getTime();
    return bills
      .filter((b) => {
        const due = parseYmdLocal(b.dueDate);
        if (!due) return false;
        const ts = due.getTime();
        return ts >= startMs && ts <= endMs && ts >= minBillDate.getTime();
      })
      .sort((a, b) => (a.dueDate > b.dueDate ? 1 : -1));
  }, [bills, fourWeekWindow, minBillDate]);

  const billsAfterMinDate = useMemo(() => {
    return bills.filter((b) => {
      const due = parseYmdLocal(b.dueDate);
      return !!due && due.getTime() >= minBillDate.getTime();
    });
  }, [bills, minBillDate]);

  const visibleBills = useMemo(() => {
    if (showAllBills) {
      return [...bills]
        .filter((b) => {
          const due = parseYmdLocal(b.dueDate);
          return !!due && due.getTime() >= minBillDate.getTime();
        })
        .sort((a, b) => (a.dueDate > b.dueDate ? 1 : -1));
    }
    return billsInWindow;
  }, [bills, billsInWindow, showAllBills, minBillDate]);

  const billCategoryOptions = useMemo(
    () =>
      Array.from(
        new Set(visibleBills.map((b) => (b.category || "Uncategorized").trim() || "Uncategorized"))
      ).sort(),
    [visibleBills]
  );

  const filteredBills = useMemo(() => {
    const min = billFilterMin ? Number(billFilterMin) : null;
    const max = billFilterMax ? Number(billFilterMax) : null;
    const result = visibleBills.filter((b) => {
      if (billFilterQuery.trim()) {
        const q = billFilterQuery.toLowerCase();
        const hit =
          b.name.toLowerCase().includes(q) ||
          (b.category || "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (billFilterCategory !== "all") {
        const cat = (b.category || "Uncategorized").trim() || "Uncategorized";
        if (cat !== billFilterCategory) return false;
      }
      if (billFilterStatus === "paid" && !b.paid) return false;
      if (billFilterStatus === "unpaid" && b.paid) return false;
      if (min !== null && b.amount < min) return false;
      if (max !== null && b.amount > max) return false;
      return true;
    });

    const byName = (a: Bill, b: Bill) => a.name.localeCompare(b.name);
    const byCategory = (a: Bill, b: Bill) =>
      (a.category || "Uncategorized").localeCompare(b.category || "Uncategorized");
    const byDue = (a: Bill, b: Bill) => a.dueDate.localeCompare(b.dueDate);
    const byAmount = (a: Bill, b: Bill) => a.amount - b.amount;

    const sorted = [...result].sort((a, b) => {
      if (billSort === "name-az") return byName(a, b);
      if (billSort === "name-za") return byName(b, a);
      if (billSort === "category-az") {
        const c = byCategory(a, b);
        return c !== 0 ? c : byName(a, b);
      }
      if (billSort === "category-za") {
        const c = byCategory(b, a);
        return c !== 0 ? c : byName(a, b);
      }
      if (billSort === "due-asc") return byDue(a, b);
      if (billSort === "due-desc") return byDue(b, a);
      if (billSort === "amount-asc") return byAmount(a, b);
      if (billSort === "amount-desc") return byAmount(b, a);
      return 0;
    });
    return sorted;
  }, [
    visibleBills,
    billFilterQuery,
    billFilterCategory,
    billFilterStatus,
    billFilterMin,
    billFilterMax,
    billSort,
  ]);

  const billTotals = useMemo(() => {
    const due = billsInWindow.reduce((sum, b) => sum + b.amount, 0);
    const paid = billsInWindow.filter((b) => b.paid).reduce((sum, b) => sum + b.amount, 0);
    return { due, paid, remaining: due - paid };
  }, [billsInWindow]);

  const weekIndex = (dateStr: string) => {
    const base = new Date(fourWeekWindow.start);
    const target = new Date(dateStr);
    const diffDays = Math.floor((target.getTime() - base.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0 || diffDays > 27) return null;
    return Math.floor(diffDays / 7);
  };

  const weeklyProjection = useMemo(() => {
    let balance = currentBalance;
    const weeks = Array.from({ length: 4 }).map((_, i) => {
      const weekStart = new Date(fourWeekWindow.start);
      weekStart.setDate(weekStart.getDate() + i * 7);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      const weekBills = billsInWindow.filter((b) => weekIndex(b.dueDate) === i);
      balance += weeklyPay;
      const billSum = weekBills.reduce((sum, b) => sum + b.amount, 0);
      balance -= billSum;
      return {
        label: `${weekStart.toLocaleDateString()} - ${weekEnd.toLocaleDateString()}`,
        income: weeklyPay,
        bills: billSum,
        endBalance: balance,
      };
    });
    return weeks;
  }, [billsInWindow, currentBalance, fourWeekWindow.start, weeklyPay]);

  const projectedAfterBills = useMemo(() => currentBalance + weeklyPay * 4 - billTotals.due, [
    billTotals.due,
    currentBalance,
    weeklyPay,
  ]);

  const paymentsByLoan = useMemo(() => {
    return loanPayments.reduce<Record<string, number>>((acc, p) => {
      acc[p.loanId] = (acc[p.loanId] || 0) + p.amount;
      return acc;
    }, {});
  }, [loanPayments]);

  const loanNameById = useMemo(() => {
    return loans.reduce<Record<string, string>>((acc, loan) => {
      acc[loan.id] = loan.name;
      return acc;
    }, {});
  }, [loans]);

  const chargesByLoan = useMemo(() => {
    return loanCharges.reduce<Record<string, number>>((acc, c) => {
      acc[c.loanId] = (acc[c.loanId] || 0) + c.amount;
      return acc;
    }, {});
  }, [loanCharges]);

  const remainingByLoan = useMemo(() => {
    return loans.reduce<Record<string, number>>((acc, loan) => {
      const paid = paymentsByLoan[loan.id] || 0;
      const charged = chargesByLoan[loan.id] || 0;
      acc[loan.id] = Math.max(loan.amount + charged - paid, 0);
      return acc;
    }, {});
  }, [loans, paymentsByLoan, chargesByLoan]);

  const billMatches = useMemo(() => {
    const matches = new Map<string, Transaction>();
    const candidates = transactions
      .map((t) => ({ tx: t, date: getTxDate(t.date) }))
      .filter((t) => t.date && t.tx.type === "expense");
    bills.forEach((b) => {
      if (!b.amount || !b.dueDate) return;
      const due = parseYmdLocal(b.dueDate) || getTxDate(b.dueDate);
      if (!due) return;
      const name = b.name.toLowerCase();
      const cat = (b.category || "").toLowerCase();
      let best: { tx: Transaction; score: number } | null = null;
      candidates.forEach(({ tx, date }) => {
        if (!date) return;
        const diffDays = Math.abs(date.getTime() - due.getTime()) / (1000 * 60 * 60 * 24);
        if (diffDays > 7) return;
        const amountDiff = Math.abs(Math.abs(tx.amount) - b.amount);
        const tolerance = Math.max(1, b.amount * 0.02);
        if (amountDiff > tolerance) return;
        const desc = tx.description.toLowerCase();
        if (name && !desc.includes(name) && cat && !tx.category.toLowerCase().includes(cat)) return;
        const score = diffDays + amountDiff / 10;
        if (!best || score < best.score) best = { tx, score };
      });
      if (best) matches.set(b.id, best.tx);
    });
    return matches;
  }, [bills, transactions, statementYear]);

  const loanPaymentMatches = useMemo(() => {
    const matches = new Map<string, Transaction>();
    const candidates = transactions
      .map((t) => ({ tx: t, date: getTxDate(t.date) }))
      .filter((t) => t.date && t.tx.type === "expense");
    loanPayments.forEach((p) => {
      const loanName = (loanNameById[p.loanId] || "").toLowerCase();
      const paymentDate = getTxDate(p.date);
      if (!paymentDate) return;
      let best: { tx: Transaction; score: number } | null = null;
      candidates.forEach(({ tx, date }) => {
        if (!date) return;
        const diffDays = Math.abs(date.getTime() - paymentDate.getTime()) / (1000 * 60 * 60 * 24);
        if (diffDays > 7) return;
        const amountDiff = Math.abs(Math.abs(tx.amount) - p.amount);
        const tolerance = Math.max(1, p.amount * 0.02);
        if (amountDiff > tolerance) return;
        const desc = tx.description.toLowerCase();
        if (loanName && !desc.includes(loanName) && !desc.includes("loan") && !desc.includes("payment")) return;
        const score = diffDays + amountDiff / 10;
        if (!best || score < best.score) best = { tx, score };
      });
      if (best) matches.set(p.id, best.tx);
    });
    return matches;
  }, [loanPayments, transactions, loanNameById, statementYear]);

  const billsByDate = useMemo(() => {
    const map = new Map<string, Bill[]>();
    bills.forEach((b) => {
      const normalized = normalizeDate(b.dueDate) || normalizeDateWithYear(b.dueDate, statementYear);
      if (!normalized) return;
      if (!map.has(normalized)) map.set(normalized, []);
      map.get(normalized)!.push(b);
    });
    return map;
  }, [bills, statementYear]);

  const calendarMeta = useMemo(() => {
    const fallback = formatMonthKey(new Date());
    const parsed = parseMonthKey(billCalendarMonth) || parseMonthKey(fallback);
    if (!parsed) {
      return { year: new Date().getFullYear(), month: new Date().getMonth(), cells: [], label: "" };
    }
    const { year, month } = parsed;
    const { cells } = getMonthCalendar(year, month);
    const label = new Date(year, month, 1).toLocaleString("en-US", { month: "long", year: "numeric" });
    return { year, month, cells, label };
  }, [billCalendarMonth]);

  const sortedBills = useMemo(() => {
    return [...bills].sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1));
  }, [bills]);

  const sortedLoanPayments = useMemo(() => {
    return [...loanPayments].sort((a, b) => (a.date < b.date ? -1 : 1));
  }, [loanPayments]);

  const alertItems = useMemo(() => {
    const items: Array<{ id: string; title: string; detail: string; tone: "positive" | "warn" | "negative" }> = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const overdue = bills.filter((b) => {
      if (b.paid) return false;
      const due = parseYmdLocal(b.dueDate);
      return !!due && due < today;
    });
    if (overdue.length) {
      items.push({
        id: "overdue",
        title: `${overdue.length} overdue bill${overdue.length === 1 ? "" : "s"}`,
        detail: overdue.slice(0, 3).map((b) => b.name).join(", "),
        tone: "negative",
      });
    }

    const soon = bills.filter((b) => {
      if (b.paid) return false;
      const due = parseYmdLocal(b.dueDate);
      if (!due) return false;
      const diff = (due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24);
      return diff >= 0 && diff <= 7;
    });
    if (soon.length) {
      items.push({
        id: "soon",
        title: `${soon.length} bill${soon.length === 1 ? "" : "s"} due in 7 days`,
        detail: soon.slice(0, 3).map((b) => b.name).join(", "),
        tone: "warn",
      });
    }

    const overBudget = budgets.filter((b) => (spendByCategory[b.category] || 0) > (availableByCategory[b.category] || b.limit));
    if (overBudget.length) {
      items.push({
        id: "overbudget",
        title: `${overBudget.length} category${overBudget.length === 1 ? "" : "ies"} over budget`,
        detail: overBudget.slice(0, 3).map((b) => b.category).join(", "),
        tone: "negative",
      });
    }

    if (projectedAfterBills < 0) {
      items.push({
        id: "negative-projection",
        title: "Projection goes negative after bills",
        detail: `Projected balance: ${currency(projectedAfterBills)}`,
        tone: "negative",
      });
    }

    if (currentBalance < 0) {
      items.push({
        id: "negative-balance",
        title: "Current balance is below zero",
        detail: `Balance: ${currency(currentBalance)}`,
        tone: "warn",
      });
    }

    if (!items.length) {
      items.push({
        id: "all-clear",
        title: "All clear",
        detail: "No urgent issues right now.",
        tone: "positive",
      });
    }
    return items;
  }, [bills, budgets, spendByCategory, availableByCategory, projectedAfterBills, currentBalance]);

  useEffect(() => {
    if (!showAllBills && billsInWindow.length === 0 && billsAfterMinDate.length > 0) {
      setShowAllBills(true);
    }
  }, [billsAfterMinDate.length, billsInWindow.length, showAllBills]);

  const pushImportLog = (entry: Omit<ImportLog, "id" | "timestamp">) => {
    const next: ImportLog = {
      id: `import-${Date.now()}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    setImportLogs((prev) => [next, ...prev].slice(0, 20));
  };

  const runPdfOcr = async (file: File) => {
    setOcrStatus("Preparing OCR...");
    const pdfjsLib: any = await import("pdfjs-dist");
    const workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url);
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc.toString();
    const { createWorker }: any = await import("tesseract.js");
    const worker: any = await createWorker({
      logger: (m: { status?: string; progress?: number }) => {
        if (typeof m.progress === "number") {
          setOcrStatus(`OCR ${Math.round(m.progress * 100)}%`);
        } else if (m.status) {
          setOcrStatus(m.status);
        }
      },
    });

    try {
      await worker.loadLanguage("eng");
      await worker.initialize("eng");
      const data = new Uint8Array(await file.arrayBuffer());
      const doc = await pdfjsLib.getDocument({ data }).promise;
      let combined = "";
      for (let i = 1; i <= doc.numPages; i += 1) {
        setOcrStatus(`Rendering page ${i} of ${doc.numPages}`);
        const page = await doc.getPage(i);
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvasContext: ctx, viewport }).promise;
        setOcrStatus(`Recognizing page ${i} of ${doc.numPages}`);
        const result = await worker.recognize(canvas);
        combined += `\n${result.data.text}`;
      }
      return combined.trim();
    } finally {
      await worker.terminate();
      setOcrStatus("");
    }
  };

  const onCsvUpload = async (file: File) => {
    const lowerName = file.name.toLowerCase();
    const isCsv =
      (file.type && file.type.includes("csv")) ||
      lowerName.endsWith(".csv") ||
      file.type === "text/plain";
    const isPdf = file.type === "application/pdf" || lowerName.endsWith(".pdf");
    const isOfx = lowerName.endsWith(".ofx") || lowerName.endsWith(".qfx");
    const isQif = lowerName.endsWith(".qif");

    try {
      let parsed: Omit<Transaction, "id" | "category" | "type">[] = [];

      if (isCsv) {
        const text = await file.text();
        parsed = parseCsv(text);
      } else if (isPdf) {
        const pdfjsLib: any = await import("pdfjs-dist");
        const workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url);
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc.toString();
        const data = new Uint8Array(await file.arrayBuffer());
        const doc = await pdfjsLib.getDocument({ data }).promise;
        const lines: string[] = [];
        const items: Array<{ str?: string; transform?: number[] }> = [];
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const content = await page.getTextContent();
          let line = "";
          content.items.forEach((item: any) => {
            if (!("str" in item)) return;
            line += item.str + " ";
            if (item.hasEOL) {
              lines.push(line);
              line = "";
            }
            items.push({ str: item.str, transform: item.transform });
          });
          if (line.trim()) lines.push(line);
        }
        parsed = extractTransactionsFromPdfItems(items, statementYear);
        if (!parsed.length) {
          parsed = extractTransactionsFromLines(lines, statementYear);
        }
        if (!parsed.length && ocrEnabled) {
          const ocrText = await runPdfOcr(file);
          if (ocrText) {
            parsed = extractTransactionsFromLines(ocrText.split(/\r?\n/), statementYear);
          }
        }
      } else if (isOfx || isQif) {
        const text = await file.text();
        parsed = isQif ? parseQif(text, statementYear) : parseOfxQfx(text);
      } else {
        const text = await file.text();
        if (text.length > 0) {
          parsed = extractTransactionsFromLines(text.split(/\r?\n/), statementYear);
        } else {
          setCsvError("Unsupported file type. Use CSV, PDF, OFX/QFX, or QIF.");
          return;
        }
      }

      const sanitized = sanitizeImportedRows(parsed, statementYear);
      setImportReport({
        fileName: file.name,
        fileType: isPdf ? "PDF" : isCsv ? "CSV" : isOfx ? "OFX/QFX" : isQif ? "QIF" : "Text",
        parsed: sanitized.rows.length,
        skipped: sanitized.skipped,
        invalidDate: sanitized.invalidDate,
        invalidAmount: sanitized.invalidAmount,
        gibberish: sanitized.gibberish,
      });
      pushImportLog({
        kind: "transactions",
        fileName: file.name,
        parsed: sanitized.rows.length,
        skipped: sanitized.skipped,
      });

      if (!sanitized.rows.length) {
        if (isPdf && ocrEnabled) {
          setCsvError(
            "No rows detected, even after OCR. Try a text-based PDF or export a CSV from your bank."
          );
        } else if (isPdf) {
          setCsvError(
            "No rows detected. This PDF may be scanned. Try a text-based PDF or export a CSV from your bank."
          );
        } else {
          setCsvError("No rows detected. Expected date + amount lines or a CSV with date, description, amount.");
        }
        return;
      }
      setCsvError(null);
      const sourceType = isCsv ? ("csv" as const) : ("bank" as const);
      const next = sanitized.rows.map((row, idx) => {
        const { category, type, account: ruleAccount } = categorize(row.description, row.amount, rules);
        const account =
          importAccount === "Auto"
            ? ruleAccount || inferAccount(row.description)
            : (importAccount as "Checking" | "Savings");
        return {
          id: `csv-${Date.now()}-${idx}`,
          date: row.date,
          description: row.description,
          amount: row.amount,
          category,
          type,
          account,
          source: sourceType,
        };
      });
      setTransactions((prev) => [...next, ...prev]);
      const now = new Date().toISOString();
      setLastSync(now);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_KEYS.lastSync, now);
      }
    } catch (err) {
      console.error(err);
      setCsvError("Could not read that file. Make sure it's a CSV, PDF, OFX/QFX, or QIF with dates and amounts.");
    }
  };

  const updateBudget = (category: string, limit: number) => {
    setBudgets((prev) => {
      const exists = prev.find((b) => b.category === category);
      if (exists) {
        return prev.map((b) => (b.category === category ? { ...b, limit } : b));
      }
      return [...prev, { category, limit }];
    });
  };

  const toggleRollover = (category: string) => {
    setRolloverEnabledByCategory((prev) => ({ ...prev, [category]: !prev[category] }));
  };

  const resetRollover = () => {
    setRolloverByCategory({});
  };

  const toggleBillPaid = (id: string) => {
    setBills((prev) =>
      prev.map((b) => {
        if (b.id !== id) return b;
        const nextPaid = !b.paid;
        if (!nextPaid) return { ...b, paid: false };
        return { ...b, paid: true, lastPaidAt: formatYmd(new Date()) };
      })
    );
  };

  const deleteBill = (id: string) => {
    setBills((prev) => prev.filter((b) => b.id !== id));
  };

  const advancePaidRecurringBills = () => {
    setBills((prev) =>
      prev.map((b) => {
        if (!b.paid || !b.frequency || b.frequency === "manual") return b;
        const nextDue = advanceRecurringDate(b.frequency, b.dueDate);
        return { ...b, dueDate: nextDue, paid: false, lastPaidAt: b.lastPaidAt || formatYmd(new Date()) };
      })
    );
  };

  const addBill = () => {
    const amount = Number(newBillAmount);
    const anchorDate = newBillFrequency === "manual" ? newBillDate : newBillAnchorDate;
    if (!newBillName || Number.isNaN(amount) || amount <= 0 || !anchorDate) {
      alert("Enter a name, positive amount, and a date.");
      return;
    }
    const dueDate = computeNextDueDate(newBillFrequency, anchorDate);
    const next: Bill = {
      id: `bill-${Date.now()}`,
      name: newBillName,
      amount,
      dueDate,
      category: newBillCategory.trim() || "Bill",
      paid: false,
      frequency: newBillFrequency,
      anchorDate,
    };
    setBills((prev) => [...prev, next]);
    const dueTime = new Date(dueDate).getTime();
    if (dueTime < fourWeekWindow.start.getTime() || dueTime > fourWeekWindow.end.getTime()) {
      setShowAllBills(true);
    }
    setNewBillName("");
    setNewBillAmount("");
    setNewBillDate("");
    setNewBillAnchorDate("");
    setNewBillFrequency("manual");
    setNewBillCategory("");
  };

  const startBillEdit = (bill: Bill) => {
    setEditingBillId(bill.id);
    setEditBillName(bill.name);
    setEditBillAmount(String(bill.amount));
    setEditBillDate(bill.dueDate);
    setEditBillFrequency(bill.frequency || "manual");
    setEditBillAnchorDate(bill.anchorDate || bill.dueDate);
    setEditBillCategory(bill.category || "Bill");
  };

  const cancelBillEdit = () => {
    setEditingBillId(null);
    setEditBillName("");
    setEditBillAmount("");
    setEditBillDate("");
    setEditBillFrequency("manual");
    setEditBillAnchorDate("");
    setEditBillCategory("");
  };

  const saveBillEdit = () => {
    if (!editingBillId) return;
    const amount = Number(editBillAmount);
    const anchorDate = editBillFrequency === "manual" ? editBillDate : editBillAnchorDate;
    if (!editBillName || Number.isNaN(amount) || amount <= 0 || !anchorDate) {
      alert("Enter a name, positive amount, and a date.");
      return;
    }
    const dueDate = computeNextDueDate(editBillFrequency, anchorDate);
    setBills((prev) =>
      prev.map((b) =>
        b.id === editingBillId
          ? {
              ...b,
              name: editBillName,
              amount,
              dueDate,
              frequency: editBillFrequency,
              anchorDate,
              category: editBillCategory.trim() || "Bill",
            }
          : b
      )
    );
    cancelBillEdit();
  };

  const importBillsFromIcs = async (file: File) => {
    try {
      const text = await file.text();
      const events = parseIcsEvents(text);
      const existing = new Set(bills.map((b) => `${b.name}|${b.dueDate}|${b.amount}`));
      let imported = 0;
      let skipped = 0;
      const nextBills: Bill[] = [];

      events.forEach((ev) => {
        const date = parseIcsDate(ev.dtstart);
        if (!date) {
          skipped++;
          return;
        }
        const details = `${ev.summary} ${ev.description}`.trim();
        const matches = details.match(/-?\$?\(?\d{1,3}(?:,\d{3})*(?:\.\d{2})?\)?/g);
        const amount = matches?.length ? parseMoneyToken(matches[matches.length - 1]) : null;
        if (amount === null) {
          skipped++;
          return;
        }
        const name = stripNonPrintable(ev.summary || "Calendar Bill");
        const key = `${name}|${date}|${amount}`;
        if (existing.has(key)) {
          skipped++;
          return;
        }
        existing.add(key);
        nextBills.push({
          id: `bill-${Date.now()}-${imported}`,
          name,
          amount,
          dueDate: date,
          category: "Bill",
          paid: false,
        });
        imported++;
      });

      if (nextBills.length) {
        setBills((prev) => [...prev, ...nextBills]);
        const outside = nextBills.some((b) => {
          const ts = new Date(b.dueDate).getTime();
          return ts < fourWeekWindow.start.getTime() || ts > fourWeekWindow.end.getTime();
        });
        if (outside) setShowAllBills(true);
      }

      setBillImportReport({ fileName: file.name, imported, skipped });
      pushImportLog({
        kind: "bills",
        fileName: file.name,
        parsed: imported,
        skipped,
      });
    } catch (err) {
      console.error(err);
      setBillImportReport({ fileName: file.name, imported: 0, skipped: 0 });
    }
  };

  const recategorizeAll = () => {
    setTransactions((prev) =>
      prev.map((t) => {
        const { category, type, account } = categorize(t.description, t.amount, rules);
        const nextAccount = account || t.account || inferAccount(t.description);
        return { ...t, category, type, account: nextAccount };
      })
    );
  };

  const markMatchedBillsPaid = () => {
    setBills((prev) =>
      prev.map((b) => {
        if (b.paid) return b;
        const match = billMatches.get(b.id);
        if (!match) return b;
        return { ...b, paid: true, lastPaidAt: match.date };
      })
    );
  };

  const addRule = () => {
    const keyword = newRuleKeyword.trim();
    const category = newRuleCategory.trim();
    if (!keyword || !category) {
      alert("Enter a keyword and category.");
      return;
    }
    const exists = rules.some((r) => r.keyword.toLowerCase() === keyword.toLowerCase());
    if (exists && !confirm(`Keyword "${keyword}" already exists. Overwrite it?`)) return;
    const nextRule: Rule = {
      id: `rule-${Date.now()}`,
      keyword,
      category,
      type: newRuleType,
      account: newRuleAccount,
    };
    setRules((prev) => {
      const filtered = prev.filter((r) => r.keyword.toLowerCase() !== keyword.toLowerCase());
      return [...filtered, nextRule].sort((a, b) => a.keyword.localeCompare(b.keyword));
    });
    setNewRuleKeyword("");
    setNewRuleCategory("");
  };

  const deleteRule = (id: string) => {
    setRules((prev) => prev.filter((r) => r.id !== id));
  };

  const importRules = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed.rules;
      if (!Array.isArray(list)) {
        setRulesImportStatus("Invalid rules file.");
        return;
      }
      const cleaned = list
        .map((r: any, idx: number) => {
          const keyword = String(r.keyword || "").trim();
          const category = String(r.category || "").trim();
          if (!keyword || !category) return null;
          return {
            id: String(r.id || `rule-${Date.now()}-${idx}`),
            keyword,
            category,
            type: r.type === "income" || r.type === "expense" || r.type === "auto" ? r.type : "auto",
            account:
              r.account === "Checking" || r.account === "Savings" || r.account === "Unassigned"
                ? r.account
                : "Unassigned",
          } as Rule;
        })
        .filter(Boolean) as Rule[];
      if (!cleaned.length) {
        setRulesImportStatus("No valid rules found.");
        return;
      }
      setRules((prev) => {
        const byKeyword = new Map(prev.map((r) => [r.keyword.toLowerCase(), r]));
        cleaned.forEach((r) => byKeyword.set(r.keyword.toLowerCase(), r));
        return Array.from(byKeyword.values()).sort((a, b) => a.keyword.localeCompare(b.keyword));
      });
      setRulesImportStatus(`Imported ${cleaned.length} rule${cleaned.length === 1 ? "" : "s"}.`);
    } catch {
      setRulesImportStatus("Could not import rules.");
    }
  };

  const exportRulesJson = () => {
    if (!rules.length) {
      alert("No rules to export.");
      return;
    }
    downloadJson(`rules-${formatMonthKey(new Date())}.json`, rules);
  };

  const exportProfilesJson = () => {
    if (!profiles.length) {
      alert("No profiles to export.");
      return;
    }
    downloadJson(`profiles-${formatMonthKey(new Date())}.json`, profiles);
  };

  const exportBackupJson = () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        transactions,
        budgets,
        bills,
        loans,
        loanPayments,
        loanCharges,
        rules,
        importLogs,
        rolloverByCategory,
        rolloverMonth,
        rolloverEnabledByCategory,
        weeklyBudget,
        weeklyPay,
        currentBalance,
        incomeAdjustment,
        expenseAdjustment,
        statementYear,
        importAccount,
        showAllBills,
        includeTransactionIncome,
        profiles,
        activeProfileName,
        profileLocked,
      },
    };
    downloadJson(`budget-backup-${formatMonthKey(new Date())}.json`, payload);
  };

  const importBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const data = parsed?.data || parsed;
      if (!data) {
        setBackupStatus("Invalid backup file.");
        return;
      }
      if (!confirm("Restoring will overwrite current data. Continue?")) return;
      setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
      setBudgets(Array.isArray(data.budgets) ? data.budgets : []);
      setBills(Array.isArray(data.bills) ? data.bills : []);
      setLoans(Array.isArray(data.loans) ? data.loans : []);
      setLoanPayments(Array.isArray(data.loanPayments) ? data.loanPayments : []);
      setLoanCharges(Array.isArray(data.loanCharges) ? data.loanCharges : []);
      setRules(Array.isArray(data.rules) ? data.rules : []);
      setImportLogs(Array.isArray(data.importLogs) ? data.importLogs : []);
      setRolloverByCategory(data.rolloverByCategory || {});
      setRolloverMonth(data.rolloverMonth || "");
      setRolloverEnabledByCategory(data.rolloverEnabledByCategory || {});
      setWeeklyBudget(Number(data.weeklyBudget) || 0);
      setWeeklyPay(Number(data.weeklyPay) || 0);
      setCurrentBalance(Number(data.currentBalance) || 0);
      setIncomeAdjustment(Number(data.incomeAdjustment) || 0);
      setExpenseAdjustment(Number(data.expenseAdjustment) || 0);
      setStatementYear(Number(data.statementYear) || new Date().getFullYear());
      setImportAccount(
        data.importAccount === "Auto" || data.importAccount === "Checking" || data.importAccount === "Savings"
          ? data.importAccount
          : DEFAULT_IMPORT_ACCOUNT
      );
      setShowAllBills(!!data.showAllBills);
      setIncludeTransactionIncome(!!data.includeTransactionIncome);
      setProfiles(Array.isArray(data.profiles) ? data.profiles : []);
      setActiveProfileName(typeof data.activeProfileName === "string" ? data.activeProfileName : "");
      setProfileLocked(!!data.profileLocked);
      setBackupStatus(`Restored backup ${parsed?.exportedAt ? `from ${parsed.exportedAt}` : ""}`);
    } catch {
      setBackupStatus("Could not restore backup.");
    }
  };

  const exportTransactionsCsv = () => {
    if (!transactions.length) {
      alert("No transactions to export.");
      return;
    }
    downloadCsv(
      `transactions-${formatMonthKey(new Date())}.csv`,
      ["date", "description", "amount", "category", "type", "account", "source"],
      transactions.map((t) => [
        t.date,
        t.description,
        t.amount,
        t.category,
        t.type,
        t.account || "",
        t.source || "manual",
      ])
    );
  };

  const exportBillsCsv = () => {
    if (!bills.length) {
      alert("No bills to export.");
      return;
    }
    downloadCsv(
      `bills-${formatMonthKey(new Date())}.csv`,
      ["name", "amount", "dueDate", "category", "paid", "frequency", "anchorDate", "lastPaidAt"],
      bills.map((b) => [
        b.name,
        b.amount,
        b.dueDate,
        b.category || "",
        b.paid ? "yes" : "no",
        b.frequency || "manual",
        b.anchorDate || "",
        b.lastPaidAt || "",
      ])
    );
  };

  const exportLoansCsv = () => {
    if (!loans.length) {
      alert("No loans to export.");
      return;
    }
    downloadCsv(
      `loans-${formatMonthKey(new Date())}.csv`,
      ["type", "name", "amount", "createdAt"],
      loans.map((l) => [l.type, l.name, l.amount, l.createdAt])
    );
  };

  const exportBudgetsCsv = () => {
    if (!budgets.length) {
      alert("No budgets to export.");
      return;
    }
    downloadCsv(
      `budgets-${formatMonthKey(new Date())}.csv`,
      ["category", "limit", "carryover", "enabled"],
      budgets.map((b) => [
        b.category,
        b.limit,
        rolloverEnabledByCategory[b.category] ? rolloverByCategory[b.category] || 0 : 0,
        rolloverEnabledByCategory[b.category] ? "yes" : "no",
      ])
    );
  };

  const exportLoanPaymentsCsv = () => {
    if (!loanPayments.length) {
      alert("No loan payments to export.");
      return;
    }
    downloadCsv(
      `loan-payments-${formatMonthKey(new Date())}.csv`,
      ["loanName", "date", "amount", "source"],
      loanPayments.map((p) => [loanNameById[p.loanId] || "Unknown", p.date, p.amount, p.source])
    );
  };

  const exportLoanChargesCsv = () => {
    if (!loanCharges.length) {
      alert("No loan charges to export.");
      return;
    }
    downloadCsv(
      `loan-charges-${formatMonthKey(new Date())}.csv`,
      ["loanName", "date", "amount", "source"],
      loanCharges.map((c) => [loanNameById[c.loanId] || "Unknown", c.date, c.amount, c.source])
    );
  };

  const cleanTransactions = () => {
    setTransactions((prev) =>
      prev.flatMap((t) => {
        const date = normalizeDate(t.date) || normalizeDateWithYear(t.date, statementYear);
        const description = stripNonPrintable(t.description);
        if (!date || !description || isLikelyGibberish(description)) return [];
        return [{ ...t, date, description }];
      })
    );
  };

  const clearTransactions = () => {
    const ok = confirm("Clear all transactions and recent activity?");
    if (!ok) return;
    setTransactions([]);
    setLastSync(null);
    setImportReport(null);
  };

  const addLoan = () => {
    const amount = Number(newLoanAmount);
    if (!newLoanType.trim() || !newLoanName.trim() || Number.isNaN(amount) || amount <= 0) {
      alert("Enter loan type, name, and a positive amount.");
      return;
    }
    const next: Loan = {
      id: `loan-${Date.now()}`,
      type: newLoanType.trim(),
      name: newLoanName.trim(),
      amount,
      createdAt: new Date().toISOString(),
    };
    setLoans((prev) => [...prev, next]);
    if (!paymentLoanId) setPaymentLoanId(next.id);
    setNewLoanType("");
    setNewLoanName("");
    setNewLoanAmount("");
  };

  const addLoanPayment = () => {
    if (!paymentLoanId || !paymentDate) {
      alert("Select a loan and payment date.");
      return;
    }
    const amount = Number(paymentAmount);
    if (Number.isNaN(amount) || amount <= 0) {
      alert("Enter a positive payment amount.");
      return;
    }
    const next: LoanPayment = {
      id: `pay-${Date.now()}`,
      loanId: paymentLoanId,
      date: paymentDate,
      amount,
      source: "manual",
    };
    setLoanPayments((prev) => [...prev, next]);
    setPaymentAmount("");
    setPaymentDate("");
  };

  const addLoanCharge = () => {
    if (!chargeLoanId || !chargeDate) {
      alert("Select a loan and charge date.");
      return;
    }
    const amount = Number(chargeAmount);
    if (Number.isNaN(amount) || amount <= 0) {
      alert("Enter a positive charge amount.");
      return;
    }
    const next: LoanCharge = {
      id: `chg-${Date.now()}`,
      loanId: chargeLoanId,
      date: chargeDate,
      amount,
      source: "manual",
    };
    setLoanCharges((prev) => [...prev, next]);
    setChargeAmount("");
    setChargeDate("");
  };

  const importLoanPayments = async (file: File) => {
    const text = await file.text();
    const selectedLoan = loans.find((l) => l.id === loanCsvLoanId);
    const rows = parseLoanCsv(text, selectedLoan?.name);
    if (!rows.length) {
      alert("No rows found. Expected columns: date, (loan), amount.");
      return;
    }
    const loanByName = new Map(loans.map((l) => [l.name.toLowerCase(), l.id]));
    const nextPayments: LoanPayment[] = [];
    let skipped = 0;
    rows.forEach((row, idx) => {
      const date = normalizeDate(row.date) || normalizeDateWithYear(row.date, statementYear);
      if (!date) {
        skipped += 1;
        return;
      }
      const loanId =
        (row.loanName && loanByName.get(row.loanName.toLowerCase())) ||
        selectedLoan?.id;
      if (!loanId) {
        skipped += 1;
        return;
      }
      nextPayments.push({
        id: `pay-${Date.now()}-${idx}`,
        loanId,
        date,
        amount: row.amount,
        source: "csv",
      });
    });
    if (!nextPayments.length) {
      alert("No valid payments found. Ensure loan name matches or select a loan.");
      return;
    }
    setLoanPayments((prev) => [...prev, ...nextPayments]);
    pushImportLog({
      kind: "loanPayments",
      fileName: file.name,
      parsed: nextPayments.length,
      skipped,
    });
  };

  const addScheduledLoanPayments = () => {
    if (!scheduleLoanId) {
      alert("Select a loan.");
      return;
    }
    const amount = Number(scheduleAmount);
    if (Number.isNaN(amount) || amount <= 0) {
      alert("Enter a positive amount.");
      return;
    }
    if (!scheduleStartDate) {
      alert("Enter a start date.");
      return;
    }
    const count = Math.max(1, Number(scheduleCount) || 1);
    const day = Number(scheduleDayOfMonth) || 1;
    const everyMonths = Number(scheduleEveryMonths) || 1;
    const dates = nextDatesFromSchedule(scheduleMode, scheduleStartDate, count, day, everyMonths);
    if (!dates.length) {
      alert("No valid dates generated.");
      return;
    }
    const nextPayments: LoanPayment[] = dates.map((date, idx) => ({
      id: `pay-${Date.now()}-${idx}`,
      loanId: scheduleLoanId,
      date,
      amount,
      source: "scheduled",
    }));
    setLoanPayments((prev) => [...prev, ...nextPayments]);
    setScheduleAmount("");
    setScheduleStartDate("");
    setScheduleCount("1");
  };

  const addScheduledLoanCharges = () => {
    if (!scheduleChargeLoanId) {
      alert("Select a loan.");
      return;
    }
    const amount = Number(scheduleChargeAmount);
    if (Number.isNaN(amount) || amount <= 0) {
      alert("Enter a positive amount.");
      return;
    }
    if (!scheduleChargeStartDate) {
      alert("Enter a start date.");
      return;
    }
    const count = Math.max(1, Number(scheduleChargeCount) || 1);
    const everyMonths = Number(scheduleChargeEveryMonths) || 1;
    const dates = nextDatesFromSchedule(
      scheduleChargeMode,
      scheduleChargeStartDate,
      count,
      1,
      everyMonths
    );
    if (!dates.length) {
      alert("No valid dates generated.");
      return;
    }
    const nextCharges: LoanCharge[] = dates.map((date, idx) => ({
      id: `chg-${Date.now()}-${idx}`,
      loanId: scheduleChargeLoanId,
      date,
      amount,
      source: "scheduled",
    }));
    setLoanCharges((prev) => [...prev, ...nextCharges]);
    setScheduleChargeAmount("");
    setScheduleChargeStartDate("");
    setScheduleChargeCount("1");
  };

  const saveProfile = (nameOverride?: string, silent = false) => {
    const name = (nameOverride || profileNameInput).trim() || activeProfileName.trim();
    if (!name) {
      alert("Enter a profile name.");
      return;
    }
    const exists = profiles.some((p) => p.name.toLowerCase() === name.toLowerCase());
    if (exists && !silent && !confirm(`Overwrite profile "${name}"?`)) return;

    const data: BudgetProfile["data"] = {
      transactions,
      budgets,
      bills,
      loans,
      loanPayments,
      loanCharges,
      rules,
      importLogs,
      rolloverByCategory,
      rolloverMonth,
      rolloverEnabledByCategory,
      weeklyBudget,
      weeklyPay,
      currentBalance,
      incomeAdjustment,
      expenseAdjustment,
      statementYear,
      importAccount,
      showAllBills,
      includeTransactionIncome,
    };
    const profile: BudgetProfile = { name, savedAt: new Date().toISOString(), data };
    setProfiles((prev) => {
      const filtered = prev.filter((p) => p.name.toLowerCase() !== name.toLowerCase());
      return [...filtered, profile].sort((a, b) => (a.name > b.name ? 1 : -1));
    });
    setActiveProfileName(name);
    setProfileLocked(true);
  };

  const loadProfile = (name: string) => {
    const profile = profiles.find((p) => p.name === name);
    if (!profile) return;
    const recatTransactions = profile.data.transactions.map((t) => {
      const { category, type, account } = categorize(t.description, t.amount, rules);
      const nextAccount = account || t.account || inferAccount(t.description);
      return { ...t, category, type, account: nextAccount };
    });
    setTransactions(recatTransactions);
    setBudgets(profile.data.budgets);
    setBills(profile.data.bills);
    setLoans(profile.data.loans || []);
    setLoanPayments(profile.data.loanPayments || []);
    setLoanCharges(profile.data.loanCharges || []);
    setRules(profile.data.rules || []);
    setImportLogs(profile.data.importLogs || []);
    setRolloverByCategory(profile.data.rolloverByCategory || {});
    setRolloverMonth(profile.data.rolloverMonth || "");
    setRolloverEnabledByCategory(profile.data.rolloverEnabledByCategory || {});
    setWeeklyBudget(profile.data.weeklyBudget);
    setWeeklyPay(profile.data.weeklyPay);
    setCurrentBalance(profile.data.currentBalance);
    setIncomeAdjustment(profile.data.incomeAdjustment);
    setExpenseAdjustment(profile.data.expenseAdjustment);
    setStatementYear(profile.data.statementYear);
    setImportAccount(profile.data.importAccount);
    setShowAllBills(profile.data.showAllBills);
    setIncludeTransactionIncome(profile.data.includeTransactionIncome ?? false);
    setActiveProfileName(profile.name);
    setProfileLocked(true);
  };

  const deleteProfile = (name: string) => {
    if (!confirm(`Delete profile "${name}"?`)) return;
    setProfiles((prev) => prev.filter((p) => p.name !== name));
    if (activeProfileName === name) setActiveProfileName("");
  };

  const resetAdjustableNumbers = () => {
    if (profileLocked) {
      alert("Budget profile is saved. Unlock it to reset numbers.");
      return;
    }
    setWeeklyBudget(0);
    setWeeklyPay(0);
    setCurrentBalance(0);
    setIncomeAdjustment(0);
    setExpenseAdjustment(0);
    setBudgets((prev) => prev.map((b) => ({ ...b, limit: 0 })));
    setBills((prev) => prev.map((b) => ({ ...b, amount: 0, paid: false })));
    setRolloverByCategory({});
  };

  useEffect(() => {
    if (!autoSaveProfiles || !activeProfileName) return;
    const timer = setTimeout(() => {
      saveProfile(activeProfileName, true);
    }, 1200);
    return () => clearTimeout(timer);
  }, [
    autoSaveProfiles,
    activeProfileName,
    transactions,
    budgets,
    bills,
    loans,
    loanPayments,
    loanCharges,
    rules,
    importLogs,
    rolloverByCategory,
    rolloverMonth,
    rolloverEnabledByCategory,
    weeklyBudget,
    weeklyPay,
    currentBalance,
    incomeAdjustment,
    expenseAdjustment,
    statementYear,
    importAccount,
    showAllBills,
    includeTransactionIncome,
  ]);

  return (
    <div className="shell">
      {isVisible("dashboard") && (
        <header className="hero" ref={sectionRefs.dashboard}>
          <div className="section-heading">
            <div>
              <p className="pill">Local-first | Port 3001</p>
              <h1>Budgeting Dashboard</h1>
              <p className="muted">
                Connect to your bank (Plaid-ready flow), import CSVs, and keep budgets synced locally so nothing leaves
                this device.
              </p>
            </div>
            <div className="cta-row">
              <button onClick={() => alert("Backend integration required. Add Plaid keys on the server to continue.")}>
                Connect with Plaid
              </button>
              <button
                className="secondary"
                onClick={() => alert("We keep all CSV-imported data in localStorage. No cloud sync is enabled yet.")}
              >
                Local-only mode
              </button>
            </div>
          </div>
        </header>
      )}

      <div className="layout">
        {showSidebar && (
        <aside className="sidebar">
          {isVisible("dashboard") && (
            <section className="card">
              <div className="section-heading">
                <h2>Alerts</h2>
                <button className="secondary" onClick={() => setAlertsExpanded((v) => !v)}>
                  {alertsExpanded ? "Show top 5" : "Show all"}
                </button>
              </div>
              <div className="alert-list">
                {(alertsExpanded ? alertItems : alertItems.slice(0, 5)).map((item) => (
                  <div key={item.id} className={`alert-item alert-${item.tone}`}>
                    <div>
                      <strong>{item.title}</strong>
                      <div className="muted">{item.detail || " "}</div>
                    </div>
                    <span className="pill subtle">{item.tone}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {isVisible("dashboard") && (
            <section className="card">
              <div className="section-heading">
                <h2>At a glance</h2>
                <small>{weeklyRangeLabel}</small>
              </div>
              <div className="grid">
                <div className="stat">
                  <h3>Current balance</h3>
                  <div className="value">{currency(currentBalance)}</div>
                  <small className={currentBalance >= 0 ? "badge-positive" : "badge-negative"}>
                    {currentBalance >= 0 ? "On track" : "Overdrawn"}
                  </small>
                </div>
                <div className="stat">
                  <h3>After bills (4 wks)</h3>
                  <div className="value">{currency(projectedAfterBills)}</div>
                  <small className={projectedAfterBills >= 0 ? "badge-positive" : "badge-negative"}>
                    {projectedAfterBills >= 0 ? "Surplus" : "Deficit"}
                  </small>
                </div>
                <div className="stat">
                  <h3>Bills remaining</h3>
                  <div className="value">{currency(Math.max(billTotals.remaining, 0))}</div>
                  <small className="muted">Next 4 weeks</small>
                </div>
                <div className="stat">
                  <h3>Weekly spend</h3>
                  <div className="value">{currency(weeklySpend)}</div>
                  <small className={weeklySpend <= weeklyBudget ? "badge-positive" : "badge-negative"}>
                    {weeklyPct}% of {currency(weeklyBudget)}
                  </small>
                </div>
              </div>
            </section>
          )}

          {isVisible("dashboard") && (
          <section className="card">
            <div className="section-heading">
              <h2>Data Tools</h2>
              <small>Exports + backups</small>
            </div>
            <div className="cta-row">
              <button className="secondary" onClick={exportTransactionsCsv}>
                Export transactions
              </button>
              <button className="secondary" onClick={exportBillsCsv}>
                Export bills
              </button>
              <button className="secondary" onClick={exportBudgetsCsv}>
                Export budgets
              </button>
              <button className="secondary" onClick={exportProfilesJson}>
                Export profiles
              </button>
              <button className="secondary" onClick={exportBackupJson}>
                Export full backup
              </button>
              <button className="secondary" onClick={exportLoansCsv}>
                Export loans
              </button>
              <button className="secondary" onClick={exportLoanPaymentsCsv}>
                Export loan payments
              </button>
              <button className="secondary" onClick={exportLoanChargesCsv}>
                Export loan charges
              </button>
            </div>
            <p className="muted" style={{ marginTop: 8 }}>
              CSV exports are created locally and downloaded in your browser. Use the backup file to restore everything.
            </p>
            <div className="csv-drop" style={{ marginTop: 12 }}>
              <label>Restore backup (JSON)</label>
              <input type="file" accept="application/json" onChange={(e) => e.target.files?.[0] && importBackup(e.target.files[0])} />
              {backupStatus && <p className="muted" style={{ marginTop: 6 }}>{backupStatus}</p>}
            </div>
          </section>
          )}

          {isVisible("profile") && (
        <section className="card" ref={sectionRefs.profile}>
          <div className="section-heading">
            <h2>Budget Profile</h2>
            <small>{profileLocked ? "Saved (locked)" : "Not saved"}</small>
          </div>
          <p className="muted">
            Lock a profile to prevent accidental resets. Save under different names to switch between budgets.
          </p>
          <div className="filters">
            <div className="filter">
              <label>Profile name</label>
              <input
                placeholder="e.g., Home, Work, Vacation"
                value={profileNameInput}
                onChange={(e) => setProfileNameInput(e.target.value)}
              />
            </div>
            <div className="filter">
              <label>Active profile</label>
              <select
                value={activeProfileName}
                onChange={(e) => (e.target.value ? loadProfile(e.target.value) : null)}
              >
                <option value="">None</option>
                {profiles.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="cta-row">
            <button onClick={() => saveProfile()}>Save as profile</button>
            <button
              className="secondary"
              onClick={() => saveProfile(activeProfileName)}
              disabled={!activeProfileName}
            >
              Save current
            </button>
            <button
              className="secondary"
              onClick={() => {
                setProfileLocked((v) => {
                  const next = !v;
                  if (!next) {
                    setWeeklyPay(0);
                    setCurrentBalance(0);
                    setIncomeAdjustment(0);
                    setExpenseAdjustment(0);
                  }
                  return next;
                });
              }}
            >
              {profileLocked ? "Unlock profile" : "Lock profile"}
            </button>
            <button onClick={resetAdjustableNumbers} disabled={profileLocked}>
              Reset adjustable numbers
            </button>
          </div>
          <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}>
            <input
              type="checkbox"
              checked={autoSaveProfiles}
              onChange={(e) => setAutoSaveProfiles(e.target.checked)}
            />
            <span className="muted">Autosave changes to active profile</span>
          </label>
          {profiles.length > 0 && (
            <div className="table-scroll" style={{ marginTop: 12 }}>
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Saved</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {profiles.map((p) => (
                    <tr key={p.name}>
                      <td>{p.name}</td>
                      <td className="muted">{new Date(p.savedAt).toLocaleString()}</td>
                      <td>
                        <div className="cta-row">
                          <button className="secondary" onClick={() => loadProfile(p.name)}>
                            Load
                          </button>
                          <button className="secondary" onClick={() => deleteProfile(p.name)}>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

        </aside>
        )}

        <main className="content">
      {isVisible("dashboard") && (
        <>
      <div className="grid grid-3">
        <div className="card stat">
          <h3>Income (Month)</h3>
          <div className="value">{currency(totals.income)}</div>
          <small className="badge-positive">+ inflow</small>
          <input
            type="number"
            value={incomeAdjustment}
            onChange={(e) => setIncomeAdjustment(Number(e.target.value || 0))}
            placeholder="Adjust income"
            style={{ marginTop: 8 }}
          />
          <small className="muted">Adjustment (+/-)</small>
          <small className="muted">Includes weekly paycheck x4 ({currency(totals.projectedIncome)})</small>
          <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}>
            <input
              type="checkbox"
              checked={includeTransactionIncome}
              onChange={(e) => setIncludeTransactionIncome(e.target.checked)}
            />
            <span className="muted">Include income transactions</span>
          </label>
        </div>
        <div className="card stat">
          <h3>Expenses (Month)</h3>
          <div className="value">{currency(totals.expenses)}</div>
          <small className="badge-negative">- outflow</small>
          <input
            type="number"
            value={expenseAdjustment}
            onChange={(e) => setExpenseAdjustment(Number(e.target.value || 0))}
            placeholder="Adjust expenses"
            style={{ marginTop: 8 }}
          />
          <small className="muted">Adjustment (+/-)</small>
        </div>
        <div className="card stat">
          <h3>Net (Month)</h3>
          <div className="value">{currency(totals.net)}</div>
          <small className={totals.net >= 0 ? "badge-positive" : "badge-negative"}>
            {totals.net >= 0 ? "Under budget" : "Over budget"}
          </small>
        </div>
      </div>

      <div className="divider" />
        </>
      )}

      <div className="grid grid-2">
      <section className="card" ref={sectionRefs.import}>
        <div className="section-heading">
          <h2>CSV / Bank Sync</h2>
          <small>Last sync: {lastSync ? new Date(lastSync).toLocaleString() : "none yet"}</small>
        </div>
        <p className="muted">
          Drag in a bank file (CSV, PDF, OFX/QFX, or QIF). We auto-read dates/amounts, categorize, and keep it in
          localStorage. Bank connects require adding Plaid server keys.
        </p>
        <div className="filters">
          <div className="filter">
            <label>Statement year (PDFs with MM/DD)</label>
            <input
              type="number"
              min={2000}
              max={2100}
              value={statementYear}
              onChange={(e) => setStatementYear(Number(e.target.value || new Date().getFullYear()))}
            />
          </div>
          <div className="filter">
            <label>Import account</label>
            <select value={importAccount} onChange={(e) => setImportAccount(e.target.value as typeof DEFAULT_IMPORT_ACCOUNT)}>
              <option value="Auto">Auto</option>
              <option value="Checking">Checking</option>
              <option value="Savings">Savings</option>
            </select>
          </div>
          <div className="filter">
            <label>Supported files</label>
            <div className="pill subtle">CSV, PDF, OFX/QFX, QIF, TXT</div>
          </div>
          <div className="filter">
            <label>OCR for scanned PDFs</label>
            <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input
                type="checkbox"
                checked={ocrEnabled}
                onChange={(e) => setOcrEnabled(e.target.checked)}
              />
              <span className="muted">Try OCR fallback (slower)</span>
            </label>
          </div>
        </div>
          <div className="csv-drop">
            <input
              type="file"
              accept=".csv,.pdf,.ofx,.qfx,.qif,text/csv,application/pdf,text/plain"
              onChange={(e) => e.target.files?.[0] && onCsvUpload(e.target.files[0])}
            />
            {csvError && <p className="badge-negative">{csvError}</p>}
            {ocrStatus && <p className="muted">OCR: {ocrStatus}</p>}
          </div>
          {importReport && (
            <div className="import-report">
              <strong>Import report:</strong> {importReport.fileName} ({importReport.fileType}) -{" "}
              {importReport.parsed} rows, {importReport.skipped} skipped.
              {importReport.skipped > 0 && (
                <span className="muted">
                  {" "}
                  (invalid date: {importReport.invalidDate}, invalid amount: {importReport.invalidAmount}, gibberish:{" "}
                  {importReport.gibberish})
                </span>
              )}
            </div>
          )}
          {importLogs.length > 0 && (
            <div className="table-scroll" style={{ marginTop: 12 }}>
              <table>
                <thead>
                  <tr>
                    <th>Kind</th>
                    <th>File</th>
                    <th>Parsed</th>
                    <th>Skipped</th>
                    <th>When</th>
                  </tr>
                </thead>
                <tbody>
                  {importLogs.map((log) => (
                    <tr key={log.id}>
                      <td>{log.kind}</td>
                      <td>{log.fileName}</td>
                      <td>{log.parsed}</td>
                      <td>{log.skipped}</td>
                      <td className="muted">{new Date(log.timestamp).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div style={{ marginTop: 12 }} className="chip">
            Tip: Positive amounts become income, negative become expenses automatically.
          </div>
        </section>

        <section className="card">
          <div className="section-heading">
            <h2>Auto-categorization</h2>
            <div className="cta-row" style={{ gap: 8 }}>
              <small>Keyword rules</small>
              <button className="secondary" onClick={recategorizeAll} style={{ padding: "6px 10px" }}>
                Re-run on all
              </button>
            </div>
          </div>
          <p className="muted">
            We map transactions by keywords. Add custom rules below and re-run to apply them to existing data.
          </p>
          <div className="grid grid-3" style={{ marginBottom: 8, alignItems: "end" }}>
            <div>
              <label>Keyword</label>
              <input
                value={newRuleKeyword}
                onChange={(e) => setNewRuleKeyword(e.target.value)}
                placeholder="e.g., Apple"
              />
            </div>
            <div>
              <label>Category</label>
              <input
                value={newRuleCategory}
                onChange={(e) => setNewRuleCategory(e.target.value)}
                placeholder="e.g., Subscriptions"
              />
            </div>
            <div>
              <label>Type</label>
              <select value={newRuleType} onChange={(e) => setNewRuleType(e.target.value as typeof newRuleType)}>
                <option value="auto">Auto</option>
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>
          </div>
          <div className="grid grid-3" style={{ marginBottom: 10, alignItems: "end" }}>
            <div>
              <label>Account (optional)</label>
              <select
                value={newRuleAccount}
                onChange={(e) => setNewRuleAccount(e.target.value as typeof newRuleAccount)}
              >
                <option value="Unassigned">Unassigned</option>
                <option value="Checking">Checking</option>
                <option value="Savings">Savings</option>
              </select>
            </div>
            <div className="cta-row" style={{ alignItems: "end" }}>
              <button onClick={addRule}>Add rule</button>
              <button className="secondary" onClick={exportRulesJson}>
                Export rules
              </button>
            </div>
          </div>
          <div className="csv-drop" style={{ marginBottom: 10 }}>
            <label>Import rules (JSON)</label>
            <input
              type="file"
              accept="application/json"
              onChange={(e) => e.target.files?.[0] && importRules(e.target.files[0])}
            />
            {rulesImportStatus && <p className="muted" style={{ marginTop: 6 }}>{rulesImportStatus}</p>}
          </div>
          {rules.length > 0 && (
            <div className="table-scroll" style={{ marginBottom: 10 }}>
              <table>
                <thead>
                  <tr>
                    <th>Keyword</th>
                    <th>Category</th>
                    <th>Type</th>
                    <th>Account</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rules.map((rule) => (
                    <tr key={rule.id}>
                      <td>{rule.keyword}</td>
                      <td>{rule.category}</td>
                      <td>{rule.type || "auto"}</td>
                      <td>{rule.account || "Unassigned"}</td>
                      <td>
                        <button className="secondary" onClick={() => deleteRule(rule.id)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="grid grid-2">
            {Object.entries(CATEGORY_KEYWORDS).map(([cat, words]) => (
              <div key={cat} className="chip">
                <strong>{cat}:</strong>&nbsp;{words.slice(0, 3).join(", ")}
                {words.length > 3 ? "..." : ""}
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="divider" />

      {isVisible("dashboard") && (
        <section className="card">
        <div className="section-heading">
          <h2>Weekly Budget</h2>
          <small>Week: {weeklyRangeLabel}</small>
        </div>
        <p className="muted">
          Tracks Monday-Sunday spend across all categories. Adjust the limit to fit your weekly cash flow cadence.
        </p>
        <div
          style={{
            height: 14,
            borderRadius: 999,
            background: "rgba(255,255,255,0.08)",
            overflow: "hidden",
            margin: "10px 0 6px",
          }}
        >
          <div
            style={{
              width: `${weeklyPct}%`,
              height: "100%",
              background: weeklyPct > 100 ? "#f97316" : "#22c55e",
              transition: "width 0.3s ease",
            }}
          />
        </div>
        <div className="section-heading">
          <small className="muted">
            Spent {currency(weeklySpend)} of {currency(weeklyBudget)} ({weeklyPct}%)
          </small>
          <input
            type="number"
            min={0}
            defaultValue={weeklyBudget}
            onBlur={(e) => setWeeklyBudget(Number(e.target.value || weeklyBudget))}
            style={{ maxWidth: 140, textAlign: "right" }}
          />
        </div>
      </section>
      )}

      {isVisible("dashboard") && <div className="divider" />}

      {isVisible("bills") && (
        <>
      <section className="card" ref={sectionRefs.bills}>
        <div className="section-heading">
          <h2>4-Week Bill Tracker</h2>
          <div className="cta-row" style={{ gap: 8 }}>
            <small>
              {fourWeekWindow.start.toLocaleDateString()} - {fourWeekWindow.end.toLocaleDateString()}
            </small>
            <button className="secondary" onClick={() => setShowAllBills((v) => !v)}>
              {showAllBills ? "Show 4-week only" : "Show all bills"}
            </button>
            <button className="secondary" onClick={markMatchedBillsPaid} disabled={billMatches.size === 0}>
              Mark matched as paid ({billMatches.size})
            </button>
            <button className="secondary" onClick={advancePaidRecurringBills}>
              Advance recurring bills
            </button>
          </div>
        </div>
        <div className="grid grid-3">
          <div className="card stat">
            <h3>Due (4 wks)</h3>
            <div className="value">{currency(billTotals.due)}</div>
          </div>
          <div className="card stat">
            <h3>Paid</h3>
            <div className="value">{currency(billTotals.paid)}</div>
            <small className="badge-positive">Marked paid</small>
          </div>
          <div className="card stat">
            <h3>Remaining</h3>
            <div className="value">{currency(Math.max(billTotals.remaining, 0))}</div>
            <small className={billTotals.remaining <= 0 ? "badge-positive" : "badge-negative"}>
              {billTotals.remaining <= 0 ? "All set" : "Still to pay"}
            </small>
          </div>
        </div>

        <div className="grid grid-3" style={{ marginTop: 14 }}>
          <div className="card stat">
            <h3>Weekly paycheck</h3>
            <input
              type="number"
              min={0}
              value={weeklyPay}
              onChange={(e) => setWeeklyPay(Number(e.target.value || 0))}
              style={{ width: "100%", textAlign: "right" }}
            />
          </div>
          <div className="card stat">
            <h3>Current balance</h3>
            <input
              type="number"
              min={0}
              value={currentBalance}
              onChange={(e) => setCurrentBalance(Number(e.target.value || 0))}
              style={{ width: "100%", textAlign: "right" }}
            />
          </div>
          <div className="card stat">
            <h3>After bills (4 wks)</h3>
            <div className="value">{currency(projectedAfterBills)}</div>
            <small className={projectedAfterBills >= 0 ? "badge-positive" : "badge-negative"}>
              {projectedAfterBills >= 0 ? "Surplus" : "Shortfall"}
            </small>
          </div>
        </div>

        <div className="grid grid-3" style={{ marginTop: 12, alignItems: "end" }}>
          <div>
            <label>Bill name</label>
            <input value={newBillName} onChange={(e) => setNewBillName(e.target.value)} placeholder="e.g., Water" />
          </div>
          <div>
            <label>Amount</label>
            <input
              value={newBillAmount}
              type="number"
              min={0}
              onChange={(e) => setNewBillAmount(e.target.value)}
              placeholder="120"
            />
          </div>
          <div>
            <label>Frequency</label>
            <select value={newBillFrequency} onChange={(e) => setNewBillFrequency(e.target.value as Bill["frequency"])}>
              <option value="manual">Manual date</option>
              <option value="weekly">Weekly</option>
              <option value="biweekly">Bi-weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
        </div>
        <div className="grid grid-3" style={{ marginTop: 8, alignItems: "end" }}>
          <div>
            <label>Category</label>
            <input
              value={newBillCategory}
              onChange={(e) => setNewBillCategory(e.target.value)}
              placeholder="e.g., Housing"
            />
          </div>
          <div>
            <label>{newBillFrequency === "manual" ? "Due date" : "Start date"}</label>
            <input
              value={newBillFrequency === "manual" ? newBillDate : newBillAnchorDate}
              type="date"
              onChange={(e) =>
                newBillFrequency === "manual" ? setNewBillDate(e.target.value) : setNewBillAnchorDate(e.target.value)
              }
            />
          </div>
          <div className="muted" style={{ alignSelf: "center" }}>
            {newBillFrequency === "manual"
              ? "Manual due date."
              : "Next due date is calculated from start date."}
          </div>
        </div>
        <div className="cta-row" style={{ marginTop: 10 }}>
          <button onClick={addBill}>Add bill</button>
          <span className="muted">
            {showAllBills
              ? `Showing all bills from ${MIN_BILL_DATE}.`
              : "Only bills within the next 4 weeks are shown below."}
          </span>
        </div>
        <div className="filters" style={{ marginTop: 12 }}>
          <div className="filter">
            <label>Filter bills</label>
            <input
              placeholder="Search by name or category"
              value={billFilterQuery}
              onChange={(e) => setBillFilterQuery(e.target.value)}
            />
          </div>
          <div className="filter">
            <label>Category</label>
            <select value={billFilterCategory} onChange={(e) => setBillFilterCategory(e.target.value)}>
              <option value="all">All</option>
              {billCategoryOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="filter">
            <label>Status</label>
            <select value={billFilterStatus} onChange={(e) => setBillFilterStatus(e.target.value)}>
              <option value="all">All</option>
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
            </select>
          </div>
          <div className="filter">
            <label>Min amount</label>
            <input
              type="number"
              min={0}
              value={billFilterMin}
              onChange={(e) => setBillFilterMin(e.target.value)}
              placeholder="0"
            />
          </div>
          <div className="filter">
            <label>Max amount</label>
            <input
              type="number"
              min={0}
              value={billFilterMax}
              onChange={(e) => setBillFilterMax(e.target.value)}
              placeholder="1000"
            />
          </div>
          <div className="filter">
            <label>Sort</label>
            <select value={billSort} onChange={(e) => setBillSort(e.target.value)}>
              <option value="category-az">Category A-Z</option>
              <option value="category-za">Category Z-A</option>
              <option value="name-az">Name A-Z</option>
              <option value="name-za">Name Z-A</option>
              <option value="due-asc">Due date (asc)</option>
              <option value="due-desc">Due date (desc)</option>
              <option value="amount-asc">Amount (asc)</option>
              <option value="amount-desc">Amount (desc)</option>
            </select>
          </div>
        </div>
        {!showAllBills && billsAfterMinDate.length > 0 && billsInWindow.length === 0 && (
          <div className="muted" style={{ marginTop: 8 }}>
            You have {billsAfterMinDate.length} bills after {MIN_BILL_DATE}, but none in the next 4 weeks. Use 'Show all bills' to see them.
          </div>
        )}

        <div className="csv-drop" style={{ marginTop: 12 }}>
          <label>Import bills from Google Calendar (.ics)</label>
          <input
            type="file"
            accept=".ics,text/calendar"
            onChange={(e) => e.target.files?.[0] && importBillsFromIcs(e.target.files[0])}
          />
          <p className="muted" style={{ marginTop: 6 }}>
            Tip: Put the amount in the event title or description (e.g., "Rent $1500").
          </p>
        </div>
        {billImportReport && (
          <div className="import-report">
            <strong>Bill import:</strong> {billImportReport.fileName} - {billImportReport.imported} added,{" "}
            {billImportReport.skipped} skipped.
          </div>
        )}

        <div className="table-scroll" style={{ marginTop: 14 }}>
          <table>
            <thead>
              <tr>
                <th>Due</th>
                <th>Bill</th>
                <th>Category</th>
                <th>Amount</th>
                <th>Frequency</th>
                <th>Status</th>
                <th>Match</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredBills.map((b) => (
                <tr key={b.id}>
                  <td>{new Date(b.dueDate).toLocaleDateString()}</td>
                  <td>
                    {editingBillId === b.id ? (
                      <input value={editBillName} onChange={(e) => setEditBillName(e.target.value)} />
                    ) : (
                      b.name
                    )}
                  </td>
                  <td>
                    {editingBillId === b.id ? (
                      <input value={editBillCategory} onChange={(e) => setEditBillCategory(e.target.value)} />
                    ) : (
                      <span className="pill">{b.category || "Bill"}</span>
                    )}
                  </td>
                  <td>
                    {editingBillId === b.id ? (
                      <input
                        type="number"
                        min={0}
                        value={editBillAmount}
                        onChange={(e) => setEditBillAmount(e.target.value)}
                      />
                    ) : (
                      currency(b.amount)
                    )}
                  </td>
                  <td>
                    {editingBillId === b.id ? (
                      <select
                        value={editBillFrequency}
                        onChange={(e) => setEditBillFrequency(e.target.value as Bill["frequency"])}
                      >
                        <option value="manual">Manual</option>
                        <option value="weekly">Weekly</option>
                        <option value="biweekly">Bi-weekly</option>
                        <option value="monthly">Monthly</option>
                      </select>
                    ) : (
                      <span className="pill">{b.frequency || "manual"}</span>
                    )}
                    {editingBillId === b.id && (
                      <input
                        type="date"
                        value={editBillFrequency === "manual" ? editBillDate : editBillAnchorDate}
                        onChange={(e) =>
                          editBillFrequency === "manual"
                            ? setEditBillDate(e.target.value)
                            : setEditBillAnchorDate(e.target.value)
                        }
                        style={{ marginTop: 6 }}
                      />
                    )}
                  </td>
                  <td>
                    {editingBillId === b.id ? (
                      <span className="muted">Editing</span>
                    ) : (
                      <button className="secondary" onClick={() => toggleBillPaid(b.id)}>
                        {b.paid ? "Paid" : "Mark paid"}
                      </button>
                    )}
                  </td>
                  <td>
                    {editingBillId === b.id ? (
                      <span className="muted">Editing</span>
                    ) : billMatches.get(b.id) ? (
                      <div>
                        <span className="pill subtle">Matched</span>
                        {b.lastPaidAt && <div className="muted">Last paid {formatDate(b.lastPaidAt)}</div>}
                      </div>
                    ) : (
                      <div>
                        <span className="muted">No match</span>
                        {b.lastPaidAt && <div className="muted">Last paid {formatDate(b.lastPaidAt)}</div>}
                      </div>
                    )}
                  </td>
                  <td>
                    {editingBillId === b.id ? (
                      <div className="cta-row">
                        <button onClick={saveBillEdit}>Save</button>
                        <button className="secondary" onClick={cancelBillEdit}>
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="cta-row">
                        <button className="secondary" onClick={() => startBillEdit(b)}>
                          Edit
                        </button>
                        <button className="secondary" onClick={() => deleteBill(b.id)}>
                          Delete
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {filteredBills.length === 0 && (
                <tr>
                  <td colSpan={8} className="muted">
                    No bills in the next 4 weeks.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="grid grid-2" style={{ marginTop: 14 }}>
          <div className="card">
            <h3>Weekly projection (after paycheck & bills)</h3>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8 }}>
              {weeklyProjection.map((w, idx) => (
                <li key={idx} className="timeline-item">
                  <div>
                    <strong>Week {idx + 1}</strong>
                    <div className="muted">{w.label}</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div className="muted">+{currency(w.income)} income</div>
                    <div className="muted">-{currency(w.bills)} bills</div>
                    <div className={w.endBalance >= 0 ? "badge-positive" : "badge-negative"}>
                      Ends: {currency(w.endBalance)}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <div className="divider" />
        </>
      )}

      <section className="card">
        <div className="section-heading">
          <h2>Bills Calendar</h2>
          <div className="cta-row" style={{ gap: 8, alignItems: "center" }}>
            <small>{calendarMeta.label}</small>
            <input
              type="month"
              value={billCalendarMonth}
              onChange={(e) => setBillCalendarMonth(e.target.value)}
              style={{ maxWidth: 160 }}
            />
          </div>
        </div>
        <div className="calendar-grid">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
            <div key={day} className="calendar-header">
              {day}
            </div>
          ))}
          {calendarMeta.cells.map((day, idx) => {
            if (!day) return <div key={`empty-${idx}`} className="calendar-cell calendar-empty" />;
            const dateKey = `${calendarMeta.year}-${String(calendarMeta.month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const dayBills = billsByDate.get(dateKey) || [];
            return (
              <div key={dateKey} className="calendar-cell">
                <div className="calendar-day">{day}</div>
                {dayBills.slice(0, 3).map((b) => (
                  <div key={b.id} className="calendar-bill">
                    <span>{b.name}</span>
                    <span className={b.paid ? "badge-positive" : "badge-negative"}>{currency(b.amount)}</span>
                  </div>
                ))}
                {dayBills.length > 3 && (
                  <div className="muted">+{dayBills.length - 3} more</div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <div className="divider" />

      <section className="card">
        <div className="section-heading">
          <h2>Reconciliation</h2>
          <small>Matches bills and loan payments to transactions</small>
        </div>
        <div className="grid grid-2">
          <div className="card">
            <div className="section-heading">
              <h3>Bill Matches</h3>
              <small>{billMatches.size} matched</small>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Bill</th>
                    <th>Due</th>
                    <th>Amount</th>
                    <th>Match</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedBills.map((b) => {
                    const match = billMatches.get(b.id);
                    return (
                      <tr key={b.id}>
                        <td>{b.name}</td>
                        <td>{formatDate(b.dueDate)}</td>
                        <td>{currency(b.amount)}</td>
                        <td>
                          {match ? (
                            <div className="muted">
                              {match.description} ({formatDate(match.date)})
                            </div>
                          ) : (
                            <span className="muted">No match</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {sortedBills.length === 0 && (
                    <tr>
                      <td colSpan={4} className="muted">
                        No bills yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="section-heading">
              <h3>Loan Payment Matches</h3>
              <small>{loanPaymentMatches.size} matched</small>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Loan</th>
                    <th>Date</th>
                    <th>Amount</th>
                    <th>Match</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedLoanPayments.map((p) => {
                    const match = loanPaymentMatches.get(p.id);
                    return (
                      <tr key={p.id}>
                        <td>{loanNameById[p.loanId] || "Unknown"}</td>
                        <td>{formatDate(p.date)}</td>
                        <td>{currency(p.amount)}</td>
                        <td>
                          {match ? (
                            <div className="muted">
                              {match.description} ({formatDate(match.date)})
                            </div>
                          ) : (
                            <span className="muted">No match</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {sortedLoanPayments.length === 0 && (
                    <tr>
                      <td colSpan={4} className="muted">
                        No loan payments yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <div className="divider" />

      {isVisible("loans") && (
        <>
      <section className="card" ref={sectionRefs.loans}>
        <div className="section-heading">
          <h2>Loans</h2>
          <small>Manual or automatic entries</small>
        </div>
        <div className="grid grid-3" style={{ marginTop: 12, alignItems: "end" }}>
          <div>
            <label>Loan Type</label>
            <input value={newLoanType} onChange={(e) => setNewLoanType(e.target.value)} placeholder="e.g., Auto" />
          </div>
          <div>
            <label>Loan Name</label>
            <input value={newLoanName} onChange={(e) => setNewLoanName(e.target.value)} placeholder="e.g., Camry" />
          </div>
          <div>
            <label>Loan Amount</label>
            <input
              type="number"
              min={0}
              value={newLoanAmount}
              onChange={(e) => setNewLoanAmount(e.target.value)}
              placeholder="15000"
            />
          </div>
        </div>
        <div className="cta-row" style={{ marginTop: 10 }}>
          <button onClick={addLoan}>Add loan</button>
        </div>

        <div className="divider" />

        <div className="grid grid-3" style={{ marginTop: 12, alignItems: "end" }}>
          <div>
            <label>Loan Payments</label>
            <select value={paymentLoanId} onChange={(e) => setPaymentLoanId(e.target.value)}>
              <option value="">Select a loan</option>
              {loans.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label>Payment date</label>
            <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
          </div>
          <div>
            <label>Payment amount</label>
            <input
              type="number"
              min={0}
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
              placeholder="250"
            />
          </div>
        </div>
        <div className="cta-row" style={{ marginTop: 10 }}>
          <button onClick={addLoanPayment}>Add payment</button>
          <span className="muted">Manual entries</span>
        </div>

        <div className="grid grid-3" style={{ marginTop: 12, alignItems: "end" }}>
          <div>
            <label>Loan Charges</label>
            <select value={chargeLoanId} onChange={(e) => setChargeLoanId(e.target.value)}>
              <option value="">Select a loan</option>
              {loans.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label>Charge date</label>
            <input type="date" value={chargeDate} onChange={(e) => setChargeDate(e.target.value)} />
          </div>
          <div>
            <label>Charge amount</label>
            <input
              type="number"
              min={0}
              value={chargeAmount}
              onChange={(e) => setChargeAmount(e.target.value)}
              placeholder="25"
            />
          </div>
        </div>
        <div className="cta-row" style={{ marginTop: 10 }}>
          <button onClick={addLoanCharge}>Add charge</button>
          <span className="muted">Manual charges increase balance</span>
        </div>

        <div className="divider" />

        <div className="grid grid-3" style={{ marginTop: 12, alignItems: "end" }}>
          <div>
            <label>Schedule loan</label>
            <select value={scheduleLoanId} onChange={(e) => setScheduleLoanId(e.target.value)}>
              <option value="">Select a loan</option>
              {loans.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label>Amount</label>
            <input
              type="number"
              min={0}
              value={scheduleAmount}
              onChange={(e) => setScheduleAmount(e.target.value)}
              placeholder="250"
            />
          </div>
          <div>
            <label>Mode</label>
            <select value={scheduleMode} onChange={(e) => setScheduleMode(e.target.value as typeof scheduleMode)}>
              <option value="weekly">Weekly</option>
              <option value="specific-day">Specific day (monthly)</option>
              <option value="months-interval">Every N months</option>
            </select>
          </div>
        </div>
        <div className="grid grid-3" style={{ marginTop: 8, alignItems: "end" }}>
          <div>
            <label>Start date</label>
            <input type="date" value={scheduleStartDate} onChange={(e) => setScheduleStartDate(e.target.value)} />
          </div>
          {scheduleMode === "specific-day" && (
            <div>
              <label>Day of month</label>
              <input
                type="number"
                min={1}
                max={31}
                value={scheduleDayOfMonth}
                onChange={(e) => setScheduleDayOfMonth(e.target.value)}
                placeholder="1"
              />
            </div>
          )}
          {scheduleMode === "months-interval" && (
            <div>
              <label>Every N months</label>
              <input
                type="number"
                min={1}
                value={scheduleEveryMonths}
                onChange={(e) => setScheduleEveryMonths(e.target.value)}
                placeholder="2"
              />
            </div>
          )}
          <div>
            <label>Count</label>
            <input
              type="number"
              min={1}
              value={scheduleCount}
              onChange={(e) => setScheduleCount(e.target.value)}
              placeholder="1"
            />
          </div>
        </div>
        <div className="cta-row" style={{ marginTop: 10 }}>
          <button onClick={addScheduledLoanPayments}>Add scheduled payments</button>
          <span className="muted">Weekly, specific day, every N months</span>
        </div>

        <div className="grid grid-3" style={{ marginTop: 12, alignItems: "end" }}>
          <div>
            <label>Schedule charges</label>
            <select value={scheduleChargeLoanId} onChange={(e) => setScheduleChargeLoanId(e.target.value)}>
              <option value="">Select a loan</option>
              {loans.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label>Amount</label>
            <input
              type="number"
              min={0}
              value={scheduleChargeAmount}
              onChange={(e) => setScheduleChargeAmount(e.target.value)}
              placeholder="10"
            />
          </div>
          <div>
            <label>Mode</label>
            <select
              value={scheduleChargeMode}
              onChange={(e) => setScheduleChargeMode(e.target.value as typeof scheduleChargeMode)}
            >
              <option value="weekly">Weekly</option>
              <option value="biweekly">Bi-weekly</option>
              <option value="months-interval">Every N months</option>
            </select>
          </div>
        </div>
        <div className="grid grid-3" style={{ marginTop: 8, alignItems: "end" }}>
          <div>
            <label>Start date</label>
            <input
              type="date"
              value={scheduleChargeStartDate}
              onChange={(e) => setScheduleChargeStartDate(e.target.value)}
            />
          </div>
          {scheduleChargeMode === "months-interval" && (
            <div>
              <label>Every N months</label>
              <input
                type="number"
                min={1}
                value={scheduleChargeEveryMonths}
                onChange={(e) => setScheduleChargeEveryMonths(e.target.value)}
                placeholder="2"
              />
            </div>
          )}
          <div>
            <label>Count</label>
            <input
              type="number"
              min={1}
              value={scheduleChargeCount}
              onChange={(e) => setScheduleChargeCount(e.target.value)}
              placeholder="1"
            />
          </div>
        </div>
        <div className="cta-row" style={{ marginTop: 10 }}>
          <button onClick={addScheduledLoanCharges}>Add scheduled charges</button>
          <span className="muted">Weekly, bi-weekly, or every N months</span>
        </div>

        <div className="csv-drop" style={{ marginTop: 12 }}>
          <label>Import loan payments (CSV)</label>
          <div className="filters">
            <div className="filter">
              <label>Default loan</label>
              <select value={loanCsvLoanId} onChange={(e) => setLoanCsvLoanId(e.target.value)}>
                <option value="">Use loan name column</option>
                {loans.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => e.target.files?.[0] && importLoanPayments(e.target.files[0])}
          />
          <p className="muted" style={{ marginTop: 6 }}>
            CSV columns: date, (loan name optional), amount.
          </p>
        </div>

        <div className="table-scroll" style={{ marginTop: 14 }}>
          <table>
            <thead>
              <tr>
                <th>Loan Type</th>
                <th>Loan Name</th>
                <th>Loan Amount</th>
                <th>Loan Payments</th>
                <th>Loan Charges</th>
                <th>Remaining Balance</th>
              </tr>
            </thead>
            <tbody>
              {loans.map((loan) => (
                <tr key={loan.id}>
                  <td>{loan.type}</td>
                  <td>{loan.name}</td>
                  <td>{currency(loan.amount)}</td>
                  <td>{currency(paymentsByLoan[loan.id] || 0)}</td>
                  <td>{currency(chargesByLoan[loan.id] || 0)}</td>
                  <td>{currency(remainingByLoan[loan.id] || 0)}</td>
                </tr>
              ))}
              {loans.length === 0 && (
                <tr>
                  <td colSpan={6} className="muted">
                    No loans yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="divider" />
        </>
      )}

      {isVisible("import") && (
        <>
      {isVisible("dashboard") && (
        <>
      <div className="grid grid-2">
        <section className="card">
          <div className="section-heading">
            <h2>Budgets</h2>
            <div className="cta-row" style={{ gap: 8 }}>
              <small>Tap limits to adjust</small>
              <button className="secondary" onClick={resetRollover}>
                Reset carryover
              </button>
            </div>
          </div>
          <div className="grid">
            {budgets.map((b) => {
              const spent = spendByCategory[b.category] || 0;
              const available = availableByCategory[b.category] || b.limit;
              const rollover = rolloverEnabledByCategory[b.category] ? rolloverByCategory[b.category] || 0 : 0;
              const pct = Math.min(100, Math.round((spent / (available || 1)) * 100));
              return (
                <div key={b.category} className="card" style={{ background: "rgba(255,255,255,0.03)" }}>
                  <div className="section-heading">
                    <h3>{b.category}</h3>
                    <span className="pill">{currency(available)} available</span>
                  </div>
                  <div
                    style={{
                      height: 10,
                      borderRadius: 999,
                      background: "rgba(255,255,255,0.08)",
                      overflow: "hidden",
                      marginBottom: 8,
                    }}
                  >
                    <div
                      style={{
                        width: `${pct}%`,
                        height: "100%",
                        background: pct > 100 ? "#f97316" : "#38bdf8",
                        transition: "width 0.3s ease",
                      }}
                    />
                  </div>
                  <div className="section-heading">
                    <small className="muted">
                      Spent {currency(spent)} ({pct}%) | Base {currency(b.limit)} | Carry {currency(rollover)}
                    </small>
                    <input
                      type="number"
                      min={0}
                      defaultValue={b.limit}
                      onBlur={(e) => updateBudget(b.category, Number(e.target.value || b.limit))}
                      style={{ maxWidth: 120, textAlign: "right" }}
                    />
                  </div>
                  <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}>
                    <input
                      type="checkbox"
                      checked={!!rolloverEnabledByCategory[b.category]}
                      onChange={() => toggleRollover(b.category)}
                    />
                    <span className="muted">Enable carryover</span>
                  </label>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card">
          <div className="section-heading">
            <h2>Recent Activity</h2>
            <div className="cta-row" style={{ gap: 8 }}>
              <small>
                {recentExpanded ? filteredTransactions.length : Math.min(5, filteredTransactions.length)} shown
              </small>
              <button className="secondary" onClick={() => setRecentExpanded((v) => !v)}>
                {recentExpanded ? "Show latest 5" : "Show all"}
              </button>
            </div>
          </div>
          <div className="timeline">
            {recentActivity.map((t) => (
              <div key={t.id} className="timeline-item">
                <div>
                  <strong>{t.description}</strong>
                  <div className="muted">
                    {t.category} {t.account ? `- ${t.account}` : ""}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className={t.type === "income" ? "badge-positive" : "badge-negative"}>
                    {t.type === "income" ? "+" : "-"}
                    {currency(Math.abs(t.amount))}
                  </div>
                  <small className="muted">{new Date(t.date).toLocaleDateString()}</small>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="divider" />
        </>
      )}
        </>
      )}

      {isVisible("transactions") && (
        <>
      <div className="divider" />
      <section className="card" ref={sectionRefs.transactions}>
        <div className="section-heading">
          <h2>Transactions</h2>
          <small>{filteredTransactions.length} shown / {transactions.length} total</small>
        </div>
        <div className="filters">
          <div className="filter">
            <label>Search</label>
            <input
              placeholder="Find by description or category"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
            />
          </div>
          <div className="filter">
            <label>Category</label>
            <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
              <option value="all">All</option>
              {categoryOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="filter">
            <label>Source</label>
            <select value={filterSource} onChange={(e) => setFilterSource(e.target.value)}>
              <option value="all">All</option>
              <option value="bank">Bank</option>
              <option value="csv">CSV</option>
              <option value="manual">Manual</option>
            </select>
          </div>
          <div className="filter">
            <label>Account</label>
            <select value={filterAccount} onChange={(e) => setFilterAccount(e.target.value)}>
              <option value="all">All</option>
              {accountOptions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div className="filter">
            <label>Sort</label>
            <button
              className="secondary"
              onClick={() => setSortDir((d) => (d === "desc" ? "asc" : "desc"))}
              style={{ width: "100%" }}
            >
              Date {sortDir === "desc" ? "(desc)" : "(asc)"}
            </button>
          </div>
          <div className="filter">
            <label>Actions</label>
            <button className="secondary" onClick={cleanTransactions} style={{ width: "100%" }}>
              Clean data
            </button>
          </div>
          <div className="filter">
            <label>Clear</label>
            <button className="secondary" onClick={clearTransactions} style={{ width: "100%" }}>
              Clear transactions
            </button>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Category</th>
                <th>Account</th>
                <th>Amount</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {filteredTransactions.map((t) => (
                <tr key={t.id}>
                  <td>{formatDate(t.date)}</td>
                  <td>{t.description}</td>
                  <td>
                    <span className="pill subtle">{t.category}</span>
                  </td>
                  <td>
                    <span className="pill">{t.account || "Unassigned"}</span>
                  </td>
                  <td className={t.type === "income" ? "badge-positive" : "badge-negative"}>
                    {t.type === "income" ? "+" : "-"}
                    {currency(Math.abs(t.amount))}
                  </td>
                  <td>
                    <span className="pill source-pill">{t.source || "manual"}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredTransactions.length === 0 && (
            <div className="muted" style={{ padding: "8px 4px" }}>
              No transactions match these filters.
            </div>
          )}
        </div>
      </section>
        </>
      )}
        </main>
      </div>
    </div>
  );
}
