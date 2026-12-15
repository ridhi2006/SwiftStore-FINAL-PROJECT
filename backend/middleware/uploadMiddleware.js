const multer = require('multer');
const upload = multer({ storage:multer.memoryStorage(), limits:{fileSize:8*1024*1024, files:1, fields:3, parts:4} });
module.exports = upload.single('invoice');
