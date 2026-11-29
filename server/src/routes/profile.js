import { Router } from 'express';

const EDU = ['大专', '本科', '硕士', '博士', '其他'];
const POLITICAL = ['中共党员', '共青团员', '群众', '民主党派'];
const FRESH = ['yes', 'no', 'unsure'];

export default function profileRoutes(db) {
  const r = Router();

  const get = db.prepare('SELECT * FROM profiles WHERE user_id = ?');
  const upsert = db.prepare(`
    INSERT INTO profiles (user_id, education, degree, major, political, fresh_grad, graduation_year,
                          grassroots_years, grassroots_type, target_region, updated_at)
    VALUES (@user_id, @education, @degree, @major, @political, @fresh_grad, @graduation_year,
            @grassroots_years, @grassroots_type, @target_region, datetime('now'))
    ON CONFLICT(user_id) DO UPDATE SET
      education=excluded.education, degree=excluded.degree, major=excluded.major,
      political=excluded.political, fresh_grad=excluded.fresh_grad,
      graduation_year=excluded.graduation_year, grassroots_years=excluded.grassroots_years,
      grassroots_type=excluded.grassroots_type, target_region=excluded.target_region,
      updated_at=datetime('now')
  `);

  r.get('/profile', (req, res) => {
    const row = get.get(req.userId);
    res.json({
      profile: row || null,
      complete: Boolean(row && row.education && row.major && row.political && row.fresh_grad),
      options: { education: EDU, political: POLITICAL, fresh: [
        { value: 'yes', label: '2027届应届 / 择业期内未落实工作' },
        { value: 'no', label: '往届且已落实工作' },
        { value: 'unsure', label: '不确定，需要判断' },
      ] },
    });
  });

  r.put('/profile', (req, res) => {
    const b = req.body || {};
    if (b.education && !EDU.includes(b.education)) return res.status(400).json({ error: '学历选项不合法' });
    if (b.political && !POLITICAL.includes(b.political)) return res.status(400).json({ error: '政治面貌选项不合法' });
    if (b.fresh_grad && !FRESH.includes(b.fresh_grad)) return res.status(400).json({ error: '应届身份选项不合法' });

    const years = Number.parseInt(b.grassroots_years, 10);
    upsert.run({
      user_id: req.userId,
      education: b.education || null,
      degree: b.degree || null,
      major: (b.major || '').trim() || null,
      political: b.political || null,
      fresh_grad: b.fresh_grad || null,
      graduation_year: Number.parseInt(b.graduation_year, 10) || null,
      grassroots_years: Number.isFinite(years) ? Math.max(0, Math.min(40, years)) : 0,
      grassroots_type: b.grassroots_type || null,
      target_region: b.target_region || null,
    });
    res.json({ profile: get.get(req.userId), saved: true });
  });

  return r;
}
