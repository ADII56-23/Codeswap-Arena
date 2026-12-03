const express = require('express');
const router = express.Router();
const swapController = require('../controllers/swapController');
const { authenticate, requireOrganizer } = require('../middleware/auth');
const { checkRoundAccess } = require('../middleware/contestGuard');

router.use(authenticate, requireOrganizer);

router.get('/:id/swaps', checkRoundAccess('configure_swaps'), swapController.getRoundSwaps);
router.post('/:id/swaps/draft', checkRoundAccess('configure_swaps'), swapController.generateDraftMappings);
router.post('/:id/swaps/validate', checkRoundAccess('configure_swaps'), swapController.validateMappings);
router.post('/:id/swaps/publish', checkRoundAccess('configure_swaps'), swapController.publishRoundSwaps);

module.exports = router;
