// 前后端共用的密码规则，保证校验口径一致
// 规则：至少 8 位，且必须同时包含字母、数字、符号（非字母非数字字符）

export const PASSWORD_RULE_TEXT = "至少 8 位，需同时包含字母、数字和符号";

export type PasswordCheck = { ok: boolean; message: string };

export function validatePassword(password: string): PasswordCheck {
  if (password.length < 8) return { ok: false, message: "密码至少 8 位" };
  if (!/[A-Za-z]/.test(password)) return { ok: false, message: "密码必须包含字母" };
  if (!/[0-9]/.test(password)) return { ok: false, message: "密码必须包含数字" };
  if (!/[^A-Za-z0-9]/.test(password))
    return { ok: false, message: "密码必须包含符号" };
  return { ok: true, message: "" };
}
