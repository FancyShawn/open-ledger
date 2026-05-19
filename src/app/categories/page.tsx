import { Layers3, Plus, Split, Tags } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  AppSurface,
  MetricCard,
  PageHeader,
  SectionCard,
} from "@/components/ledger/page-kit";
import { categoryNodes, formatCurrency } from "@/lib/ledger/demo-data";

export default function CategoriesPage() {
  const budgetableCount = categoryNodes.filter((category) => category.budgetable).length;
  const ruleCount = categoryNodes.reduce((sum, category) => sum + category.ruleCount, 0);

  return (
    <AppSurface>
      <PageHeader
        eyebrow="Categories"
        title="四层分类"
        description="分类用于预算和分析，不再要求用户理解会计账户。场景层可以区分日常餐饮和旅行餐饮。"
        action={{ label: "新增分类", href: "/categories", icon: Plus }}
      />

      <section className="grid gap-3 sm:grid-cols-3">
        <MetricCard icon={Layers3} label="分类节点" value={`${categoryNodes.length}`} detail="演示分类" tone="violet" />
        <MetricCard icon={Tags} label="预算分类" value={`${budgetableCount}`} detail="会进入预算视图" tone="emerald" />
        <MetricCard icon={Split} label="分类规则" value={`${ruleCount}`} detail="由审阅确认沉淀" tone="sky" />
      </section>

      <SectionCard title="分类树" description="四层结构：方向 / 场景 / 类目 / 明细。">
        <div className="divide-y rounded-lg border">
          {categoryNodes.map((category) => (
            <div key={category.id} className="grid gap-3 p-4 lg:grid-cols-[1fr_160px_120px] lg:items-center">
              <div>
                <div className="font-medium">{category.path}</div>
                <div className="mt-1 text-sm text-muted-foreground">
                  本月金额 {formatCurrency(category.monthlyAmount)}
                </div>
              </div>
              <Badge variant={category.budgetable ? "default" : "secondary"} className="w-fit">
                {category.budgetable ? "进入预算" : "分析口径"}
              </Badge>
              <div className="text-sm text-muted-foreground">
                {category.ruleCount} 条规则
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </AppSurface>
  );
}
