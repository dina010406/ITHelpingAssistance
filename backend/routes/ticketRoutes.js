
const express = require("express");

const {
  createTicket,
  getTickets,
  getTicketById,
  updateTicket,
  deleteTicket,
  assignTicket
} = require("../controllers/ticketController");

const {
  protect,
  authorize
} = require("../middleware/authMiddleware");

const { validateTicket } = require("../middleware/validateMiddleware");

const router = express.Router();

// All ticket routes require login
router.use(protect);

// Create and view tickets
router.route("/")
  .post(validateTicket, createTicket)
  .get(getTickets);

// Assign a ticket (admin only)
router.put("/:id/assign", authorize("admin"), assignTicket);

// View, update and delete individual tickets
router.route("/:id")
  .get(getTicketById)
  .put(validateTicket, updateTicket)
  .delete(deleteTicket);

module.exports = router;
