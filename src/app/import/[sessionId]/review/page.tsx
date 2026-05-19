"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  Layers3,
  Link2,
  Loader2,
  ReceiptText,
  Save,
  SkipForward,
  WalletCards,
} from "lucide-react";
import { toast } from "sonner";

import { AISetupCard } from "@/components/ledger/ai-setup-card";
import { AppSurface, PageHeader, ProgressBar } from "@/components/ledger/page-kit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useStore } from "@/lib/store";
import type { Account, Transaction } from "@/types";

type StepId = "accounts" | "duplicates" | "categories" | "exceptions" | "preview";

interface AccountCandidate {
  id: string;
  paymentMethod: string;
  ownerId: string;
  ownerName: string;
  source: string;
  txCount: number;
  suggestedName: string;
  suggestedPath: string;
  txIds: string[];
  existingAccount?: Account;
}

interface DuplicateGroup {
  id: string;
  amount: number;
  date: string;
  txs: Transaction[];
}

interface CategoryGroup {
  id: string;
  label: string;
  count: number;
  amount: number;
  suggestedPath: string;
  accountPath: string;
  direction: Transaction["direction"];
  txIds: string[];
}

const steps: { id: StepId; label: string; description: string; icon: typeof WalletCards }[] = [
  {
    id: "accounts",
    label: "账户确认",
    description: "先确保支付工具都有资金账户。",
    icon: WalletCards,
  },
  {
    id: "duplicates",
    label: "重复合并",
    description: "把多份账单里的同一事件合并。",
    icon: Link2,
  },
  {
    id: "categories",
    label: "分类规则",
    description: "确认未映射交易的归类规则。",
    icon: Layers3,
  },
  {
    id: "exceptions",
    label: "异常处理",
    description: "只处理真正需要人的问题。",
    icon: AlertCircle,
  },
  {
    id: "preview",
    label: "入账预览",
    description: "确认生成账本事件和规则。",
    icon: ReceiptText,
  },
];

const demoTransactions: Transaction[] = [
  {
    id: "demo-1",
    source: "wechat",
    date: "2026-05-18 12:30:00",
    direction: "expense",
    amount: 35,
    counterparty: "麦当劳",
    description: "午餐",
    paymentMethod: "招商银行储蓄卡(1526)",
    status: "交易成功",
    platformCategory: "餐饮美食",
    memberId: "shawn",
  },
  {
    id: "demo-2",
    source: "cmb",
    date: "2026-05-18 12:31:00",
    direction: "expense",
    amount: 35,
    counterparty: "财付通支付",
    description: "微信支付",
    paymentMethod: "招商银行储蓄卡(1526)",
    status: "成功",
    platformCategory: "快捷支付",
    memberId: "shawn",
  },
  {
    id: "demo-3",
    source: "alipay",
    date: "2026-05-19 09:20:00",
    direction: "expense",
    amount: 18,
    counterparty: "瑞幸咖啡",
    description: "拿铁",
    paymentMethod: "支付宝余额",
    status: "交易成功",
    platformCategory: "餐饮美食",
    memberId: "fancy",
  },
];

export default function ImportReviewPage() {
  const router = useRouter();
  const {
    draftTransactions,
    setDraftTransactions,
    addTransactions,
    clearDraftTransactions,
    members,
  } = useStore();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [step, setStep] = useState<StepId>("accounts");
  const [accountDone, setAccountDone] = useState<Record<string, string>>({});
  const [duplicateDone, setDuplicateDone] = useState<Record<string, "merged" | "separate">>({});
  const [categoryDone, setCategoryDone] = useState<Record<string, string>>({});
  const [selectedExistingAccount, setSelectedExistingAccount] = useState("");
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [applyingCategory, setApplyingCategory] = useState(false);
  const [filteredExceptionIds, setFilteredExceptionIds] = useState<Record<string, boolean>>({});

  const transactions = draftTransactions.length > 0 ? draftTransactions : demoTransactions;
  const hasRealImport = draftTransactions.length > 0;

  useEffect(() => {
    fetch("/api/accounts")
      .then((res) => res.json())
      .then((data: Account[]) => setAccounts(data))
      .catch(() => setAccounts([]));
  }, []);

  const accountCandidates = useMemo(
    () => buildAccountCandidates(transactions, accounts, members),
    [transactions, accounts, members],
  );
  const duplicateGroups = useMemo(() => buildDuplicateGroups(transactions), [transactions]);
  const categoryGroups = useMemo(() => buildCategoryGroups(transactions), [transactions]);
  const exceptionTransactions = useMemo(
    () => transactions.filter((tx) => tx.skipReason || !tx.paymentMethod || !tx.counterparty),
    [transactions],
  );

  const currentAccount = accountCandidates.find((candidate) => !accountDone[candidate.id]);
  const currentDuplicate = duplicateGroups.find((group) => !duplicateDone[group.id]);
  const currentCategory = categoryGroups.find((group) => !categoryDone[group.id]);
  const currentStepIndex = steps.findIndex((item) => item.id === step);

  const summary = {
    raw: transactions.length,
    accounts: accountCandidates.length,
    accountsDone: Object.keys(accountDone).length,
    duplicates: duplicateGroups.length,
    duplicatesDone: Object.keys(duplicateDone).length,
    categories: categoryGroups.length,
    categoriesDone: Object.keys(categoryDone).length,
    exceptions: exceptionTransactions.length,
  };

  async function createSuggestedAccount(candidate: AccountCandidate) {
    if (candidate.existingAccount) {
      await applyAccountConfirmation(candidate, candidate.existingAccount);
      toast.success("已确认已有账户");
      return;
    }

    setCreatingAccount(true);
    try {
      const res = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "Assets",
          name: candidate.suggestedName,
          path: candidate.suggestedPath,
          currency: "CNY",
        }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.error || "创建账户失败");
      }
      const created = (await res.json()) as Account;
      setAccounts((prev) => [...prev, created]);
      await applyAccountConfirmation(candidate, created);
      toast.success(`已创建 ${created.name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "创建账户失败");
    } finally {
      setCreatingAccount(false);
    }
  }

  function confirmExistingAccount(candidate: AccountCandidate) {
    void confirmExistingAccountAsync(candidate);
  }

  async function confirmExistingAccountAsync(candidate: AccountCandidate) {
    if (!selectedExistingAccount) {
      toast.error("请选择已有账户");
      return;
    }
    const account = accounts.find((item) => item.path === selectedExistingAccount);
    if (!account) {
      toast.error("账户不存在");
      return;
    }
    await applyAccountConfirmation(candidate, account);
    setSelectedExistingAccount("");
    toast.success("已关联已有账户");
  }

  async function applyAccountConfirmation(candidate: AccountCandidate, account: Account) {
    if (hasRealImport) {
      setDraftTransactions((prev) =>
        prev.map((tx) => {
          if (!candidate.txIds.includes(tx.id)) return tx;
          if (tx.direction === "expense") {
            return { ...tx, creditAccount: account.path };
          }
          return { ...tx, debitAccount: account.path };
        }),
      );
    }

    await createAccountMappingRules(candidate, account);
    setAccountDone((prev) => ({ ...prev, [candidate.id]: account.path }));
  }

  function goNext() {
    const next = steps[currentStepIndex + 1];
    if (next) setStep(next.id);
  }

  function saveImport() {
    if (!hasRealImport) {
      toast.info("当前是演示数据。上传真实账单后可以保存入账。");
      return;
    }

    const active = draftTransactions.filter((tx) => !tx.skipReason);
    addTransactions(active);
    clearDraftTransactions();
    toast.success(`已保存 ${active.length} 条流水`);
    router.push("/ledger");
  }

  return (
    <AppSurface>
      <PageHeader
        eyebrow="Import Review"
        title="导入审阅"
        description="一次只处理一个阻塞点：先确认账户，再合并重复，再批量分类，最后预览入账。系统能自动处理的就不打扰你。"
      />

      <AISetupCard compact />

      <section className="grid gap-4 lg:grid-cols-[230px_1fr]">
        <aside className="rounded-lg border bg-white p-3 shadow-sm">
          <div className="space-y-1">
            {steps.map((item, index) => {
              const Icon = item.icon;
              const active = item.id === step;
              const complete = index < currentStepIndex;
              return (
                <button
                  key={item.id}
                  className={`flex w-full gap-3 rounded-md p-3 text-left transition ${
                    active ? "bg-slate-950 text-white" : "hover:bg-slate-50"
                  }`}
                  onClick={() => setStep(item.id)}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                      active ? "bg-white/10" : complete ? "bg-emerald-50 text-emerald-700" : "bg-slate-100"
                    }`}
                  >
                    {complete ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                  </div>
                  <div>
                    <div className="font-medium">{item.label}</div>
                    <div className={`mt-1 text-xs leading-5 ${active ? "text-slate-300" : "text-muted-foreground"}`}>
                      {item.description}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        <main className="rounded-lg border bg-white p-5 shadow-sm">
          <ImportSummaryStrip summary={summary} />

          {step === "accounts" ? (
            <AccountStep
              candidate={currentAccount}
              total={accountCandidates.length}
              done={summary.accountsDone}
              accounts={accounts}
              selectedExistingAccount={selectedExistingAccount}
              onSelectExisting={setSelectedExistingAccount}
              onCreate={createSuggestedAccount}
              onUseExisting={confirmExistingAccount}
              onSkip={(candidate) =>
                setAccountDone((prev) => ({ ...prev, [candidate.id]: "skipped" }))
              }
              creating={creatingAccount}
              onNext={goNext}
            />
          ) : null}

          {step === "duplicates" ? (
            <DuplicateStep
              group={currentDuplicate}
              total={duplicateGroups.length}
              done={summary.duplicatesDone}
              onResolve={applyDuplicateResolution}
              onNext={goNext}
            />
          ) : null}

          {step === "categories" ? (
            <CategoryStep
              group={currentCategory}
              total={categoryGroups.length}
              done={summary.categoriesDone}
              onConfirm={applyCategoryConfirmation}
              applying={applyingCategory}
              onNext={goNext}
            />
          ) : null}

          {step === "exceptions" ? (
            <ExceptionStep
              transactions={exceptionTransactions}
              filteredIds={filteredExceptionIds}
              onFilter={(tx) => void applyExceptionFilter(tx)}
              onNext={goNext}
            />
          ) : null}

          {step === "preview" ? (
            <PreviewStep
              summary={summary}
              transactions={transactions}
              hasRealImport={hasRealImport}
              onBack={() => setStep("categories")}
              onSave={saveImport}
            />
          ) : null}
        </main>
      </section>
    </AppSurface>
  );

  async function applyCategoryConfirmation(group: CategoryGroup) {
    setApplyingCategory(true);
    try {
      const account = await ensureCategoryAccount(group);

      if (hasRealImport) {
        setDraftTransactions((prev) =>
          prev.map((tx) => {
            if (!group.txIds.includes(tx.id)) return tx;
            if (tx.direction === "income") {
              return { ...tx, creditAccount: account.path };
            }
            return { ...tx, debitAccount: account.path };
          }),
        );
      }

      await createCategoryRule(group, account);
      setCategoryDone((prev) => ({ ...prev, [group.id]: account.path }));
      toast.success("已应用分类并创建映射规则");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "应用分类失败");
    } finally {
      setApplyingCategory(false);
    }
  }

  function applyDuplicateResolution(group: DuplicateGroup, result: "merged" | "separate") {
    if (result === "merged" && hasRealImport) {
      const keep = chooseCanonicalTransaction(group.txs);
      setDraftTransactions((prev) =>
        prev.map((tx) => {
          if (!group.txs.some((item) => item.id === tx.id)) return tx;
          if (tx.id === keep.id) return tx;
          return {
            ...tx,
            duplicateOf: keep.id,
            skipReason: "重复交易",
          };
        }),
      );
    }

    setDuplicateDone((prev) => ({ ...prev, [group.id]: result }));
    toast.success(result === "merged" ? "已标记重复并保留追溯" : "已保留为独立流水");
  }

  async function applyExceptionFilter(tx: Transaction) {
    if (hasRealImport) {
      setDraftTransactions((prev) =>
        prev.map((item) =>
          item.id === tx.id
            ? { ...item, skipReason: item.skipReason || "导入审阅过滤" }
            : item,
        ),
      );
    }
    await createSkipRuleForException(tx);
    setFilteredExceptionIds((prev) => ({ ...prev, [tx.id]: true }));
    toast.success("已过滤异常流水");
  }

  async function ensureCategoryAccount(group: CategoryGroup): Promise<Account> {
    const existing = accounts.find((account) => account.path === group.accountPath);
    if (existing) return existing;

    const type = group.direction === "income" ? "Income" : "Expenses";
    const res = await fetch("/api/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type,
        name: group.suggestedPath.split(" / ").slice(-1)[0] || group.label,
        path: group.accountPath,
        currency: "CNY",
      }),
    });

    if (!res.ok) {
      const error = await res.json().catch(() => ({}));
      throw new Error(error.error || "创建分类账户失败");
    }

    const account = (await res.json()) as Account;
    setAccounts((prev) => [...prev, account]);
    return account;
  }
}

function AccountStep({
  candidate,
  total,
  done,
  accounts,
  selectedExistingAccount,
  onSelectExisting,
  onCreate,
  onUseExisting,
  onSkip,
  creating,
  onNext,
}: {
  candidate?: AccountCandidate;
  total: number;
  done: number;
  accounts: Account[];
  selectedExistingAccount: string;
  onSelectExisting: (value: string) => void;
  onCreate: (candidate: AccountCandidate) => void;
  onUseExisting: (candidate: AccountCandidate) => void;
  onSkip: (candidate: AccountCandidate) => void;
  creating: boolean;
  onNext: () => void;
}) {
  if (!candidate) {
    return (
      <DonePanel
        icon={WalletCards}
        title="账户都确认好了"
        detail={total === 0 ? "没有识别到需要确认的支付工具。" : `已处理 ${done} 个账户候选。`}
        actionLabel="继续处理重复"
        onAction={onNext}
      />
    );
  }

  return (
    <div>
      <StepHeading label="账户确认" done={done} total={total} />
      <div className="mt-5 rounded-lg border p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Badge variant="secondary">{candidate.ownerName}</Badge>
            <h2 className="mt-3 text-xl font-semibold">{candidate.paymentMethod}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              在 {candidate.txCount} 笔流水中出现，来源：{candidate.source}。请确认它对应哪个资金账户。
            </p>
          </div>
          {candidate.existingAccount ? (
            <Badge className="bg-emerald-600">已存在</Badge>
          ) : (
            <Badge variant="outline">待新增</Badge>
          )}
        </div>

        <div className="mt-5 rounded-md bg-slate-50 p-4">
          <div className="text-sm text-muted-foreground">推荐方案</div>
          <div className="mt-2 font-medium">{candidate.suggestedName}</div>
          <div className="mt-1 font-mono text-xs text-slate-500">{candidate.suggestedPath}</div>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-[1fr_auto]">
          <Select value={selectedExistingAccount} onValueChange={onSelectExisting}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="或者选择已有账户" />
            </SelectTrigger>
            <SelectContent>
              {accounts.map((account) => (
                <SelectItem key={account.id} value={account.path}>
                  {account.name} · {account.path}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={() => onUseExisting(candidate)}>
            使用已有账户
          </Button>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={() => onCreate(candidate)} disabled={creating}>
            {creating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
            {candidate.existingAccount ? "确认此账户" : "创建并确认"}
          </Button>
          <Button variant="ghost" onClick={() => onSkip(candidate)}>
            <SkipForward className="mr-2 h-4 w-4" />
            先跳过
          </Button>
        </div>
      </div>
    </div>
  );
}

function DuplicateStep({
  group,
  total,
  done,
  onResolve,
  onNext,
}: {
  group?: DuplicateGroup;
  total: number;
  done: number;
  onResolve: (group: DuplicateGroup, result: "merged" | "separate") => void;
  onNext: () => void;
}) {
  if (!group) {
    return (
      <DonePanel
        icon={Link2}
        title="重复处理完成"
        detail={total === 0 ? "没有发现明显重复候选。" : `已处理 ${done} 组重复候选。`}
        actionLabel="继续确认分类"
        onAction={onNext}
      />
    );
  }

  return (
    <div>
      <StepHeading label="重复合并" done={done} total={total} />
      <div className="mt-5 rounded-lg border p-5">
        <h2 className="text-xl font-semibold">这几条可能是同一笔真实消费</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          金额 ¥{group.amount.toFixed(2)}，日期 {group.date}。建议合并为一个账本事件，保留所有原始流水追溯。
        </p>
        <div className="mt-5 space-y-3">
          {group.txs.map((tx) => (
            <TransactionMini key={tx.id} tx={tx} />
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={() => onResolve(group, "merged")}>
            <Link2 className="mr-2 h-4 w-4" />
            确认合并
          </Button>
          <Button variant="outline" onClick={() => onResolve(group, "separate")}>
            不是同一笔
          </Button>
        </div>
      </div>
    </div>
  );
}

function CategoryStep({
  group,
  total,
  done,
  onConfirm,
  applying,
  onNext,
}: {
  group?: CategoryGroup;
  total: number;
  done: number;
  onConfirm: (group: CategoryGroup) => void;
  applying: boolean;
  onNext: () => void;
}) {
  if (!group) {
    return (
      <DonePanel
        icon={Layers3}
        title="分类确认完成"
        detail={total === 0 ? "没有待确认的平台分类。" : `已确认 ${done} 组分类建议。`}
        actionLabel="继续处理异常"
        onAction={onNext}
      />
    );
  }

  return (
    <div>
      <StepHeading label="分类规则" done={done} total={total} />
      <div className="mt-5 rounded-lg border p-5">
        <Badge variant="outline">未匹配到分类规则</Badge>
        <h2 className="mt-3 text-xl font-semibold">{group.label}</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          这组交易还没有稳定映射。你可以接受推荐规则，也可以改到其他分类；确认后，本次导入会应用分类，之后相似交易也会自动归类。
        </p>

        <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_1fr]">
          <div className="rounded-md bg-slate-50 p-4">
            <div className="text-sm font-medium">这组交易</div>
            <div className="mt-3 grid gap-2 text-sm text-slate-600">
              <div className="flex justify-between">
                <span>笔数</span>
                <span className="font-medium text-slate-900">{group.count} 笔</span>
              </div>
              <div className="flex justify-between">
                <span>合计</span>
                <span className="font-medium text-slate-900">¥{group.amount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span>平台分类</span>
                <span className="text-right font-medium text-slate-900">{group.label}</span>
              </div>
            </div>
          </div>

          <div className="rounded-md bg-emerald-50 p-4 text-emerald-950">
            <div className="text-sm font-medium">推荐分类</div>
            <div className="mt-3 text-base font-semibold">{group.suggestedPath}</div>
            <div className="mt-2 text-sm text-emerald-800">会影响对应支出/收入预算口径</div>
          </div>
        </div>

        <div className="mt-4 rounded-md border p-4">
          <div className="text-sm font-medium">将创建的规则</div>
          <div className="mt-3 space-y-2 text-sm text-slate-600">
            <div>
              当 <span className="font-medium text-slate-950">平台分类等于 {group.label}</span>
            </div>
            <div>
              或 <span className="font-medium text-slate-950">交易对方包含 {group.label}</span>
            </div>
            <div>
              自动归入 <span className="font-medium text-slate-950">{group.suggestedPath}</span>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={() => onConfirm(group)} disabled={applying}>
            {applying ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
            创建规则并应用
          </Button>
          <Button variant="outline">改到其他分类</Button>
          <Button variant="ghost">仅本次应用</Button>
        </div>
      </div>
    </div>
  );
}

function ExceptionStep({
  transactions,
  filteredIds,
  onFilter,
  onNext,
}: {
  transactions: Transaction[];
  filteredIds: Record<string, boolean>;
  onFilter: (tx: Transaction) => void;
  onNext: () => void;
}) {
  return (
    <div>
      <StepHeading label="异常处理" done={transactions.length} total={transactions.length} />
      {transactions.length === 0 ? (
        <DonePanel
          icon={AlertCircle}
          title="没有必须处理的异常"
          detail="低置信度项目会在之后接入 LLM 后继续增强。"
          actionLabel="查看入账预览"
          onAction={onNext}
        />
      ) : (
        <div className="mt-5 divide-y rounded-lg border">
          {transactions.slice(0, 8).map((tx) => (
            <div key={tx.id} className="grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
              <TransactionMini tx={tx} />
              <Button
                variant="outline"
                size="sm"
                disabled={filteredIds[tx.id]}
                onClick={() => onFilter(tx)}
              >
                {filteredIds[tx.id] ? "已过滤" : "过滤此项"}
              </Button>
            </div>
          ))}
          <div className="p-4">
            <Button onClick={onNext}>暂时接受并继续</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function PreviewStep({
  summary,
  transactions,
  hasRealImport,
  onBack,
  onSave,
}: {
  summary: {
    raw: number;
    accounts: number;
    accountsDone: number;
    duplicates: number;
    duplicatesDone: number;
    categories: number;
    categoriesDone: number;
    exceptions: number;
  };
  transactions: Transaction[];
  hasRealImport: boolean;
  onBack: () => void;
  onSave: () => void;
}) {
  const activeTransactions = transactions.filter((tx) => !tx.skipReason);
  const skippedTransactions = transactions.length - activeTransactions.length;

  return (
    <div>
      <StepHeading label="入账预览" done={summary.raw} total={summary.raw} />
      <div className="mt-5 rounded-lg border p-5">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-1 h-5 w-5 text-emerald-700" />
          <div>
            <h2 className="text-xl font-semibold">准备入账</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              将保存 {summary.raw} 条解析流水。当前阶段仍使用旧 Transaction 存储；下一步会转换为 LedgerEntry。
            </p>
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <PreviewMetric label="将入账" value={`${activeTransactions.length} 笔`} />
          <PreviewMetric label="跳过/重复" value={`${skippedTransactions} 笔`} />
          <PreviewMetric label="待补映射" value={`${activeTransactions.filter((tx) => !tx.creditAccount || !tx.debitAccount).length} 笔`} />
        </div>

        <div className="mt-5 overflow-hidden rounded-lg border">
          <div className="grid grid-cols-[96px_90px_1.2fr_110px_1fr_1fr_110px] gap-3 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-500">
            <div>日期</div>
            <div>成员</div>
            <div>交易</div>
            <div className="text-right">金额</div>
            <div>资金账户</div>
            <div>分类/对方账户</div>
            <div>状态</div>
          </div>
          <div className="max-h-[420px] divide-y overflow-auto">
            {transactions.map((tx) => (
              <PreviewTableRow key={tx.id} tx={tx} />
            ))}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={onSave}>
            <Save className="mr-2 h-4 w-4" />
            {hasRealImport ? "确认入账" : "演示完成"}
          </Button>
          <Button variant="outline" onClick={onBack}>
            <ChevronLeft className="mr-2 h-4 w-4" />
            返回分类
          </Button>
        </div>
      </div>
    </div>
  );
}

function PreviewTableRow({ tx }: { tx: Transaction }) {
  const skipped = Boolean(tx.skipReason);
  const missing = !tx.creditAccount || !tx.debitAccount;
  const moneyAccount = tx.direction === "income" ? tx.debitAccount : tx.creditAccount;
  const categoryAccount = tx.direction === "income" ? tx.creditAccount : tx.debitAccount;

  return (
    <div
      className={`grid min-w-[980px] grid-cols-[96px_90px_1.2fr_110px_1fr_1fr_110px] gap-3 px-4 py-3 text-sm ${
        skipped ? "bg-slate-50 text-slate-400" : "bg-white"
      }`}
    >
      <div className="text-slate-600">{tx.date?.slice(0, 10) || "-"}</div>
      <div>{tx.memberId || "未指定"}</div>
      <div className="min-w-0">
        <div className="truncate font-medium text-slate-900">{tx.counterparty || "未知交易对方"}</div>
        <div className="mt-1 truncate text-xs text-muted-foreground">
          {tx.description || tx.platformCategory || tx.paymentMethod || "无描述"}
        </div>
      </div>
      <div className={tx.direction === "income" ? "text-right font-semibold tabular-nums text-rose-700" : "text-right font-semibold tabular-nums text-emerald-700"}>
        ¥{tx.amount.toFixed(2)}
      </div>
      <div className="min-w-0 truncate font-mono text-xs text-slate-600">
        {moneyAccount || "待确认"}
      </div>
      <div className="min-w-0 truncate font-mono text-xs text-slate-600">
        {categoryAccount || "待分类"}
      </div>
      <div>
        {skipped ? (
          <Badge variant="secondary">{tx.skipReason}</Badge>
        ) : missing ? (
          <Badge variant="outline">待补</Badge>
        ) : (
          <Badge className="bg-emerald-600">可入账</Badge>
        )}
      </div>
    </div>
  );
}

function StepHeading({ label, done, total }: { label: string; done: number; total: number }) {
  const percent = total === 0 ? 100 : Math.round((done / total) * 100);
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{label}</h2>
        <Badge variant="secondary">
          {done}/{total}
        </Badge>
      </div>
      <div className="mt-3">
        <ProgressBar value={percent} tone="sky" />
      </div>
    </div>
  );
}

function DonePanel({
  icon: Icon,
  title,
  detail,
  actionLabel,
  onAction,
}: {
  icon: typeof WalletCards;
  title: string;
  detail: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="rounded-lg border p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-emerald-50 text-emerald-700">
        <Icon className="h-6 w-6" />
      </div>
      <h2 className="mt-4 text-xl font-semibold">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{detail}</p>
      <Button className="mt-5" onClick={onAction}>
        {actionLabel}
        <ArrowRight className="ml-2 h-4 w-4" />
      </Button>
    </div>
  );
}

function TransactionMini({ tx }: { tx: Transaction }) {
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{tx.counterparty || "未知交易对方"}</span>
          <Badge variant="secondary">{tx.source}</Badge>
          {tx.platformCategory ? <Badge variant="outline">{tx.platformCategory}</Badge> : null}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {tx.date?.slice(0, 10)} · {tx.description || tx.paymentMethod || "无描述"}
        </p>
      </div>
      <div className={tx.direction === "income" ? "font-semibold tabular-nums text-rose-700" : "font-semibold tabular-nums text-emerald-700"}>
        ¥{tx.amount.toFixed(2)}
      </div>
    </div>
  );
}

function ImportSummaryStrip({
  summary,
}: {
  summary: {
    raw: number;
    accounts: number;
    accountsDone: number;
    duplicates: number;
    duplicatesDone: number;
    categories: number;
    categoriesDone: number;
    exceptions: number;
  };
}) {
  return (
    <div className="mb-5 grid gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-4">
      <SummaryPill label="原始流水" value={`${summary.raw} 条`} />
      <SummaryPill label="账户" value={`${summary.accountsDone}/${summary.accounts}`} />
      <SummaryPill label="重复" value={`${summary.duplicatesDone}/${summary.duplicates}`} />
      <SummaryPill label="分类规则" value={`${summary.categoriesDone}/${summary.categories}`} />
    </div>
  );
}

function SummaryPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-white px-3 py-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 font-semibold">{value}</div>
    </div>
  );
}

function PreviewMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border bg-slate-50 p-3">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold">{value}</div>
    </div>
  );
}

function buildAccountCandidates(
  transactions: Transaction[],
  accounts: Account[],
  members: { id: string; name: string }[],
): AccountCandidate[] {
  const groups = new Map<string, Transaction[]>();

  for (const tx of transactions) {
    if (!tx.paymentMethod) continue;
    const owner = tx.memberId || "household";
    const key = `${owner}|${tx.paymentMethod}`;
    groups.set(key, [...(groups.get(key) || []), tx]);
  }

  return Array.from(groups.entries()).map(([key, txs]) => {
    const [ownerId, paymentMethod] = key.split("|");
    const ownerName =
      members.find((member) => member.id === ownerId)?.name ||
      (ownerId === "household" ? "家庭" : ownerId);
    const source = Array.from(new Set(txs.map((tx) => sourceLabel(tx.source)))).join(" + ");
    const suffix = extractAccountSuffix(paymentMethod);
    const suggestedName = `${ownerName} ${suffix}`;
    const suggestedPath = `Assets:${sanitizePathPart(ownerName)}:${sanitizePathPart(suffix)}`;
    const existingAccount = accounts.find(
      (account) =>
        account.path === suggestedPath ||
        account.name.includes(suffix) ||
        account.path.includes(sanitizePathPart(suffix)),
    );

    return {
      id: key,
      paymentMethod,
      ownerId,
      ownerName,
      source,
      txCount: txs.length,
      suggestedName,
      suggestedPath,
      txIds: txs.map((tx) => tx.id),
      existingAccount,
    };
  });
}

function buildDuplicateGroups(transactions: Transaction[]): DuplicateGroup[] {
  const groups = new Map<string, Transaction[]>();

  for (const tx of transactions) {
    const key = `${tx.date?.slice(0, 10)}|${tx.direction}|${tx.amount.toFixed(2)}`;
    groups.set(key, [...(groups.get(key) || []), tx]);
  }

  return Array.from(groups.entries())
    .filter(([, txs]) => txs.length > 1)
    .map(([key, txs]) => ({
      id: key,
      amount: txs[0].amount,
      date: txs[0].date?.slice(0, 10) || "-",
      txs,
    }));
}

function buildCategoryGroups(transactions: Transaction[]): CategoryGroup[] {
  const groups = new Map<string, Transaction[]>();

  for (const tx of transactions) {
    const label = tx.platformCategory || tx.counterparty || "未分类";
    groups.set(label, [...(groups.get(label) || []), tx]);
  }

  return Array.from(groups.entries()).map(([label, txs]) => ({
    id: label,
    label,
    count: txs.length,
    amount: txs.reduce((sum, tx) => sum + tx.amount, 0),
    suggestedPath: suggestCategoryPath(label, txs[0]),
    accountPath: categoryPathToAccountPath(suggestCategoryPath(label, txs[0]), txs[0].direction),
    direction: txs[0].direction,
    txIds: txs.map((tx) => tx.id),
  }));
}

function extractAccountSuffix(paymentMethod: string) {
  const card = paymentMethod.match(/(\d{4})/);
  if (paymentMethod.includes("招商") || paymentMethod.toLowerCase().includes("cmb")) {
    return card ? `招商银行储蓄卡 ${card[1]}` : "招商银行储蓄卡";
  }
  if (paymentMethod.includes("支付宝")) return "支付宝余额";
  if (paymentMethod.includes("微信")) return "微信零钱";
  if (paymentMethod.includes("余额")) return paymentMethod;
  return paymentMethod.replace(/[()（）]/g, " ").replace(/\s+/g, " ").trim();
}

function suggestCategoryPath(label: string, tx: Transaction) {
  const text = `${label} ${tx.counterparty} ${tx.description}`;
  if (/餐|咖啡|麦当劳|瑞幸|肯德基|外卖/.test(text)) return "支出 / 日常 / 餐饮 / 快餐饮品";
  if (/地铁|公交|打车|滴滴|交通/.test(text)) return "支出 / 日常 / 交通 / 通勤";
  if (/工资|薪/.test(text)) return "收入 / 主业 / 工资 / 月薪";
  if (tx.direction === "income") return "收入 / 其他 / 待细分 / 默认";
  return "支出 / 日常 / 待细分 / 默认";
}

function categoryPathToAccountPath(path: string, direction: Transaction["direction"]) {
  const parts = path.split(" / ").slice(1).map(sanitizePathPart).filter(Boolean);
  const root = direction === "income" ? "Income" : "Expenses";
  return [root, ...parts].join(":");
}

async function createAccountMappingRules(candidate: AccountCandidate, account: Account) {
  if (account.path === "skipped") return;
  const display = account.name || account.path;
  const rules = [
    {
      name: `${candidate.paymentMethod} -> 支付账户`,
      priority: 500,
      enabled: true,
      source: "user",
      member: candidate.ownerId === "household" ? undefined : candidate.ownerId,
      appliesTo: { transactionType: "expense", side: "credit" },
      match: {
        logic: "ALL",
        conditions: [{ field: "paymentMethod", operator: "equals", value: candidate.paymentMethod }],
      },
      account: account.path,
      accountDisplayName: display,
    },
    {
      name: `${candidate.paymentMethod} -> 到账账户`,
      priority: 500,
      enabled: true,
      source: "user",
      member: candidate.ownerId === "household" ? undefined : candidate.ownerId,
      appliesTo: { transactionType: "income", side: "debit" },
      match: {
        logic: "ALL",
        conditions: [{ field: "paymentMethod", operator: "equals", value: candidate.paymentMethod }],
      },
      account: account.path,
      accountDisplayName: display,
    },
  ];

  await postRules(rules);
}

async function createCategoryRule(group: CategoryGroup, account: Account) {
  const side = group.direction === "income" ? "credit" : "debit";
  const rule = {
    name: `${group.label} -> ${group.suggestedPath}`,
    priority: 420,
    enabled: true,
    source: "user",
    appliesTo: { transactionType: group.direction, side },
    match: {
      logic: "ANY",
      conditions: [
        { field: "platformCategory", operator: "equals", value: group.label },
        { field: "counterparty", operator: "contains", value: group.label },
      ],
    },
    account: account.path,
    accountDisplayName: account.name || group.suggestedPath,
  };

  await postRules([rule]);
}

async function postRules(rules: unknown[]) {
  const res = await fetch("/api/rules", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(rules),
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.error || "创建规则失败");
  }
}

async function createSkipRuleForException(tx: Transaction) {
  const conditions = [
    tx.counterparty
      ? { field: "counterparty", operator: "equals", value: tx.counterparty }
      : undefined,
    tx.status ? { field: "status", operator: "equals", value: tx.status } : undefined,
    { field: "amount", operator: "equals", value: tx.amount.toFixed(2) },
  ].filter(Boolean);

  const res = await fetch("/api/skip-rules", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: `导入过滤：${tx.counterparty || tx.description || tx.id}`,
      priority: 450,
      enabled: true,
      source: "user",
      member: tx.memberId,
      reason: tx.skipReason || "导入审阅过滤",
      match: {
        logic: "ALL",
        conditions,
      },
    }),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.error || "创建跳过规则失败");
  }
}

function chooseCanonicalTransaction(txs: Transaction[]) {
  const priority: Record<Transaction["source"], number> = {
    cmb: 3,
    alipay: 2,
    wechat: 1,
  };
  return [...txs].sort((a, b) => priority[b.source] - priority[a.source])[0];
}

function sanitizePathPart(value: string) {
  return value
    .replace(/[^\p{L}\p{N}]+/gu, ":")
    .replace(/^:+|:+$/g, "")
    .replace(/:{2,}/g, ":");
}

function sourceLabel(source: Transaction["source"]) {
  const map: Record<Transaction["source"], string> = {
    alipay: "支付宝",
    wechat: "微信",
    cmb: "招行",
  };
  return map[source] || source;
}
