const { fail } = require('../utils/validation');
async function prepare(file) {
  const b = file.buffer;
  const pdf = b.subarray(0,5).toString() === '%PDF-';
  const png = b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const jpeg = b[0] === 255 && b[1] === 216 && b[2] === 255;
  if (pdf) return { buffer:b, mimetype:'application/pdf' };
  if (!png && !jpeg) fail('Only valid JPEG, PNG and PDF invoices are supported.',415);
  try {
    const sharp = require('sharp');
    return { buffer:await sharp(b,{limitInputPixels:25000000}).rotate().resize({width:2200,height:2200,fit:'inside',withoutEnlargement:true}).normalize().jpeg({quality:92}).toBuffer(), mimetype:'image/jpeg' };
  } catch { fail('Could not read the invoice image. Try a clearer JPEG or PNG.',422); }
}
async function optionalOCR(file) {
  if (process.env.INVOICE_TESSERACT !== 'true' || file.mimetype === 'application/pdf') return '';
  const { createWorker } = require('tesseract.js');
  let worker;
  try { worker = await createWorker('eng'); const result = await worker.recognize(file.buffer); return result.data.text; }
  catch { return ''; }
  finally { if (worker) await worker.terminate(); }
}
module.exports = { prepare, optionalOCR };
