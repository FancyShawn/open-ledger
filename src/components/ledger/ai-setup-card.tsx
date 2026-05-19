"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bot, CheckCircle2, ExternalLink, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface AIConfig {
  enabled: boolean;
  provider: string;
  base_url: string;
  api_key: string;
  model: string;
  temperature: number;
}

export function AISetupCard({ compact = false }: { compact?: boolean }) {
  const [config, setConfig] = useState<AIConfig | null>(null);

  useEffect(() => {
    let mounted = true;
    fetch("/api/ai/config")
      .then((res) => res.json())
      .then((data: AIConfig) => {
        if (mounted) setConfig(data);
      })
      .catch(() => {
        if (mounted) {
          setConfig({
            enabled: false,
            provider: "openai",
            base_url: "",
            api_key: "",
            model: "",
            temperature: 0.3,
          });
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  const status = useMemo(() => {
    if (!config) return "loading";
    if (!config.enabled) return "disabled";
    if (!config.api_key || !config.model) return "incomplete";
    return "ready";
  }, [config]);

  if (status === "loading") {
    return (
      <div className="rounded-lg border bg-white p-4 text-sm text-muted-foreground">
        正在检查 AI 助手配置...
      </div>
    );
  }

  if (status === "ready") {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4" />
            AI 助手已启用
          </div>
          <Badge variant="outline" className="border-emerald-300 bg-white text-emerald-800">
            {config?.model}
          </Badge>
        </div>
        {!compact ? (
          <p className="mt-2 text-sm text-emerald-800">
            导入时会自动给出账户识别、分类聚合、重复合并和异常解释建议。
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-950">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 font-medium">
            <Bot className="h-4 w-4" />
            需要配置 AI 助手
          </div>
          <p className="mt-2 text-sm leading-6 text-amber-900">
            导入可以先用规则和 parser 跑起来，但账户命名建议、四层分类聚合、低置信异常解释会依赖 LLM。
            {status === "incomplete" ? " 当前已启用但缺少 API Key 或 Model。" : " 当前尚未启用 AI。"}
          </p>
        </div>
        <Button size="sm" asChild>
          <Link href="/settings#ai-config">
            <Sparkles className="mr-2 h-4 w-4" />
            配置 AI
            <ExternalLink className="ml-2 h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>
      {!compact ? (
        <div className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
          <div className="rounded-md border border-amber-200 bg-white/60 p-2">
            账户候选命名
          </div>
          <div className="rounded-md border border-amber-200 bg-white/60 p-2">
            商户分类聚合
          </div>
          <div className="rounded-md border border-amber-200 bg-white/60 p-2">
            异常原因解释
          </div>
        </div>
      ) : null}
    </div>
  );
}
