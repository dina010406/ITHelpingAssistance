
const express = require("express");
const { troubleshoot } = require("../controllers/aiController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/troubleshoot", protect, troubleshoot);

module.exports = router;
