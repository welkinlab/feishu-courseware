import { computeExpiryTimestamp } from "../src/lib/auth/membership";
import { prisma } from "../src/lib/db/prisma";

/**
 * 一次性幂等回填脚本：
 * 将存量 expiresAt 为空的 READER 统一按 createdAt + 3 年回填有效期；
 * ADMIN 统一保持 expiresAt = null（永久有效）。
 */
async function main() {
  const readers = await prisma.user.findMany({
    where: { role: "READER", expiresAt: null },
    select: { id: true, phone: true, createdAt: true },
  });

  for (const reader of readers) {
    const expiresAt = BigInt(computeExpiryTimestamp(Number(reader.createdAt)));
    await prisma.user.update({
      where: { id: reader.id },
      data: { expiresAt },
    });
  }

  const adminCleaned = await prisma.user.updateMany({
    where: { role: "ADMIN", expiresAt: { not: null } },
    data: { expiresAt: null },
  });

  console.log(
    `会员有效期回填完成：读者回填 ${readers.length} 人，管理员重置永久 ${adminCleaned.count} 人`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
