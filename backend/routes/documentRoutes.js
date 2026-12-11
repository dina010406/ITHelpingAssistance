
const express = require("express");
const router = express.Router();

const { protect, authorize } = require("../middleware/authMiddleware");
const upload = require("../middleware/documentUpload");

const {
  uploadDocument,
  getDocuments
} = require("../controllers/documentController");

router.use(protect);

// Admins and technicians can manage the knowledge base.
router.post(
  "/upload",
  authorize("admin", "technician"),
  upload.single("document"),
  uploadDocument
);

router.get(
  "/",
  authorize("admin", "technician"),
  getDocuments
);

module.exports = router;
