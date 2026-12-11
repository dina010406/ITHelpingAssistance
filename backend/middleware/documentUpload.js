
const multer = require("multer");

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024
  },
  fileFilter: (req, file, callback) => {
    const allowed = /\.(pdf|txt)$/i.test(file.originalname);

    if (!allowed) {
      return callback(new Error("Only PDF and TXT files are allowed."));
    }

    callback(null, true);
  }
});

module.exports = upload;

