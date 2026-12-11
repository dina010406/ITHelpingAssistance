
const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const ticketRoutes = require("./routes/ticketRoutes");
const aiRoutes = require("./routes/aiRoutes");
const apiLimiter = require("./middleware/rateLimiter");
const documentRoutes = require("./routes/documentRoutes");
const app = express();

app.use(cors());
app.use(express.json({ limit: "10kb" }));
app.use("/api/ai", aiRoutes);
app.use("/api", apiLimiter);
app.use("/api/documents", documentRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "IT Helpdesk Assistance API is running"
  });
});

// Application routes
app.use("/api/auth", authRoutes);
app.use("/api/tickets", ticketRoutes);

// Not found handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.originalUrl}`
  });
});

// Global error handler
app.use((error, req, res, next) => {
  console.error(error);

  res.status(error.statusCode || 500).json({
    success: false,
    message: error.statusCode
      ? error.message
      : "Internal server error"
  });
});

module.exports = app;
