
const mongoose = require("mongoose");

const ticketSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Ticket title is required"],
      trim: true,
      minlength: 5,
      maxlength: 120
    },

    description: {
      type: String,
      required: [true, "Issue description is required"],
      trim: true,
      minlength: 10,
      maxlength: 2000
    },

    category: {
      type: String,
      required: [true, "Ticket category is required"],
      enum: [
        "Hardware",
        "Software",
        "Network",
        "Account Access",
        "Other"
      ]
    },

    priority: {
      type: String,
      enum: ["Low", "Medium", "High", "Critical"],
      default: "Medium"
    },

    status: {
      type: String,
      enum: [
        "Open",
        "In Progress",
        "Waiting for User",
        "Resolved",
        "Closed"
      ],
      default: "Open"
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    resolution: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: ""
    },

    resolvedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Improve common ticket searches
ticketSchema.index({ status: 1, priority: 1 });
ticketSchema.index({ createdBy: 1, createdAt: -1 });
ticketSchema.index({ assignedTo: 1, status: 1 });

const Ticket = mongoose.model("Ticket", ticketSchema);

module.exports = Ticket;
