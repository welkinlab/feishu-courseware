import { requireAdmin } from "@/lib/auth/session";
import { listUsers } from "@/lib/db/users";
import { formatDate } from "@/lib/content/articles";
import { AddPhoneForm, TogglePhoneForm } from "@/components/admin/whitelist-forms";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

/** 白名单管理页：页面级鉴权后再读取 Prisma 用户列表。 */
export default async function WhitelistPage() {
  await requireAdmin();
  const users = await listUsers();

  return (
    <div className="min-h-screen px-4 py-8 sm:px-7 lg:px-10 lg:py-10">
      <div className="mx-auto w-full max-w-[1120px]">
      <header className="mb-8">
        <span className="text-xs font-bold tracking-[0.18em] text-[#6b7280]">ACCESS CONTROL</span>
        <h1 className="mb-2 mt-2 text-2xl font-semibold tracking-tight text-[#17191c]">手机号白名单</h1>
      </header>

      <Card className="mb-6 rounded-2xl border-[#e3e6ea] bg-white shadow-none">
        <CardHeader className="border-b border-[#eceef2] px-5 py-5">
          <CardTitle className="text-sm font-semibold text-[#34383d]">添加访问用户</CardTitle>
        </CardHeader>
        <div className="p-5"><AddPhoneForm /></div>
      </Card>

      <Card className="overflow-hidden rounded-2xl border-[#e3e6ea] bg-white shadow-none">
        <CardHeader className="border-b border-[#eceef2] px-5 py-5">
          <CardTitle className="text-sm font-semibold text-[#34383d]">白名单</CardTitle>
          <CardDescription className="text-xs text-[#5f6670]">共 {users.length} 个手机号</CardDescription>
        </CardHeader>
        <div className="p-0">
          <Table containerClassName="rounded-none border-0">
            <TableHeader>
              <TableRow>
                <TableHead>手机号</TableHead>
                <TableHead className="hidden sm:table-cell">角色</TableHead>
                <TableHead>状态</TableHead>
                <TableHead className="hidden md:table-cell">最近登录</TableHead>
                <TableHead className="text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">暂无白名单用户</TableCell>
                </TableRow>
              ) : users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <strong className="block text-[13px] font-semibold">{user.phone}</strong>
                    <span className="mt-0.5 block text-xs text-muted-foreground sm:hidden">{user.role === "ADMIN" ? "管理员" : "读者"}</span>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">{user.role === "ADMIN" ? "管理员" : "读者"}</TableCell>
                  <TableCell>
                    <Badge variant={user.disabled_at ? "secondary" : "success"}>
                      {user.disabled_at ? "已停用" : "可登录"}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">{user.last_login_at ? formatDate(user.last_login_at) : "尚未登录"}</TableCell>
                  <TableCell className="text-right">
                    {user.role === "ADMIN" ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      <TogglePhoneForm id={user.id} disabled={Boolean(user.disabled_at)} />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
      </div>
    </div>
  );
}
