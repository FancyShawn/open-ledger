import {
  BadgeCheck,
  CircleDollarSign,
  CreditCard,
  Landmark,
  Plus,
  WalletCards,
} from "lucide-react";
import type { ComponentType } from "react";

import { Badge } from "@/components/ui/badge";
import {
  AppSurface,
  MetricCard,
  PageHeader,
  SectionCard,
} from "@/components/ledger/page-kit";
import { financialAccounts, formatCurrency } from "@/lib/ledger/demo-data";
import type { FinancialAccount } from "@/lib/ledger/types";

const accountIcons: Record<FinancialAccount["kind"], ComponentType<{ className?: string }>> = {
  银行卡: Landmark,
  平台余额: WalletCards,
  信用卡: CreditCard,
  现金: CircleDollarSign,
  贷款: CreditCard,
};

export default function AccountsPage() {
  const assets = financialAccounts
    .filter((account) => account.balance > 0)
    .reduce((sum, account) => sum + account.balance, 0);
  const liabilities = Math.abs(
    financialAccounts
      .filter((account) => account.balance < 0)
      .reduce((sum, account) => sum + account.balance, 0),
  );

  return (
    <AppSurface>
      <PageHeader
        eyebrow="Accounts"
        title="账户资产"
        description="用户看到的是银行卡、平台余额、信用卡和贷款；系统内部再把它们转换成复式分录里的资金账户。"
        action={{ label: "新增账户", href: "/import", icon: Plus }}
      />

      <section className="grid gap-3 sm:grid-cols-3">
        <MetricCard icon={Landmark} label="资产账户" value={formatCurrency(assets)} detail="银行卡 + 平台余额" tone="emerald" />
        <MetricCard icon={CreditCard} label="负债账户" value={formatCurrency(liabilities)} detail="信用卡 + 贷款" tone="rose" />
        <MetricCard icon={BadgeCheck} label="映射规则" value="46 条" detail="由导入审阅自动生成" tone="sky" />
      </section>

      <SectionCard title="资金账户" description="后续导入发现的新支付工具，会先在审阅页确认，再进入这里。">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {financialAccounts.map((account) => (
            <AccountCard key={account.id} account={account} />
          ))}
        </div>
      </SectionCard>
    </AppSurface>
  );
}

function AccountCard({ account }: { account: FinancialAccount }) {
  const Icon = accountIcons[account.kind];
  const negative = account.balance < 0;

  return (
    <div className="rounded-lg border bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-slate-100">
          <Icon className="h-5 w-5 text-slate-700" />
        </div>
        <Badge variant="outline">{account.owner}</Badge>
      </div>
      <div className="mt-4">
        <div className="font-medium">{account.name}</div>
        <div className="mt-1 text-sm text-muted-foreground">{account.kind}</div>
      </div>
      <div className={negative ? "mt-5 text-2xl font-semibold tabular-nums text-rose-700" : "mt-5 text-2xl font-semibold tabular-nums text-slate-950"}>
        {formatCurrency(account.balance)}
      </div>
      <div className="mt-4 flex items-center gap-1.5 text-sm text-emerald-700">
        <BadgeCheck className="h-4 w-4" />
        {account.mappedRules} 条映射规则
      </div>
    </div>
  );
}
