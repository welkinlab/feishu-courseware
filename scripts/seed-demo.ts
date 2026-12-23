import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/db/prisma";

const phone = process.env.DEMO_READER_PHONE ?? "13900139000";
if (!/^1[3-9]\d{9}$/.test(phone)) {
  throw new Error("DEMO_READER_PHONE 必须是有效的中国大陆手机号");
}

/** 幂等初始演示读者；不覆盖已有用户的角色。 */
async function main() {
  const now = BigInt(Date.now());

  await prisma.user.upsert({
    where: { phone },
    create: {
      id: randomUUID(),
      phone,
      role: "READER",
      createdAt: now,
      updatedAt: now,
    },
    update: {
      disabledAt: null,
      updatedAt: now,
    },
  });

  console.log(`演示读者已初始化：${phone}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
