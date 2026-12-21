/** Design limits and routing thresholds from the HybridAct-MCP proposal. */

export const CONTEXT_WINDOW_TOKENS = 24_000;
export const DEFAULT_SNAPSHOT_BUDGET = 2_800;
export const RECENT_DIFF_LIMIT = 2;
export const FOLDED_SUMMARY_BUDGET = 40;

/** Proposal targets, not measured values. */
export const CONTEXT_TARGET = { min: 10_000, max: 14_000 } as const;

export const ROI_MIN_LONG_EDGE = 448;
export const ROI_MAX_LONG_EDGE = 768;
export const ROI_IMAGE_TOKEN_RANGE = { min: 150, max: 350 } as const;

export const T2_MIN_AREA = { width: 400, height: 300 } as const;
export const T2_MAX_INTERACTIVE = 3;
export const T3_CONSECUTIVE_FAILURES = 2;

export const ACTIVE_TOOLS = ['observe', 'act_batch', 'inspect_roi', 'resume_hitl', 'request_human_takeover'] as const;
export const ALLOWED_TOOLS_WHILE_WAITING = ['resume_hitl'] as const;

/** Roles whose primary purpose is changing state. */
export const ACTIONABLE_ROLES = new Set([
  'button',
  'link',
  'input',
  'textbox',
  'searchbox',
  'textarea',
  'combobox',
  'select',
  'listbox',
  'option',
  'checkbox',
  'radio',
  'switch',
  'tab',
  'menuitem',
  'slider',
  'spinbutton',
  'treeitem',
]);

/** Roles treated as visual blind spots by T1 when no interactive child exists. */
export const VISUAL_ROLES = new Set(['canvas', 'webgl', 'svg', 'custom-control']);

/** Kinds of generic text that are pruned from the 24K snapshot. */
export const PRUNABLE_ROLES = new Set([
  'generic',
  'group',
  'section',
  'paragraph',
  'statictext',
  'text',
  'presentation',
  'none',
  'div',
  'span',
]);

export const EDITABLE_ROLES = new Set(['input', 'textbox', 'searchbox', 'textarea', 'spinbutton']);
export const CHECKABLE_ROLES = new Set(['checkbox', 'radio', 'switch']);
export const SELECTABLE_ROLES = new Set(['combobox', 'select', 'listbox', 'option']);
export const CLICKABLE_ROLES = new Set([
  'button',
  'link',
  'tab',
  'menuitem',
  'option',
  'checkbox',
  'radio',
  'switch',
  'treeitem',
]);

export const CAPTCHA_PATTERN = /(recaptcha|hcaptcha|turnstile|slider[\s_-]*captcha|captcha|人机验证|滑动验证|滑块验证|图形验证|验证码)/i;
export const PASSWORD_PATTERN = /(password|密码)/i;
export const HIGH_RISK_PATTERN = /(支付|付款|转账|汇款|永久删除|删除全部|批量删除|发送邮件|授权登录|授权登陆|危险操作|payment|pay now|transfer money|permanent(?:ly)? delete|send email|authorize login)/i;
export const SENSITIVE_PATH_PATTERN = /(^[A-Za-z]:\\Windows(?:\\)|^[A-Za-z]:\\Program Files(?:\\)|^\/etc\/|^\/System\/|^\/Library\/|^~\/Library\/|^%APPDATA%|^%SystemRoot%)/i;

export const TOOL_NAMES = ACTIVE_TOOLS;
