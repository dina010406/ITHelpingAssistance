
const Ticket = require("../models/Ticket");

// CREATE TICKET
const createTicket = async (req, res, next) => {
  try {
    const { title, description, category, priority } = req.body;

    const ticket = await Ticket.create({
      title,
      description,
      category,
      priority,
      createdBy: req.user._id
    });

    res.status(201).json({
      success: true,
      message: "Ticket created successfully",
      ticket
    });
  } catch (error) {
    next(error);
  }
};

// GET TICKETS
const getTickets = async (req, res, next) => {
  try {
    const filter = {};

    if (req.user.role === "user") {
      filter.createdBy = req.user._id;
    } else if (req.user.role === "technician") {
      filter.$or = [
        { assignedTo: req.user._id },
        { createdBy: req.user._id }
      ];
    }

    if (req.query.status) {
      filter.status = req.query.status;
    }

    const tickets = await Ticket.find(filter)
      .populate("createdBy", "name email")
      .populate("assignedTo", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: tickets.length,
      tickets
    });
  } catch (error) {
    next(error);
  }
};

// GET SINGLE TICKET
const getTicketById = async (req, res, next) => {
  try {
    const ticket = await Ticket.findById(req.params.id)
      .populate("createdBy", "name email")
      .populate("assignedTo", "name email");

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found"
      });
    }

    const isOwner =
      ticket.createdBy._id.toString() === req.user._id.toString();

    const isAssigned =
      ticket.assignedTo &&
      ticket.assignedTo._id.toString() === req.user._id.toString();

    if (
      req.user.role === "user" && !isOwner ||
      req.user.role === "technician" && !isOwner && !isAssigned
    ) {
      return res.status(403).json({
        success: false,
        message: "You cannot access this ticket"
      });
    }

    res.status(200).json({
      success: true,
      ticket
    });
  } catch (error) {
    next(error);
  }
};

// UPDATE TICKET
const updateTicket = async (req, res, next) => {
  try {
    const ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found"
      });
    }

    const isOwner =
      ticket.createdBy.toString() === req.user._id.toString();

    const isAssigned =
      ticket.assignedTo &&
      ticket.assignedTo.toString() === req.user._id.toString();

    const isAdmin = req.user.role === "admin";
    const isTechnician = req.user.role === "technician";

    if (!isAdmin && !isAssigned && !(isOwner && req.user.role === "user")) {
      return res.status(403).json({
        success: false,
        message: "You cannot update this ticket"
      });
    }

    const allowedFields =
      req.user.role === "user"
        ? ["title", "description", "category"]
        : ["title", "description", "category", "priority", "status", "resolution"];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        ticket[field] = req.body[field];
      }
    }

    if (
      ticket.status === "Resolved" ||
      ticket.status === "Closed"
    ) {
      ticket.resolvedAt = new Date();
    } else {
      ticket.resolvedAt = null;
    }

    await ticket.save();

    res.status(200).json({
      success: true,
      message: "Ticket updated successfully",
      ticket
    });
  } catch (error) {
    next(error);
  }
};

// DELETE TICKET
const deleteTicket = async (req, res, next) => {
  try {
    const ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found"
      });
    }

    const isOwner =
      ticket.createdBy.toString() === req.user._id.toString();

    if (req.user.role !== "admin" && !isOwner) {
      return res.status(403).json({
        success: false,
        message: "You cannot delete this ticket"
      });
    }

    await ticket.deleteOne();

    res.status(200).json({
      success: true,
      message: "Ticket deleted successfully"
    });
  } catch (error) {
    next(error);
  }
};
const assignTicket = async (req, res, next) => {
  try {
    const { technicianId } = req.body;

    if (!technicianId) {
      return res.status(400).json({
        success: false,
        message: "Technician ID is required"
      });
    }

    const User = require("../models/User");

    const technician = await User.findOne({
      _id: technicianId,
      role: "technician",
      isActive: true
    });

    if (!technician) {
      return res.status(404).json({
        success: false,
        message: "Active technician not found"
      });
    }

    const ticket = await Ticket.findByIdAndUpdate(
      req.params.id,
      { assignedTo: technician._id },
      { new: true, runValidators: true }
    ).populate("createdBy assignedTo", "name email role");

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found"
      });
    }

    res.status(200).json({
      success: true,
      message: "Ticket assigned successfully",
      ticket
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createTicket,
  getTickets,
  getTicketById,
  updateTicket,
  deleteTicket,
  assignTicket
};
