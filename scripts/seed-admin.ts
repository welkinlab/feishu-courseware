import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/db/prisma";

const phone = process.env.ADMIN_PHONE ?? "13800138000";

if (!/^1[3-9]\d{9}$/.test(phone)) {
  throw new Error("ADMIN_PHONE 必须是有效的中国大陆手机号");
}

/** 幂等初始化管理员；重复执行只恢复角色、启用状态和更新时间。 */
async function main() {
  const now = BigInt(Date.now());

  await prisma.user.upsert({
    where: { phone },
    create: {
      id: randomUUID(),
      phone,
      role: "ADMIN",
      createdAt: now,
      updatedAt: now,
    },
    update: {
      role: "ADMIN",
      disabledAt: null,
      expiresAt: null,
      updatedAt: now,
    },
  });

  console.log(`管理员已初始化：${phone}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
