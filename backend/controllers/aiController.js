
const { findSolution } = require("../services/aiService");

const troubleshoot = (req, res) => {
  const { issue } = req.body;

  if (!issue || typeof issue !== "string" || issue.trim().length < 5) {
    return res.status(400).json({
      success: false,
      message: "Please provide a valid issue description."
    });
  }

  const result = findSolution(issue);

  res.status(200).json({
    success: true,
    message: result.found
      ? "Troubleshooting suggestions generated."
      : result.message,
    result
  });
};

module.exports = { troubleshoot };
