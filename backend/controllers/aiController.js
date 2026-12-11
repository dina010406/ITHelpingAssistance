
const { findSolution } = require("../services/aiService");

const troubleshoot = async (req, res) => {
  try {
    const { issue } = req.body;

    if (!issue || typeof issue !== "string" || issue.trim().length < 5) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid technical issue."
      });
    }

    console.log("AI troubleshooting request:", issue);

    const ragResult = await findSolution(issue.trim());

    console.log("RAG SERVICE RESULT:", JSON.stringify(ragResult, null, 2));

    if (!ragResult || typeof ragResult !== "object") {
      throw new Error("The RAG service returned an invalid response.");
    }

    // Handle the case where no knowledge documents are available.
    if (ragResult.found === false) {
      return res.status(200).json({
        success: true,
        result: {
          found: false,
          solution:
            ragResult.message ||
            "No matching knowledge document was found. Please ask an administrator to upload troubleshooting documents.",
          source: "Local Document RAG (Ollama)",
          sources: []
        }
      });
    }

    const solution =
      ragResult.solution ||
      ragResult.answer ||
      ragResult.text ||
      ragResult.response ||
      "";

    if (typeof solution !== "string" || !solution.trim()) {
      console.error("RAG returned no solution:", ragResult);

      return res.status(502).json({
        success: false,
        message: "The AI generated no readable answer. Please check the Ollama service and try again."
      });
    }

    const finalResult = {
      found: true,
      solution: solution.trim(),
      source: ragResult.source || "Local Document RAG (Ollama)",
      sources: Array.isArray(ragResult.sources)
        ? ragResult.sources
        : []
    };

    console.log("AI ANSWER GENERATED SUCCESSFULLY.");

    return res.status(200).json({
      success: true,
      message: "Troubleshooting guidance generated successfully.",
      result: finalResult
    });

  } catch (error) {
    console.error("AI troubleshooting error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "AI troubleshooting failed."
    });
  }
};

module.exports = { troubleshoot };
