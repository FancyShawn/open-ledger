import {
  BadgeCheck,
  FileText,
  Layers3,
  ReceiptText,
  Search,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AppSurface,
  MetricCard,
  PageHeader,
  SectionCard,
} from "@/components/ledger/page-kit";
import { formatCurrency, ledgerEntries } from "@/lib/ledger/demo-data";
import type { LedgerEntry } from "@/lib/ledger/types";

export default function LedgerPage() {
  const totalExpense = ledgerEntries
    .filter((entry) => entry.direction === "expense")
    .reduce((sum, entry) => sum + entry.amount, 0);
  const traceable = ledgerEntries.filter((entry) => entry.sources.length > 1).length;

  return (
    <AppSurface>
      <PageHeader
        eyebrow="Ledger"
        title="复式流水"
        description="这里展示最终入账事件，而不是原始账单行。每条事件都能展开看到来源账单、预算影响和借贷分录。"
      />

      <section className="grid gap-3 sm:grid-cols-3">
        <MetricCard icon={FileText} label="入账事件" value={`${ledgerEntries.length}`} detail="本月已确认" />
        <MetricCard icon={Layers3} label="支出口径" value={formatCurrency(totalExpense)} detail="已去重后的预算口径" tone="emerald" />
        <MetricCard icon={ReceiptText} label="多源合并" value={`${traceable} 条`} detail="保留原始账单追溯" tone="violet" />
      </section>

      <SectionCard title="账本事件" description="未来这里会支持搜索、筛选、展开、重新归类和查看规则来源。">
        <div className="mb-4 flex flex-wrap gap-2">
          <Button variant="outline" size="sm">
            <Search className="mr-2 h-4 w-4" />
            搜索流水
          </Button>
          <Button variant="outline" size="sm">只看影响预算</Button>
          <Button variant="outline" size="sm">只看多源合并</Button>
        </div>
        <div className="divide-y rounded-lg border">
          {ledgerEntries.map((entry) => (
            <LedgerEntryRow key={entry.id} entry={entry} />
          ))}
        </div>
      </SectionCard>
    </AppSurface>
  );
}

function LedgerEntryRow({ entry }: { entry: LedgerEntry }) {
  const tone =
    entry.direction === "income"
      ? "text-rose-700"
      : entry.direction === "transfer"
        ? "text-sky-700"
        : "text-emerald-700";

  return (
    <div className="grid gap-3 p-4 lg:grid-cols-[108px_1fr_160px_260px] lg:items-center">
      <div>
        <div className="text-sm font-medium text-slate-700">{entry.date.slice(5)}</div>
        <div className="mt-1 text-xs text-muted-foreground">{entry.owner}</div>
      </div>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{entry.payee}</span>
          <Badge variant="secondary">{entry.budgetImpact}</Badge>
          {entry.sources.map((source) => (
            <Badge key={source} variant="outline">{source}</Badge>
          ))}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{entry.categoryPath}</p>
      </div>
      <div className={`text-lg font-semibold tabular-nums ${tone}`}>
        {formatCurrency(entry.amount)}
      </div>
      <div className="space-y-1 rounded-md bg-slate-50 p-2 font-mono text-xs text-slate-600">
        {entry.postings.map((posting) => (
          <div key={`${posting.side}-${posting.account}`} className="flex justify-between gap-3">
            <span>{posting.side} {posting.account}</span>
            <span>{posting.amount.toFixed(2)}</span>
          </div>
        ))}
        <div className="flex items-center gap-1.5 pt-1 font-sans text-emerald-700">
          <BadgeCheck className="h-3.5 w-3.5" />
          借贷平衡
        </div>
      </div>
    </div>
  );
}
