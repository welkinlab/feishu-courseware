/** 去掉空格、连字符和 +86/0086 前缀，统一为 11 位手机号。 */
export function normalizePhone(input: string) {
  let phone = input.trim().replace(/[\s-]/g, "");
  if (phone.startsWith("+86")) phone = phone.slice(3);
  if (phone.startsWith("0086")) phone = phone.slice(4);
  return phone;
}

/** 仅接受中国大陆手机号格式。 */
export function isValidPhone(phone: string) {
  return /^1[3-9]\d{9}$/.test(phone);
}

/** 将 11 位手机号中间四位脱敏为 `139 **** 9000`；非标准长度保持原值。 */
export function maskPhone(phone: string) {
  return phone.replace(/^(\d{3})\d{4}(\d{4})$/, "$1 **** $2");
}
