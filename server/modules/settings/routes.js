import { Router } from 'express';
import { requireCapability } from '../../lib/auth-context.js';
import { send } from '../../lib/envelope.js';
import { getSettings } from '../../lib/settings.js';
import { updateSettings } from './service.js';

const router = Router();
export default router;

const META = { source: 'settings', sourceLabel: 'Global thresholds' };

/** The thresholds in force. Everybody may read them, because every prediction names the ones it used. */
router.get('/settings', async (req, res) => {
  send(res, await getSettings(), META);
});

router.get('/admin/settings', requireCapability('admin'), async (req, res) => {
  send(res, await getSettings(), META);
});

router.patch('/admin/settings', requireCapability('admin'), async (req, res) => {
  send(res, await updateSettings(req.user.id, req.body ?? {}), META);
});
