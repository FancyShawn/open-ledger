import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function AppSurface({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f8fafc_0%,#ffffff_36%,#f7f7f4_100%)]">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </div>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  action?: {
    label: string;
    href: string;
    icon?: LucideIcon;
  };
}) {
  const Icon = action?.icon;

  return (
    <section className="flex flex-wrap items-start justify-between gap-4 rounded-lg border bg-white p-5 shadow-sm">
      <div className="max-w-3xl">
        {eyebrow ? (
          <Badge variant="outline" className="mb-3 bg-white">
            {eyebrow}
          </Badge>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
      </div>
      {action ? (
        <Button asChild>
          <Link href={action.href}>
            {Icon ? <Icon className="mr-2 h-4 w-4" /> : null}
            {action.label}
          </Link>
        </Button>
      ) : null}
    </section>
  );
}

export function MetricCard({
  icon: Icon,
  label,
  value,
  detail,
  tone = "slate",
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
  tone?: "slate" | "emerald" | "rose" | "sky" | "amber" | "violet";
}) {
  const toneClass = {
    slate: "text-slate-700",
    emerald: "text-emerald-700",
    rose: "text-rose-700",
    sky: "text-sky-700",
    amber: "text-amber-700",
    violet: "text-violet-700",
  }[tone];

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between text-sm text-slate-500">
          <span>{label}</span>
          <Icon className={cn("h-4 w-4", toneClass)} />
        </div>
        <div className="mt-2 text-2xl font-semibold tabular-nums text-slate-950">
          {value}
        </div>
        <div className="mt-1 text-xs text-slate-500">{detail}</div>
      </CardContent>
    </Card>
  );
}

export function SectionCard({
  title,
  description,
  children,
  action,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  action?: {
    label: string;
    href: string;
  };
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          {description ? (
            <p className="mt-1 text-sm font-normal text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
        {action ? (
          <Button variant="outline" size="sm" asChild>
            <Link href={action.href}>
              {action.label}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        ) : null}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function ProgressBar({
  value,
  tone = "emerald",
}: {
  value: number;
  tone?: "emerald" | "sky" | "amber" | "rose" | "violet";
}) {
  const color = {
    emerald: "bg-emerald-500",
    sky: "bg-sky-500",
    amber: "bg-amber-500",
    rose: "bg-rose-500",
    violet: "bg-violet-500",
  }[tone];

  return (
    <div className="h-2.5 rounded-full bg-slate-100">
      <div
        className={cn("h-2.5 rounded-full", color)}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}
