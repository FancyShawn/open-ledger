import type {
  BudgetLine,
  CategoryNode,
  FinancialAccount,
  HouseholdMetric,
  ImportFileSummary,
  ImportReviewTask,
  ImportSuggestion,
  LedgerEntry,
} from "./types";

export const householdMetrics: HouseholdMetric[] = [
  {
    label: "本月支出",
    value: "¥12,836",
    detail: "预算使用 68%",
    tone: "emerald",
  },
  {
    label: "本月收入",
    value: "¥38,400",
    detail: "工资 + 奖金",
    tone: "rose",
  },
  {
    label: "待审阅",
    value: "34 项",
    detail: "账户、重复、分类",
    tone: "amber",
  },
  {
    label: "预算结余",
    value: "¥6,214",
    detail: "日常预算剩余",
    tone: "sky",
  },
];

export const importFiles: ImportFileSummary[] = [
  {
    id: "file-wechat-shawn",
    source: "微信",
    owner: "Shawn",
    fileName: "微信支付账单_2026-05.xlsx",
    rawCount: 84,
  },
  {
    id: "file-alipay-fancy",
    source: "支付宝",
    owner: "Fancy",
    fileName: "alipay_record_202605.csv",
    rawCount: 67,
  },
  {
    id: "file-cmb-shawn",
    source: "招行",
    owner: "Shawn",
    fileName: "cmb_1526_202605.pdf",
    rawCount: 42,
  },
];

export const reviewTasks: ImportReviewTask[] = [
  {
    id: "task-accounts",
    kind: "account",
    label: "账户确认",
    count: "3 个",
    description: "把账单里的支付工具映射成真实资金账户。",
    items: ["Shawn 招行储蓄卡 1526", "Fancy 微信零钱", "Fancy 支付宝余额"],
  },
  {
    id: "task-duplicates",
    kind: "duplicate",
    label: "重复合并",
    count: "18 组",
    description: "同一真实事件出现在微信、支付宝、银行多份账单中。",
    items: ["微信支付 + 招行扣款", "支付宝消费 + 银行卡支出", "信用卡还款双侧记录"],
  },
  {
    id: "task-categories",
    kind: "category",
    label: "分类建议",
    count: "9 组",
    description: "按商户和场景聚合，批量进入四层分类。",
    items: ["餐饮 38 笔", "交通 12 笔", "旅行餐饮 7 笔"],
  },
  {
    id: "task-exceptions",
    kind: "exception",
    label: "异常处理",
    count: "4 笔",
    description: "低置信度、退款、内部转账、金额不一致。",
    items: ["疑似退款", "疑似内部转账", "低置信度分类"],
  },
];

export const suggestions: ImportSuggestion[] = [
  {
    id: "suggest-account-cmb",
    title: "创建资金账户",
    confidence: "高",
    body: "发现 Shawn 招商银行储蓄卡 1526，并与 21 笔微信/支付宝扣款关联。",
    action: "创建账户并建立支付方式映射",
  },
  {
    id: "suggest-merge-mcd",
    title: "合并重复事件",
    confidence: "高",
    body: "麦当劳 35.00 同时出现在微信和招行，金额、日期、支付方式一致。",
    action: "保留微信商户信息 + 招行资金账户",
  },
  {
    id: "suggest-travel-food",
    title: "新增四层分类",
    confidence: "中",
    body: "7 笔北京旅行期间餐饮，不应进入日常餐饮预算。",
    action: "支出 / 旅行 / 餐饮 / 正餐",
  },
];

export const ledgerEntries: LedgerEntry[] = [
  {
    id: "entry-mcdonalds",
    date: "2026-05-18",
    owner: "Shawn",
    payee: "麦当劳",
    direction: "expense",
    categoryPath: "支出 / 日常 / 餐饮 / 快餐",
    amount: 35,
    sources: ["微信", "招行"],
    budgetImpact: "计入预算",
    postings: [
      { side: "借", account: "餐饮支出", amount: 35 },
      { side: "贷", account: "Shawn 招行储蓄卡 1526", amount: 35 },
    ],
  },
  {
    id: "entry-metro",
    date: "2026-05-17",
    owner: "Fancy",
    payee: "北京地铁",
    direction: "expense",
    categoryPath: "支出 / 日常 / 交通 / 公共交通",
    amount: 7,
    sources: ["支付宝"],
    budgetImpact: "计入预算",
    postings: [
      { side: "借", account: "交通支出", amount: 7 },
      { side: "贷", account: "Fancy 支付宝余额", amount: 7 },
    ],
  },
  {
    id: "entry-card-payment",
    date: "2026-05-16",
    owner: "家庭",
    payee: "招商银行",
    direction: "transfer",
    categoryPath: "转账 / 还款 / 信用卡 / Fancy",
    amount: 2400,
    sources: ["招行", "支付宝"],
    budgetImpact: "不计预算",
    postings: [
      { side: "借", account: "Fancy 招商信用卡 8801", amount: 2400 },
      { side: "贷", account: "Shawn 招行储蓄卡 1526", amount: 2400 },
    ],
  },
  {
    id: "entry-salary",
    date: "2026-05-10",
    owner: "Shawn",
    payee: "公司工资",
    direction: "income",
    categoryPath: "收入 / 主业 / 工资 / 月薪",
    amount: 28400,
    sources: ["招行"],
    budgetImpact: "资产负债",
    postings: [
      { side: "借", account: "Shawn 招行储蓄卡 1526", amount: 28400 },
      { side: "贷", account: "工资收入", amount: 28400 },
    ],
  },
];

export const budgetLines: BudgetLine[] = [
  {
    id: "budget-food",
    direction: "expense",
    name: "日常餐饮",
    ownerScope: "家庭",
    used: 2860,
    total: 4200,
    status: "ok",
  },
  {
    id: "budget-transport",
    direction: "expense",
    name: "交通通勤",
    ownerScope: "家庭",
    used: 610,
    total: 900,
    status: "ok",
  },
  {
    id: "budget-travel",
    direction: "expense",
    name: "旅行预算",
    ownerScope: "家庭",
    used: 3450,
    total: 6000,
    status: "watch",
  },
  {
    id: "budget-subscription",
    direction: "expense",
    name: "订阅服务",
    ownerScope: "家庭",
    used: 384,
    total: 500,
    status: "watch",
  },
  {
    id: "budget-income",
    direction: "income",
    name: "收入目标",
    ownerScope: "家庭",
    used: 38400,
    total: 42000,
    status: "ok",
  },
];

export const financialAccounts: FinancialAccount[] = [
  {
    id: "acc-shawn-cmb-1526",
    owner: "Shawn",
    name: "招商银行储蓄卡 1526",
    kind: "银行卡",
    balance: 28420.16,
    currency: "CNY",
    mappedRules: 21,
    status: "active",
  },
  {
    id: "acc-shawn-alipay",
    owner: "Shawn",
    name: "支付宝余额",
    kind: "平台余额",
    balance: 1206.44,
    currency: "CNY",
    mappedRules: 8,
    status: "active",
  },
  {
    id: "acc-fancy-wechat",
    owner: "Fancy",
    name: "微信零钱",
    kind: "平台余额",
    balance: 738.9,
    currency: "CNY",
    mappedRules: 5,
    status: "active",
  },
  {
    id: "acc-fancy-cmb-credit",
    owner: "Fancy",
    name: "招商信用卡 8801",
    kind: "信用卡",
    balance: -4820,
    currency: "CNY",
    mappedRules: 12,
    status: "active",
  },
];

export const categoryNodes: CategoryNode[] = [
  {
    id: "cat-food-fast",
    direction: "expense",
    path: "支出 / 日常 / 餐饮 / 快餐",
    budgetable: true,
    monthlyAmount: 1260,
    ruleCount: 12,
  },
  {
    id: "cat-food-delivery",
    direction: "expense",
    path: "支出 / 日常 / 餐饮 / 外卖",
    budgetable: true,
    monthlyAmount: 980,
    ruleCount: 9,
  },
  {
    id: "cat-travel-food",
    direction: "expense",
    path: "支出 / 旅行 / 餐饮 / 正餐",
    budgetable: true,
    monthlyAmount: 720,
    ruleCount: 3,
  },
  {
    id: "cat-salary",
    direction: "income",
    path: "收入 / 主业 / 工资 / 月薪",
    budgetable: false,
    monthlyAmount: 38400,
    ruleCount: 2,
  },
  {
    id: "cat-card-payment",
    direction: "transfer",
    path: "转账 / 还款 / 信用卡 / 家庭",
    budgetable: false,
    monthlyAmount: 5600,
    ruleCount: 4,
  },
];

export function formatCurrency(value: number) {
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: "CNY",
    maximumFractionDigits: 2,
  }).format(value);
}
