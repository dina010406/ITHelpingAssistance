
const validateTicket = (req, res, next) => {
  const { title, description, category, priority } = req.body;

  const allowedCategories = [
    "Hardware",
    "Software",
    "Network",
    "Account Access",
    "Other"
  ];

  const allowedPriorities = [
    "Low",
    "Medium",
    "High",
    "Critical"
  ];

  if (req.method === "POST") {
    if (!title || !description || !category) {
      return res.status(400).json({
        success: false,
        message: "Title, description and category are required"
      });
    }
  }

  if (title !== undefined &&
      (typeof title !== "string" ||
       title.trim().length < 5 ||
       title.trim().length > 120)) {
    return res.status(400).json({
      success: false,
      message: "Title must contain 5 to 120 characters"
    });
  }

  if (description !== undefined &&
      (typeof description !== "string" ||
       description.trim().length < 10 ||
       description.trim().length > 2000)) {
    return res.status(400).json({
      success: false,
      message: "Description must contain 10 to 2000 characters"
    });
  }

  if (category !== undefined &&
      !allowedCategories.includes(category)) {
    return res.status(400).json({
      success: false,
      message: "Invalid ticket category"
    });
  }

  if (priority !== undefined &&
      !allowedPriorities.includes(priority)) {
    return res.status(400).json({
      success: false,
      message: "Invalid ticket priority"
    });
  }

  next();
};

module.exports = { validateTicket };
