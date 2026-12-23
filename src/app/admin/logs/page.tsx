import { AuditLogTable } from "@/components/admin/audit-log-table";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/session";
import { countAuditLogs, listAuditLogs } from "@/lib/db/audit-logs";

/** 操作日志页：展示后台管理操作与用户登录/退出记录。 */
export default async function AuditLogsPage() {
  await requireAdmin();
  const [logs, totalCount] = await Promise.all([
    listAuditLogs({ limit: 300 }),
    countAuditLogs(),
  ]);

  return (
    <div className="mx-auto w-full max-w-[960px]">
      <header className="relative mb-6 flex flex-col items-start justify-between gap-3 overflow-hidden rounded-2xl border border-[#eceef2] bg-white px-6 py-5 sm:flex-row sm:items-center sm:px-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_120%_at_8%_0%,#eff5fc_0%,transparent_58%),radial-gradient(80%_120%_at_92%_10%,#f8f2ea_0%,transparent_56%)] opacity-85"
        />
        <h1 className="relative z-10 m-0 text-[20px] font-semibold tracking-tight text-[#18181b]">
          操作日志
        </h1>
        <div className="relative z-10 flex items-center gap-2 text-xs text-[#68707a] tabular-nums">
          <span>累计 {totalCount} 条</span>
        </div>
      </header>

      <Card className="overflow-hidden rounded-2xl border-[#eceef2] bg-white shadow-none">
        <CardHeader className="flex-row items-center justify-between gap-4 border-b border-[#f0f1f4] px-6 py-4">
          <CardTitle className="text-[14px] font-semibold tracking-tight text-[#18181b]">
            记录列表
          </CardTitle>
          <CardDescription className="text-xs text-[#8b929e] tabular-nums">
            最近 {logs.length} 条
          </CardDescription>
        </CardHeader>
        <AuditLogTable logs={logs} />
      </Card>
    </div>
  );
}
