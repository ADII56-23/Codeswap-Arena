const express = require('express');
const router = express.Router();
const assignmentController = require('../controllers/assignmentController');
const { authenticate, requireOrganizer } = require('../middleware/auth');
const { checkRoundAccess } = require('../middleware/contestGuard');

router.use(authenticate, requireOrganizer);

router.get('/:id/assignments', checkRoundAccess('configure_assignments'), assignmentController.getAssignments);
router.post('/:id/assignments', checkRoundAccess('configure_assignments'), assignmentController.assignChallenge);
router.post('/:id/assignments/bulk', checkRoundAccess('configure_assignments'), assignmentController.bulkAssign);
router.post('/:id/assignments/auto', checkRoundAccess('configure_assignments'), assignmentController.autoDistribute);
router.post('/:id/assignments/lock', checkRoundAccess('configure_assignments'), assignmentController.lockAssignments);

module.exports = router;
