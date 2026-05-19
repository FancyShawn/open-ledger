"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Plus,
  Upload,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AppSurface, ProgressBar } from "@/components/ledger/page-kit";
import {
  budgetLines,
  financialAccounts,
  formatCurrency,
  reviewTasks,
} from "@/lib/ledger/demo-data";
import type { BudgetLine, LedgerDirection } from "@/lib/ledger/types";

const currentYear = 2026;
const availableYears = [2026, 2025, 2024];

const yearlyBudgets: Record<number, BudgetLine[]> = {
  2026: budgetLines,
  2025: [
    {
      id: "2025-food",
      direction: "expense",
      name: "日常餐饮",
      ownerScope: "家庭",
      used: 35800,
      total: 48000,
      status: "ok",
    },
    {
      id: "2025-travel",
      direction: "expense",
      name: "年度旅行",
      ownerScope: "家庭",
      used: 28600,
      total: 36000,
      status: "watch",
    },
    {
      id: "2025-income",
      direction: "income",
      name: "收入目标",
      ownerScope: "家庭",
      used: 468000,
      total: 500000,
      status: "ok",
    },
  ],
};

const directionLabels: Record<LedgerDirection, string> = {
  expense: "支出",
  income: "收入",
  transfer: "转账",
  asset_change: "资产",
  liability_change: "负债",
};

export default function BudgetHomePage() {
  const [year, setYear] = useState(currentYear);
  const [createdYears, setCreatedYears] = useState<
    Record<number, BudgetLine[]>
  >({});

  const lines = useMemo(
    () => createdYears[year] ?? yearlyBudgets[year] ?? [],
    [createdYears, year],
  );
  const hasBudget = lines.length > 0;

  const summary = useMemo(() => {
    const expense = lines.filter((line) => line.direction === "expense");
    const income = lines.filter((line) => line.direction === "income");
    const expenseUsed = expense.reduce((sum, line) => sum + line.used, 0);
    const expenseTotal = expense.reduce((sum, line) => sum + line.total, 0);
    const incomeUsed = income.reduce((sum, line) => sum + line.used, 0);
    const incomeTotal = income.reduce((sum, line) => sum + line.total, 0);
    const watchCount = lines.filter((line) => line.status !== "ok").length;
    return {
      expenseUsed,
      expenseTotal,
      remaining: expenseTotal - expenseUsed,
      incomeUsed,
      incomeTotal,
      watchCount,
    };
  }, [lines]);

  const assets = financialAccounts
    .filter((account) => account.balance > 0)
    .reduce((sum, account) => sum + account.balance, 0);
  const liabilities = Math.abs(
    financialAccounts
      .filter((account) => account.balance < 0)
      .reduce((sum, account) => sum + account.balance, 0),
  );

  function createYearBudget() {
    setCreatedYears((prev) => ({
      ...prev,
      [year]: [
        {
          id: `${year}-food`,
          direction: "expense",
          name: "日常餐饮",
          ownerScope: "家庭",
          used: 0,
          total: 48000,
          status: "ok",
        },
        {
          id: `${year}-transport`,
          direction: "expense",
          name: "交通通勤",
          ownerScope: "家庭",
          used: 0,
          total: 12000,
          status: "ok",
        },
        {
          id: `${year}-income`,
          direction: "income",
          name: "收入目标",
          ownerScope: "家庭",
          used: 0,
          total: 500000,
          status: "ok",
        },
      ],
    }));
  }

  return (
    <AppSurface>
      <section className="border border-slate-950 bg-[#fffdf7] shadow-sm">
        <div className="border-b border-slate-950 px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 pb-3 text-xs uppercase tracking-[0.22em] text-slate-500">
            <span>Open Ledger Household Budget</span>
            <span>Annual Edition · {year}</span>
          </div>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-5">
            <div>
              <h1 className="font-serif text-5xl font-semibold leading-none text-slate-950 sm:text-7xl">
                预算
              </h1>
              <p className="mt-3 max-w-2xl text-sm text-slate-600">
                {year} 年家庭预算。导入账单后，去重、分类与账户映射会自动修正这里的口径。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setYear((value) => value - 1)}
                aria-label="上一年"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Select
                value={String(year)}
                onValueChange={(value) => setYear(Number(value))}
              >
                <SelectTrigger className="w-28 bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {availableYears.map((item) => (
                    <SelectItem key={item} value={String(item)}>
                      {item} 年
                    </SelectItem>
                  ))}
                  <SelectItem value={String(currentYear + 1)}>{currentYear + 1} 年</SelectItem>
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                size="icon"
                onClick={() => setYear((value) => value + 1)}
                aria-label="下一年"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button asChild>
                <Link href="/import">
                  <Upload className="mr-2 h-4 w-4" />
                  导入
                </Link>
              </Button>
            </div>
          </div>
        </div>

        {hasBudget ? (
          <>
            <div className="grid border-b border-slate-950 sm:grid-cols-4">
              <Kpi
                label="支出预算"
                value={formatCurrency(summary.expenseTotal)}
                detail={`已用 ${formatCurrency(summary.expenseUsed)}`}
              />
              <Kpi
                label="预算剩余"
                value={formatCurrency(summary.remaining)}
                detail={summary.remaining >= 0 ? "仍在预算内" : "已超支"}
                danger={summary.remaining < 0}
              />
              <Kpi
                label="收入目标"
                value={formatCurrency(summary.incomeTotal)}
                detail={`已达成 ${
                  summary.incomeTotal
                    ? Math.round(
                        (summary.incomeUsed / summary.incomeTotal) * 100,
                      )
                    : 0
                }%`}
              />
              <Kpi
                label="需关注"
                value={`${summary.watchCount + reviewTasks.length} 项`}
                detail="预算预警 + 待处理账单"
                danger={summary.watchCount > 0}
              />
            </div>

            <div className="p-5">
              <ActionStrip
                attentionCount={summary.watchCount + reviewTasks.length}
                netWorth={assets - liabilities}
              />
              <BudgetTable lines={lines} />
            </div>
          </>
        ) : (
          <EmptyYear year={year} onCreate={createYearBudget} />
        )}
      </section>
    </AppSurface>
  );
}

function Kpi({
  label,
  value,
  detail,
  danger,
}: {
  label: string;
  value: string;
  detail: string;
  danger?: boolean;
}) {
  return (
    <div className="border-b border-slate-200 bg-[#fffdf7] p-4 sm:border-b-0 sm:border-r">
      <div className="text-xs uppercase tracking-[0.18em] text-slate-500">
        {label}
      </div>
      <div
        className={
          danger
            ? "mt-2 font-serif text-3xl font-semibold tabular-nums text-amber-800"
            : "mt-2 font-serif text-3xl font-semibold tabular-nums text-slate-950"
        }
      >
        {value}
      </div>
      <div className="mt-1 text-xs text-slate-500">{detail}</div>
    </div>
  );
}

function BudgetTable({ lines }: { lines: BudgetLine[] }) {
  return (
    <div className="overflow-x-auto border-y border-slate-950 bg-[#fffdf7]">
      <div className="min-w-[760px]">
        <div className="grid grid-cols-[1fr_92px_130px_130px_88px] gap-3 border-b border-slate-950 px-3 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
          <div>预算项</div>
          <div>方向</div>
          <div className="text-right">已用</div>
          <div className="text-right">预算</div>
          <div className="text-right">进度</div>
        </div>
        <div className="divide-y divide-slate-200">
          {lines.map((line) => {
            const percent = line.total
              ? Math.round((line.used / line.total) * 100)
              : 0;
            const tone =
              line.status === "over"
                ? "rose"
                : line.status === "watch"
                  ? "amber"
                  : "emerald";
            return (
              <div
                key={line.id}
                className="grid grid-cols-[1fr_92px_130px_130px_88px] items-center gap-3 px-3 py-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-slate-950">
                    {line.name}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {line.ownerScope}
                  </div>
                </div>
                <div className="text-muted-foreground">
                  {directionLabels[line.direction]}
                </div>
                <div className="text-right font-medium tabular-nums">
                  {formatCurrency(line.used)}
                </div>
                <div className="text-right tabular-nums text-muted-foreground">
                  {formatCurrency(line.total)}
                </div>
                <div>
                  <div className="mb-1 text-right text-xs tabular-nums">
                    {percent}%
                  </div>
                  <ProgressBar value={percent} tone={tone} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ActionStrip({
  attentionCount,
  netWorth,
}: {
  attentionCount: number;
  netWorth: number;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-y border-slate-300 px-1 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-amber-700" />
          <span className="font-medium">{attentionCount} 项待处理</span>
          <span className="text-muted-foreground">会影响预算准确性</span>
        </div>
        <div className="hidden h-4 w-px bg-border sm:block" />
        <div className="text-muted-foreground">
          净资产{" "}
          <span className="font-medium text-slate-900">
            {formatCurrency(netWorth)}
          </span>
        </div>
      </div>
      <Button variant="outline" size="sm" asChild>
        <Link href="/import">去处理</Link>
      </Button>
    </div>
  );
}

function EmptyYear({ year, onCreate }: { year: number; onCreate: () => void }) {
  return (
    <div className="flex min-h-[420px] items-center justify-center p-8">
      <div className="max-w-md text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-slate-100">
          <Plus className="h-6 w-6 text-slate-700" />
        </div>
        <h2 className="mt-4 text-xl font-semibold">{year} 年还没有预算</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          可以从上一年复制预算，也可以创建一套新的年度预算。创建后再按月份导入账单追踪执行情况。
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Button onClick={onCreate}>
            <Plus className="mr-2 h-4 w-4" />
            创建年度预算
          </Button>
          <Button variant="outline">从上一年复制</Button>
        </div>
      </div>
    </div>
  );
}
