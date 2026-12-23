import { AddPhoneForm } from "@/components/admin/whitelist-forms";
import { WhitelistTable } from "@/components/admin/whitelist-table";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getCurrentTimestamp,
  getInitialAdminPhone,
  isInitialAdminPhone,
  isUserExpired,
} from "@/lib/auth/membership";
import { requireAdmin } from "@/lib/auth/session";
import { listUsers } from "@/lib/db/users";

/** 白名单管理页：页面级鉴权后再读取 Prisma 用户列表。 */
export default async function WhitelistPage() {
  const admin = await requireAdmin();
  const users = await listUsers();
  const now = getCurrentTimestamp();
  const activeCount = users.filter(
    (user) => !user.disabled_at && !isUserExpired(user, now),
  ).length;
  const initialAdminPhone = getInitialAdminPhone();
  const canManageAdmins = isInitialAdminPhone(admin.phone);

  return (
    <div className="mx-auto w-full max-w-[960px]">
      <header className="relative mb-5 flex flex-col items-start justify-between gap-3.5 overflow-hidden rounded-2xl border border-[#eceef2] bg-white px-5 py-4 sm:flex-row sm:items-center sm:px-6 sm:py-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_120%_at_8%_0%,#eff5fc_0%,transparent_58%),radial-gradient(80%_120%_at_92%_10%,#f8f2ea_0%,transparent_56%)] opacity-85"
        />
        <div className="relative z-10 flex items-center gap-2.5">
          <h1 className="m-0 text-[20px] font-semibold tracking-tight text-[#18181b]">
            手机号白名单
          </h1>
          <span className="inline-flex items-center rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-medium text-[#68707a] ring-1 ring-[#eceef2] tabular-nums">
            可登录 {activeCount} 人
          </span>
        </div>
        <div className="relative z-10">
          <AddPhoneForm canManageAdmins={canManageAdmins} />
        </div>
      </header>

      <Card className="overflow-hidden rounded-2xl border-[#eceef2] bg-white shadow-none">
        <CardHeader className="flex-row items-center justify-between gap-4 border-b border-[#f0f1f4] px-5 py-3.5 sm:px-6">
          <CardTitle className="text-[14px] font-semibold tracking-tight text-[#18181b]">
            白名单
          </CardTitle>
          <CardDescription className="text-xs text-[#8b929e] tabular-nums">
            共 {users.length} 个手机号
          </CardDescription>
        </CardHeader>
        <WhitelistTable
          users={users}
          currentAdminId={admin.id}
          initialAdminPhone={initialAdminPhone}
          canManageAdmins={canManageAdmins}
          nowTimestamp={now}
        />
      </Card>
    </div>
  );
}
