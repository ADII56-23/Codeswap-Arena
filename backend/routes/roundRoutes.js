const express = require('express');
const router = express.Router();
const roundController = require('../controllers/roundController');
const { authenticate, requireOrganizer } = require('../middleware/auth');
const { checkContestAccess, checkRoundAccess } = require('../middleware/contestGuard');

// Public / Participant readable round details
router.get('/rounds/:id', authenticate, checkRoundAccess('view_contest'), roundController.getRoundById);
router.get('/events/:id/rounds', authenticate, checkContestAccess('view_contest'), roundController.getRoundsByEvent);

// Organizer controlled mutations
router.post('/events/:id/rounds', authenticate, requireOrganizer, checkContestAccess('manage_rounds'), roundController.createRound);
router.patch('/rounds/:id', authenticate, requireOrganizer, checkRoundAccess('manage_rounds'), roundController.updateRound);
router.post('/rounds/:id/advance', authenticate, requireOrganizer, checkRoundAccess('manage_leaderboard'), roundController.decideAdvancement);
router.post('/rounds/:id/start', authenticate, requireOrganizer, checkRoundAccess('manage_rounds'), roundController.startRound);
router.post('/rounds/:id/pause', authenticate, requireOrganizer, checkRoundAccess('manage_rounds'), roundController.pauseRound);
router.post('/rounds/:id/resume', authenticate, requireOrganizer, checkRoundAccess('manage_rounds'), roundController.resumeRound);
router.post('/rounds/:id/lock', authenticate, requireOrganizer, checkRoundAccess('manage_rounds'), roundController.lockSubmissions);
router.post('/rounds/:id/end', authenticate, requireOrganizer, checkRoundAccess('manage_rounds'), roundController.endRound);
router.post('/rounds/:id/restart', authenticate, requireOrganizer, checkRoundAccess('manage_rounds'), roundController.restartRound);

module.exports = router;
