"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  FileSpreadsheet,
  Landmark,
  Loader2,
  ReceiptText,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AppSurface,
  PageHeader,
  SectionCard,
} from "@/components/ledger/page-kit";
import { AISetupCard } from "@/components/ledger/ai-setup-card";
import { useStore } from "@/lib/store";
import type { Member, Transaction } from "@/types";

interface StagedFile {
  id: string;
  file: File;
  memberId: string;
  source: "微信" | "支付宝" | "招行" | "未知";
}

const fallbackMembers: Member[] = [
  { id: "shawn", name: "Shawn" },
  { id: "fancy", name: "Fancy" },
];

function detectSource(fileName: string): StagedFile["source"] {
  const lower = fileName.toLowerCase();
  if (lower.includes("微信") || lower.includes("wechat") || lower.endsWith(".xlsx")) {
    return "微信";
  }
  if (lower.includes("支付宝") || lower.includes("alipay") || lower.endsWith(".csv")) {
    return "支付宝";
  }
  if (lower.includes("cmb") || lower.includes("招行") || lower.endsWith(".pdf")) {
    return "招行";
  }
  return "未知";
}

export default function ImportPage() {
  const router = useRouter();
  const { setDraftTransactions, setMembers } = useStore();
  const [members, setLocalMembers] = useState<Member[]>(fallbackMembers);
  const [files, setFiles] = useState<StagedFile[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [parsing, setParsing] = useState(false);

  useEffect(() => {
    fetch("/api/members")
      .then((res) => res.json())
      .then((data: Member[]) => {
        const resolved = data.length > 0 ? data : fallbackMembers;
        setLocalMembers(resolved);
        setMembers(resolved);
      })
      .catch(() => {
        setLocalMembers(fallbackMembers);
        setMembers(fallbackMembers);
      });
  }, [setMembers]);

  const totalSize = useMemo(
    () => files.reduce((sum, item) => sum + item.file.size, 0),
    [files],
  );

  const stageFiles = useCallback(
    (incoming: FileList | File[]) => {
      const list = Array.from(incoming);
      const defaultMember = members[0]?.id || "shawn";
      const next: StagedFile[] = [];

      for (const file of list) {
        const duplicate = files.some(
          (item) => item.file.name === file.name && item.file.size === file.size,
        );
        if (duplicate) continue;

        next.push({
          id: crypto.randomUUID(),
          file,
          memberId: defaultMember,
          source: detectSource(file.name),
        });
      }

      if (next.length === 0 && list.length > 0) {
        toast.info("文件已在队列中");
        return;
      }

      setFiles((prev) => [...prev, ...next]);
    },
    [files, members],
  );

  async function parseFiles() {
    if (files.length === 0) {
      toast.error("请先选择账单文件");
      return;
    }

    setParsing(true);
    try {
      const allTransactions: Transaction[] = [];

      for (const item of files) {
        const formData = new FormData();
        formData.append("file", item.file);
        formData.append("memberId", item.memberId);

        const res = await fetch("/api/parse", {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const error = await res.json().catch(() => ({}));
          throw new Error(`${item.file.name}: ${error.error || "解析失败"}`);
        }

        const data = await res.json();
        const parsed = (data.transactions as Transaction[]).map((tx) => ({
          ...tx,
          memberId: item.memberId,
          period: tx.date ? tx.date.slice(0, 7) : undefined,
        }));
        allTransactions.push(...parsed);
      }

      setDraftTransactions(allTransactions);
      toast.success(`已解析 ${allTransactions.length} 条流水`);
      router.push(`/import/${crypto.randomUUID()}/review`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "解析失败");
    } finally {
      setParsing(false);
    }
  }

  return (
    <AppSurface>
      <PageHeader
        eyebrow="Import"
        title="导入账单"
        description="上传 Shawn 和 Fancy 的微信、支付宝、银行账单。系统会先解析成导入会话，再进入账户确认、重复合并、分类建议和异常审阅。"
      />

      <AISetupCard />

      <section className="grid gap-4 lg:grid-cols-[0.95fr_1.25fr]">
        <SectionCard title="上传队列" description="每个文件先确认成员归属，再统一解析。">
          <div
            className={`rounded-lg border border-dashed p-8 text-center transition ${
              dragActive ? "border-slate-900 bg-slate-50" : "border-slate-300"
            }`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragActive(false);
              if (event.dataTransfer.files.length > 0) {
                stageFiles(event.dataTransfer.files);
              }
            }}
          >
            <Upload className="mx-auto h-8 w-8 text-slate-500" />
            <div className="mt-3 font-medium">
              {dragActive ? "释放以添加账单" : "拖入微信、支付宝、银行账单"}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              支持 CSV、XLSX、PDF。解析前不需要配置账户或规则。
            </p>
            <label className="mt-4 inline-flex">
              <input
                type="file"
                accept=".csv,.xlsx,.xls,.pdf"
                multiple
                className="hidden"
                onChange={(event) => {
                  if (event.target.files) stageFiles(event.target.files);
                  event.target.value = "";
                }}
              />
              <Button asChild>
                <span>
                  <FileSpreadsheet className="mr-2 h-4 w-4" />
                  选择文件
                </span>
              </Button>
            </label>
          </div>

          <div className="mt-4 rounded-md border bg-slate-50 p-3 text-sm text-slate-600">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-700" />
              新导入页已经接入现有 parser。下一步会把 parser 输出从旧 Transaction 迁移到新的 ImportSession 模型。
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="待解析文件"
          description={`${files.length} 个文件，${(totalSize / 1024 / 1024).toFixed(2)} MB`}
        >
          {files.length === 0 ? (
            <div className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
              还没有文件。选择账单后，会在这里设置成员归属并开始解析。
            </div>
          ) : (
            <div className="space-y-3">
              {files.map((item) => (
                <div key={item.id} className="flex items-center gap-3 rounded-md border p-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-md bg-slate-100">
                    {item.source === "招行" ? (
                      <Landmark className="h-4 w-4 text-slate-700" />
                    ) : (
                      <FileSpreadsheet className="h-4 w-4 text-slate-700" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">{item.file.name}</span>
                      <Badge variant="secondary">{item.source}</Badge>
                    </div>
                    <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <ReceiptText className="h-3 w-3" />
                        {(item.file.size / 1024).toFixed(1)} KB
                      </span>
                    </div>
                  </div>
                  <Select
                    value={item.memberId}
                    onValueChange={(memberId) =>
                      setFiles((prev) =>
                        prev.map((file) =>
                          file.id === item.id ? { ...file, memberId } : file,
                        ),
                      )
                    }
                  >
                    <SelectTrigger className="h-9 w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {members.map((member) => (
                        <SelectItem key={member.id} value={member.id}>
                          <span className="flex items-center gap-2">
                            <Users className="h-3.5 w-3.5" />
                            {member.name}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setFiles((prev) => prev.filter((file) => file.id !== item.id))
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <div className="flex justify-end pt-2">
                <Button onClick={parseFiles} disabled={parsing}>
                  {parsing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      解析中
                    </>
                  ) : (
                    <>
                      <Upload className="mr-2 h-4 w-4" />
                      开始解析
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </SectionCard>
      </section>
    </AppSurface>
  );
}
