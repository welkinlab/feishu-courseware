import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { toUserRole, type SessionUser } from "@/lib/db/models";

const COOKIE_NAME = "courseware_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SESSION_TOUCH_INTERVAL_MS = 5 * 60 * 1000;
const DEFAULT_MAX_SESSIONS_PER_USER = 3;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function maxSessionsPerUser() {
  const configured = Number(process.env.MAX_SESSIONS_PER_USER);
  if (Number.isInteger(configured) && configured >= 1) return configured;
  return DEFAULT_MAX_SESSIONS_PER_USER;
}

/** 创建服务端会话，只把原始 token 写入 HttpOnly Cookie，并限制单用户最大并发会话数。 */
export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const now = BigInt(Date.now());
  const limit = maxSessionsPerUser();

  await prisma.$transaction(async (tx) => {
    await tx.session.deleteMany({
      where: { userId, expiresAt: { lte: now } },
    });

    await tx.session.create({
      data: {
        tokenHash: hashToken(token),
        userId,
        expiresAt: now + BigInt(SESSION_TTL_MS),
        createdAt: now,
        lastSeenAt: now,
      },
    });

    const staleSessions = await tx.session.findMany({
      where: { userId },
      orderBy: [{ lastSeenAt: "desc" }, { createdAt: "desc" }],
      skip: limit,
      select: { tokenHash: true },
    });

    if (staleSessions.length > 0) {
      await tx.session.deleteMany({
        where: {
          tokenHash: { in: staleSessions.map((session) => session.tokenHash) },
        },
      });
    }
  });

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

/** 读取当前会话用户；过期、已删除或已停用的会话一律视为未登录。 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const tokenHash = hashToken(token);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  const now = Date.now();
  const membershipExpired =
    session?.user.role !== "ADMIN" &&
    session?.user.expiresAt !== null &&
    session?.user.expiresAt !== undefined &&
    session.user.expiresAt <= BigInt(now);

  if (
    !session ||
    session.expiresAt <= BigInt(now) ||
    session.user.disabledAt !== null ||
    membershipExpired
  ) {
    return null;
  }

  if (now - Number(session.lastSeenAt) >= SESSION_TOUCH_INTERVAL_MS) {
    await prisma.session.updateMany({
      where: { tokenHash },
      data: { lastSeenAt: BigInt(now) },
    });
  }

  return {
    id: session.user.id,
    phone: session.user.phone,
    role: toUserRole(session.user.role),
  };
}

export async function destroySession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (token) {
    await prisma.session.deleteMany({
      where: { tokenHash: hashToken(token) },
    });
  }
  cookieStore.delete(COOKIE_NAME);
}

export async function requireAdmin() {
  const user = await getSessionUser();
  if (!user) redirect("/?login=1&next=/admin");
  if (user.role !== "ADMIN") redirect("/");
  return user;
}
