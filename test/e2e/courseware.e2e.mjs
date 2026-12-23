const BASE_URL = "http://127.0.0.1:3100";
const READER_PHONE = "13900139000";
const ADMIN_PHONE = "13800138000";
const NEW_PHONE = "13900139002";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function waitForText(page, text) {
  await page.waitForFunction(
    (value) => document.body.innerText.includes(value),
    text,
  );
}

async function waitForWhitelistState(page, phone, state) {
  await page.waitForFunction(
    ({ phoneNumber, stateText }) => {
      const row = [...document.querySelectorAll("tr")].find((candidate) =>
        candidate.textContent?.includes(phoneNumber),
      );
      return row?.textContent?.includes(stateText) ?? false;
    },
    { phoneNumber: phone, stateText: state },
  );
}

async function waitForPath(page, pathname) {
  await page.waitForFunction(
    (expected) => window.location.pathname === expected,
    pathname,
  );
}

async function bodyIncludes(page, text) {
  return page.evaluate(
    (value) => document.body.innerText.includes(value),
    text,
  );
}

async function readDemoCode(page) {
  const code = await page.evaluate(() => {
    const node = [...document.querySelectorAll("strong")].find((element) =>
      /^\d{6}$/.test(element.textContent?.trim() ?? ""),
    );
    return node?.textContent?.trim() ?? "";
  });
  assert(/^\d{6}$/.test(code), "演示验证码没有出现在登录弹窗中");
  return code;
}

async function requestDemoCode(page, phone) {
  await page.fill("#modal-phone", phone);
  await page.click("loc=role:button[name='获取验证码']");
  await waitForText(page, "演示验证码");
  return readDemoCode(page);
}

async function submitDemoCode(page, code) {
  await page.fill("#modal-code", code);
  await page.click("loc=role:button[name='登录并继续']");
}

async function logout(page) {
  const hasUserMenu = await page.evaluate(() =>
    Boolean(document.querySelector('button[aria-label="个人中心"]')),
  );
  if (hasUserMenu) {
    await page.click("loc=role:button[name='个人中心']");
  }
  await page.click("loc=role:button[name='退出']");
  await waitForPath(page, "/");
}

const task = await taskSpace(`courseware-e2e-${Date.now()}`);
const page = task.page("p1");

try {
  await page.cdp("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });

  console.log("[e2e] 公开文章");
  await page.goto(`${BASE_URL}/?article=course-opening`);
  await waitForText(page, "公开文章");
  assert(await bodyIncludes(page, "课程开篇介绍"), "公开文章标题未渲染");

  console.log("[e2e] 匿名访问受限文章");
  await page.goto(`${BASE_URL}/?article=workbuddy-layout`);
  await waitForText(page, "会员课程");
  assert(await bodyIncludes(page, "登录后阅读"), "受限文章没有登录入口");
  assert(!(await bodyIncludes(page, "会员文章")), "匿名访客不应看到会员文章正文标记");

  const configResponse = await page.fetch(
    `/api/feishu/config?article=workbuddy-layout&url=${encodeURIComponent(
      `${BASE_URL}/?article=workbuddy-layout`,
    )}`,
  );
  assert(configResponse.status === 401, `匿名签名接口应为 401，实际 ${configResponse.status}`);

  console.log("[e2e] 读者登录并解锁会员文章");
  await page.click("loc=role:link[name='登录后阅读']");
  await page.waitForSelector("[role='dialog']");
  const readerCode = await requestDemoCode(page, READER_PHONE);
  await submitDemoCode(page, readerCode);
  await page.waitForFunction(
    () => window.location.search.includes("article=workbuddy-layout"),
  );
  await waitForText(page, "会员文章");
  await waitForText(page, "139 **** 9000");
  assert(await bodyIncludes(page, "页面布局及设置讲解"), "读者登录后没有看到会员文章");

  console.log("[e2e] 退出读者");
  await logout(page);

  console.log("[e2e] 管理员登录并进入后台");
  await page.goto(`${BASE_URL}/?login=1&next=/admin`);
  await page.waitForSelector("[role='dialog']");
  const adminCode = await requestDemoCode(page, ADMIN_PHONE);
  await submitDemoCode(page, adminCode);
  await waitForPath(page, "/admin");
  await waitForText(page, "后台概览");
  assert(await bodyIncludes(page, "最近操作"), "后台概览缺少最近操作区域");

  console.log("[e2e] 白名单新增、停用和恢复");
  await page.click("loc=role:link[name*='手机号白名单']");
  await waitForPath(page, "/admin/whitelist");
  await waitForText(page, "手机号白名单");
  await page.click("loc=role:button[name='添加用户']");
  await page.waitForSelector("[role='dialog']");
  await page.fill("#phone", NEW_PHONE);
  await page.click("loc=role:button[name='加入白名单']");
  await page.waitForFunction(() => !document.querySelector("[role='dialog']"));
  await waitForText(page, NEW_PHONE);
  assert(await bodyIncludes(page, NEW_PHONE), "新增手机号没有出现在白名单表格");

  await page.click(
    `xpath=//tr[contains(., "${NEW_PHONE}")]//button[contains(normalize-space(.), "停用")]`,
  );
  await page.waitForSelector("[role='dialog']");
  await page.click("loc=role:button[name='确认停用']");
  await waitForWhitelistState(page, NEW_PHONE, "已停用");
  await page.click(
    `xpath=//tr[contains(., "${NEW_PHONE}")]//button[contains(normalize-space(.), "重新启用")]`,
  );
  await page.waitForSelector("[role='dialog']");
  await page.click("loc=role:button[name='确认启用']");
  await waitForWhitelistState(page, NEW_PHONE, "可登录");

  console.log("[e2e] 管理员切换文章公开状态");
  await page.click("loc=role:link[name*='文章公开设置']");
  await waitForPath(page, "/admin/articles");
  const toggled = await page.evaluate(() => {
    const form = [...document.querySelectorAll("form")].find(
      (candidate) =>
        candidate.querySelector('input[name="articleId"]')?.value ===
        "course-opening",
    );
    form?.querySelector('button[type="submit"]')?.click();
    return Boolean(form);
  });
  assert(toggled, "没有找到 course-opening 的可见性表单");
  await page.waitForFunction(() => {
    const form = [...document.querySelectorAll("form")].find(
      (candidate) =>
        candidate.querySelector('input[name="articleId"]')?.value ===
        "course-opening",
    );
    return form?.querySelector('button[type="submit"]')?.textContent?.includes("公开");
  });

  console.log("[e2e] 退出管理员并验证公开状态已生效");
  await logout(page);
  await page.goto(`${BASE_URL}/?article=course-opening`);
  await waitForText(page, "会员课程");
  assert(await bodyIncludes(page, "登录后阅读"), "切换为会员后匿名访客仍可直接阅读");

  console.log("[e2e] 移动端底部目录面板");
  await page.cdp("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await page.goto(`${BASE_URL}/`);
  await page.click("loc=role:button[name='目录']");
  await page.waitForSelector("[role='dialog']");
  const menuLoaded = await page.evaluate(() =>
    Boolean(document.querySelector('[aria-label="课程文章列表"]')),
  );
  assert(menuLoaded, "移动端目录面板没有加载");
  await page.click("loc=role:button[name='关闭导航面板']");
  await page.waitForFunction(() => !document.querySelector("[role='dialog']"));

  console.log("[e2e] PASS");
} finally {
  await task.finish({ keep: [] });
}
