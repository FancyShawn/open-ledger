export type MemberId = "shawn" | "fancy" | "household";

export type LedgerDirection =
  | "expense"
  | "income"
  | "transfer"
  | "asset_change"
  | "liability_change";

export interface HouseholdMetric {
  label: string;
  value: string;
  detail: string;
  tone: "emerald" | "rose" | "sky" | "amber" | "violet";
}

export interface ImportFileSummary {
  id: string;
  source: "微信" | "支付宝" | "招行" | "银行";
  owner: "Shawn" | "Fancy";
  fileName: string;
  rawCount: number;
}

export interface ImportReviewTask {
  id: string;
  kind: "account" | "duplicate" | "category" | "exception";
  label: string;
  count: string;
  description: string;
  items: string[];
}

export interface ImportSuggestion {
  id: string;
  title: string;
  confidence: "高" | "中" | "低";
  body: string;
  action: string;
}

export interface LedgerPosting {
  side: "借" | "贷";
  account: string;
  amount: number;
}

export interface LedgerEntry {
  id: string;
  date: string;
  owner: "Shawn" | "Fancy" | "家庭";
  payee: string;
  direction: LedgerDirection;
  categoryPath: string;
  amount: number;
  sources: string[];
  budgetImpact: "计入预算" | "不计预算" | "资产负债";
  postings: LedgerPosting[];
}

export interface BudgetLine {
  id: string;
  direction: LedgerDirection;
  name: string;
  ownerScope: "Shawn" | "Fancy" | "家庭";
  used: number;
  total: number;
  status: "ok" | "watch" | "over";
}

export interface FinancialAccount {
  id: string;
  owner: "Shawn" | "Fancy" | "家庭";
  name: string;
  kind: "银行卡" | "平台余额" | "信用卡" | "现金" | "贷款";
  balance: number;
  currency: "CNY";
  mappedRules: number;
  status: "active" | "archived";
}

export interface CategoryNode {
  id: string;
  direction: LedgerDirection;
  path: string;
  budgetable: boolean;
  monthlyAmount: number;
  ruleCount: number;
}
