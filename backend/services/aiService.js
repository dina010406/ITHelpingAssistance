
const { getRedis } = require("../config/redis");

const knowledgeBase = [
  {
    title: "WiFi Connection Problems",
    keywords: ["wifi", "internet", "network", "connection"],
    steps: [
      "Check whether WiFi is enabled.",
      "Restart your router.",
      "Forget the network and reconnect.",
      "Check whether other devices have internet.",
      "Contact IT support if the issue continues."
    ]
  },
  {
    title: "Computer Running Slowly",
    keywords: ["slow", "computer", "laptop", "performance"],
    steps: [
      "Restart your computer.",
      "Close unnecessary applications.",
      "Check available storage.",
      "Scan for malware.",
      "Contact IT support."
    ]
  },
  {
    title: "Password and Login Problems",
    keywords: ["password", "login", "account", "access"],
    steps: [
      "Check your username and password.",
      "Check Caps Lock.",
      "Use the official password reset process.",
      "Contact IT support if your account remains locked."
    ]
  },
  {
    title: "Printer Problems",
    keywords: ["printer", "printing", "print", "paper"],
    steps: [
      "Check printer power.",
      "Check paper and ink levels.",
      "Verify the printer connection.",
      "Restart the printer.",
      "Contact IT support."
    ]
  }
];

const findSolution = async (issue) => {
  const redis = getRedis();
  const cacheKey = `troubleshoot:${issue.toLowerCase().trim()}`;

  if (redis && redis.isReady) {
    try {
      const cached = await redis.get(cacheKey);

      if (cached) {
        return { ...JSON.parse(cached), cached: true };
      }
    } catch (error) {
      console.error("Redis read error:", error.message);
    }
  }

  const words = issue.toLowerCase().split(/[^a-z0-9]+/);

  let bestMatch = null;
  let highestScore = 0;

  for (const article of knowledgeBase) {
    const score = article.keywords.filter(
      keyword => words.includes(keyword)
    ).length;

    if (score > highestScore) {
      highestScore = score;
      bestMatch = article;
    }
  }

  const result = bestMatch
    ? {
        found: true,
        title: bestMatch.title,
        steps: bestMatch.steps,
        cached: false
      }
    : {
        found: false,
        message: "No matching guide found. Please contact IT support.",
        cached: false
      };

  if (redis && redis.isReady) {
    try {
      await redis.setEx(cacheKey, 600, JSON.stringify(result));
    } catch (error) {
      console.error("Redis write error:", error.message);
    }
  }

  return result;
};

module.exports = { findSolution };
