# Open Ledger 重设计方案

## 一句话

Open Ledger 是一个面向双人家庭的多源账单记账与预算系统：自动归集 Shawn 和 Fancy 各自的微信、支付宝、银行账单，导入时去重，用一套四层分类把每笔交易归位，产出按方向的预算管控视图，并预留资产、负债、净资产的存量层。

系统的核心不是导出某种记账格式，而是把多份账单里互相重叠、口径不一致、难以分类的流水，变成一套可以长期运行的复式账本。

## 设计原则

1. Parser 只提取事实，不决定会计含义。
2. 导入是一个可审阅的会话，不是一次直接入账。
3. 复式记账是内部能力，不绑定 Beancount。
4. 账户、分类、预算方向分层建模，避免让用户直接面对借贷账户。
5. 规则从确认动作自然生成，用户不用先配置一堆规则。
6. LLM 做建议和引导，确定性规则做落账。
7. 多源去重优先保证预算口径正确，不能把微信、支付宝、银行重复相加。

## 核心概念

### Member

家庭成员。当前目标是双人家庭，但模型应支持扩展。

```ts
interface Member {
  id: string
  name: string
  displayOrder: number
}
```

### FinancialAccount

真实或准真实的钱包、银行卡、信用卡、平台余额、贷款账户。

```ts
interface FinancialAccount {
  id: string
  ownerId: string
  kind: 'cash' | 'bank_card' | 'platform_balance' | 'credit_card' | 'loan' | 'receivable' | 'payable'
  name: string
  institution?: string
  maskedNumber?: string
  currency: string
  status: 'active' | 'archived'
}
```

示例：

- Shawn 招商银行储蓄卡 1526
- Shawn 支付宝余额
- Fancy 微信零钱
- Fancy 招行信用卡 8801

### Category

收支分类，不直接等同于资产账户。用于预算、分析、规则映射。

采用四层分类：

```ts
interface Category {
  id: string
  direction: 'expense' | 'income' | 'transfer' | 'asset_change' | 'liability_change'
  level1: string
  level2?: string
  level3?: string
  level4?: string
  name: string
  budgetable: boolean
  status: 'active' | 'archived'
}
```

推荐四层含义：

1. 方向：支出、收入、转账、资产变化、负债变化。
2. 场景：日常、旅行、人情、医疗、住房、工作、资产配置等。
3. 类目：餐饮、交通、购物、订阅、工资、投资收益等。
4. 明细：咖啡、外卖、打车、酒店、机票、基金分红等。

同一笔“吃饭”是否算日常或旅游，不由商户名单独决定，而由交易上下文决定：

- 平时麦当劳：支出 / 日常 / 餐饮 / 快餐
- 旅行期间餐厅：支出 / 旅行 / 餐饮 / 正餐

### ImportedTransaction

从账单解析出的标准化流水事实。它不是最终账本分录。

```ts
interface ImportedTransaction {
  id: string
  importSessionId: string
  source: 'wechat' | 'alipay' | 'cmb' | 'bank'
  ownerId: string
  occurredAt: string
  amount: number
  currency: string
  directionHint: 'income' | 'expense' | 'unknown'
  counterparty: string
  description: string
  paymentMethodRaw?: string
  paymentInstrumentHint?: string
  platformCategory?: string
  orderId?: string
  raw: Record<string, string>
}
```

### LedgerEntry

最终入账的复式分录。一条导入流水可以生成一条或多条分录，多条导入流水也可以合并成一条真实事件。

```ts
interface LedgerEntry {
  id: string
  date: string
  ownerId?: string
  householdScope: 'member' | 'household'
  payee: string
  narration: string
  direction: 'expense' | 'income' | 'transfer' | 'asset_change' | 'liability_change'
  categoryId?: string
  sourceTransactionIds: string[]
  postings: Posting[]
  status: 'draft' | 'posted' | 'ignored'
}

interface Posting {
  accountId: string
  side: 'debit' | 'credit'
  amount: number
  currency: string
}
```

复式约束：

```ts
sum(debit postings) === sum(credit postings)
```

常见模板：

| 业务 | Debit | Credit |
| --- | --- | --- |
| 储蓄卡消费 | Expense category account | Bank asset account |
| 信用卡消费 | Expense category account | Credit card liability account |
| 工资到账 | Bank asset account | Income category account |
| 还信用卡 | Credit card liability account | Bank asset account |
| 平台余额提现 | Bank asset account | Platform balance asset account |
| 内部转账 | Destination asset account | Source asset account |

这里的 category account 可以是内部虚拟账户，不需要暴露给用户。

## 导入流水线

### 1. Stage Files

用户上传多个文件，并为每个文件确认成员。现有 `src/app/upload/page.tsx` 的多文件 staging 可以保留。

输出：

- 文件列表
- 成员归属
- 来源识别

### 2. Parse

复用现有 parser：

- `src/lib/parsers/alipay.ts`
- `src/lib/parsers/wechat.ts`
- `src/lib/parsers/cmb.ts`

但输出从 `Transaction` 迁移为 `ImportedTransaction`。parser 不再填最终 `creditAccount`、`debitAccount`。

### 3. Discover

新增 `discovery-engine`，在不调用 LLM 的情况下先做确定性发现：

- 发现支付工具：支付宝余额、微信零钱、银行卡尾号、信用卡尾号。
- 发现高频商户。
- 发现可能的退款。
- 发现可能的内部转账。
- 发现跨来源重复流水。
- 发现未知账户、未知分类、未知成员上下文。

### 4. Deduplicate

复用并增强 `src/lib/engine/duplicate-detector.ts`。

去重目标不是删除数据，而是识别“同一真实事件的多份账单记录”。

```ts
interface TransactionCluster {
  id: string
  importedTransactionIds: string[]
  canonicalTransactionId: string
  duplicatePolicy: 'keep_bank' | 'keep_payment_platform' | 'manual'
  confidence: 'high' | 'medium' | 'low'
  reasons: string[]
}
```

优先级建议：

1. 银行流水适合确认资产账户真实变动。
2. 支付平台流水适合提供商户、商品、分类语义。
3. 如果银行和平台同时存在，应合并成一个真实事件，而不是简单丢弃一边的信息。

示例：

- 微信支付 35 元：商户=麦当劳，支付方式=招商银行 1526
- 招行支出 35 元：摘要=财付通支付

应合并为一笔支出：

- 金额来自两者一致校验
- 商户和描述优先用微信
- 资金账户用招行 1526
- sourceTransactionIds 保留两条

### 5. Suggest

新增 `advisor`，由规则 + LLM 共同产出建议。

```ts
interface ImportSuggestion {
  id: string
  kind:
    | 'create_financial_account'
    | 'map_payment_instrument'
    | 'create_category'
    | 'classify_cluster'
    | 'create_rule'
    | 'mark_transfer'
    | 'mark_duplicate'
    | 'ignore'
  confidence: 'high' | 'medium' | 'low'
  title: string
  reason: string
  affectedIds: string[]
  proposedChange: unknown
  status: 'pending' | 'accepted' | 'rejected' | 'edited'
}
```

LLM 的职责：

- 根据商户、商品、平台分类建议四层分类。
- 对低置信度项发问。
- 建议新分类和新映射规则。
- 解释为什么这么归类。

LLM 不直接修改正式账本。用户接受建议后，由确定性代码生成账户、规则和分录。

### 6. Review

导入审阅页按“问题”组织，而不是按流水逐条折磨用户。

推荐顺序：

1. 识别到的账户：确认新账户、合并到已有账户、忽略。
2. 重复与合并：确认跨来源重复、选择保留信息来源。
3. 分类建议：按商户/模式聚合批量确认。
4. 异常项：低置信度、金额不平、疑似转账、疑似退款。
5. 入账预览：显示最终会生成多少条 LedgerEntry。

### 7. Post

用户确认后：

- 创建新 FinancialAccount。
- 创建新 Category。
- 创建或更新规则。
- 将 clusters 转成 LedgerEntry。
- 保存 ImportedTransaction 原始记录，方便追溯。

## 预算管控视图

预算应按方向展开，而不是只按 Expenses 汇总。

```ts
interface Budget {
  id: string
  period: 'monthly' | 'quarterly' | 'yearly'
  ownerScope: 'shawn' | 'fancy' | 'household'
  categoryId: string
  amount: number
  direction: 'expense' | 'income' | 'asset_change' | 'liability_change'
}
```

核心视图：

- 日常支出预算：餐饮、交通、购物、订阅。
- 旅行预算：按 trip/context 归集。
- 收入达成：工资、奖金、投资收益。
- 负债变化：信用卡消费、还款、分期。
- 资产变化：储蓄、理财买入、理财赎回。

预算口径只统计 `LedgerEntry`，不直接统计原始账单。这样微信、支付宝、银行重复导入也不会虚高。

## 规则体系

现有 `AccountRule` 可以演进为三类规则：

### InstrumentRule

把账单里的支付方式映射到资金账户。

```ts
interface InstrumentRule {
  id: string
  ownerId?: string
  source?: string
  match: ConditionGroup
  financialAccountId: string
  priority: number
  enabled: boolean
}
```

### CategoryRule

把交易语义映射到四层分类。

```ts
interface CategoryRule {
  id: string
  ownerId?: string
  contextId?: string
  match: ConditionGroup
  categoryId: string
  priority: number
  enabled: boolean
}
```

### TreatmentRule

处理跳过、合并、退款、内部转账、统计排除。

```ts
interface TreatmentRule {
  id: string
  match: ConditionGroup
  treatment: 'normal' | 'ignore' | 'transfer' | 'refund' | 'duplicate' | 'exclude_from_budget'
  priority: number
  enabled: boolean
}
```

规则应主要由审阅确认动作生成。规则页面是高级编辑器，不是新手入口。

## UI 信息架构

### 导入

第一屏就是工作台：

- 左侧：文件和成员。
- 中间：导入进度和待确认事项。
- 右侧：本次导入影响摘要。

不要让用户先去设置账户和规则。

### 导入审阅

用任务队列呈现：

- 待确认账户 3 个
- 疑似重复 18 组
- 分类建议 42 笔，聚合成 9 组
- 异常 4 笔

用户处理的是“决策”，不是表格填空。

### 交易流水

默认看最终 LedgerEntry。

支持展开看到：

- 来自哪些原始账单。
- 哪条规则命中。
- 哪个建议被采纳。
- 分录借贷明细。

### 预算

按方向组织：

- 支出控制
- 收入跟踪
- 转账与还款
- 资产变化
- 负债变化

### 资产负债

初期可以只预留：

- 账户余额手动录入。
- 月末快照。
- 净资产趋势。

后续再接银行余额或证券资产。

## 复用现有模块

可以直接保留：

- `src/lib/parsers/*`：改输出类型即可。
- `src/lib/engine/duplicate-detector.ts`：升级为 cluster 级去重。
- `src/lib/engine/skip-strategy.ts`：迁移成 treatment。
- `src/lib/engine/rule-engine.ts`：拆成 instrument/category/treatment 三个 resolver。
- `src/lib/ai/classifier.ts`：改成 import advisor。
- `src/app/upload/page.tsx`：保留多文件上传和成员选择，重做审阅体验。
- `src/lib/storage/json-store.ts`：短期继续 JSON，新增 import sessions、ledger entries、categories、financial accounts。

应移除或弱化：

- Beancount generator 作为核心出口。
- 让用户直接选择 credit/debit account 的主流程。
- 新手先配置 AccountRule 的流程。

## 推荐迁移路径

### Phase 1：模型分层

- 新增 `FinancialAccount`、`Category`、`ImportedTransaction`、`LedgerEntry`。
- 保留旧 `Transaction`，做兼容转换。
- 新增 JSON store 文件。

### Phase 2：导入会话

- 新增 `ImportSession`。
- 上传后先保存草稿，不直接进入正式 transactions。
- parser 输出进入 session。

### Phase 3：发现与建议

- 新增 discovery engine。
- LLM 从 classify 改成 advisor。
- 建议账户、分类、规则，而不是只填借贷账户。

### Phase 4：审阅页

- 账户确认。
- 重复确认。
- 分类聚合确认。
- 异常处理。
- 入账预览。

### Phase 5：正式账本

- 生成 LedgerEntry。
- 所有预算和统计改读 LedgerEntry。
- 原始 ImportedTransaction 只作追溯和重新处理。

### Phase 6：预算与资产负债

- 按方向做预算页。
- 加账户余额快照。
- 加净资产视图。

## 最小可行版本

MVP 不需要一次做完所有会计能力。建议先实现：

1. 双成员多文件导入。
2. 账户发现和确认。
3. 跨微信、支付宝、银行去重聚合。
4. 四层分类建议和批量确认。
5. 生成复式 LedgerEntry。
6. 支出预算视图按最终 LedgerEntry 统计。

这六点做完，系统就已经能解决当前四个痛点的主干问题。
