/**
 * 状态机
 * ---------------------------------------------------------------
 * 1) 报名状态（favorites.status）
 *    待报名 → 已报名 → 已缴费 → 已截止 → 已笔试 → 已出分 → 已进面 → 已录用
 *    规则：只能前进，不能倒退；任一早于"已截止"的状态可直接置为"已截止"（错过即事实）
 *    非法跳转在服务层拒绝（409），并写入 history 留痕
 * 2) 帖子状态（posts.status）—— 先审后发
 *    草稿 → 待审核 → 已发布；管理员可把已发布置为已屏蔽
 *    审核未通过：待审核 → 草稿（附审核意见，作者改完重新提交）
 */

export const FAVORITE_FLOW = ['待报名', '已报名', '已缴费', '已截止', '已笔试', '已出分', '已进面', '已录用'];

export const FAVORITE_DESC = {
  待报名: '已收藏，还没提交报考申请',
  已报名: '已在专题网站提交报考申请',
  已缴费: '已完成报名确认并缴费（这一步最容易被漏掉）',
  已截止: '相关截止时间已过或该环节已结束',
  已笔试: '已参加公共科目笔试',
  已出分: '笔试成绩已公布',
  已进面: '已进入面试名单',
  已录用: '已公示/已录用',
};

export function canTransitFavorite(from, to) {
  const i = FAVORITE_FLOW.indexOf(from);
  const j = FAVORITE_FLOW.indexOf(to);
  if (i === -1 || j === -1) return { ok: false, reason: '未知状态' };
  if (i === j) return { ok: false, reason: '状态未变化' };
  if (j === i + 1) return { ok: true };
  if (to === '已截止' && i < FAVORITE_FLOW.indexOf('已截止')) return { ok: true };
  if (j < i) return { ok: false, reason: `不能从「${from}」退回「${to}」，报名流程不可逆` };
  return { ok: false, reason: `不允许从「${from}」直接跳到「${to}」，需按顺序推进` };
}

export const POST_FLOW = ['draft', 'pending', 'published', 'blocked'];

export const POST_STATUS_LABEL = {
  draft: '草稿',
  pending: '待审核',
  published: '已发布',
  blocked: '已屏蔽',
};

export function canTransitPost(from, to, { isAdmin = false } = {}) {
  const deny = { ok: false, reason: `不允许从「${POST_STATUS_LABEL[from] || from}」变为「${POST_STATUS_LABEL[to] || to}」` };
  if (from === to) return { ok: false, reason: '状态未变化' };

  // 作者动作：草稿提交审核
  if (from === 'draft' && to === 'pending') return { ok: true };

  if (!isAdmin) {
    return { ok: false, reason: '先审后发：帖子需要管理员审核后才能公开，只有管理员可以改变审核状态' };
  }

  // 管理员动作
  if (from === 'pending' && to === 'published') return { ok: true };
  if (from === 'pending' && to === 'draft') return { ok: true };   // 审核未通过，退回作者修改
  if (from === 'published' && to === 'blocked') return { ok: true };
  if (from === 'blocked' && to === 'published') return { ok: true }; // 误判可恢复
  return deny;
}

/** 反馈状态：待处理 → 已采纳 → 已修复 */
export const FEEDBACK_FLOW = ['待处理', '已采纳', '已修复'];

export function canTransitFeedback(from, to) {
  if (from === to) return { ok: false, reason: '状态未变化' };
  const i = FEEDBACK_FLOW.indexOf(from);
  const j = FEEDBACK_FLOW.indexOf(to);
  if (i === -1 || j === -1) return { ok: false, reason: '未知状态' };
  if (j > i) return { ok: true };
  return { ok: false, reason: '反馈状态不支持回退' };
}
