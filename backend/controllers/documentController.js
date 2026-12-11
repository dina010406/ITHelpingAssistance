
const pdfParse = require("pdf-parse");
const {
  ingestDocument,
  listDocuments
} = require("../services/ragService");

const uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a PDF or TXT document."
      });
    }

    let extractedText = "";

    if (req.file.originalname.toLowerCase().endsWith(".pdf")) {
      const pdfData = await pdfParse(req.file.buffer);
      extractedText = pdfData.text;
    } else {
      extractedText = req.file.buffer.toString("utf8");
    }

    if (!extractedText.trim()) {
      return res.status(400).json({
        success: false,
        message: "No readable text was found in this document."
      });
    }

    const result = await ingestDocument(
      req.file.originalname,
      extractedText
    );

    return res.status(201).json({
      success: true,
      message: "Document processed and added to the knowledge base.",
      document: result
    });
  } catch (error) {
    console.error("Document upload error:", error.message);

    return res.status(500).json({
      success: false,
      message: error.message || "Document processing failed."
    });
  }
};

const getDocuments = async (req, res) => {
  try {
    const documents = await listDocuments();

    return res.status(200).json({
      success: true,
      count: documents.length,
      documents
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Could not retrieve knowledge documents."
    });
  }
};

module.exports = {
  uploadDocument,
  getDocuments
};
