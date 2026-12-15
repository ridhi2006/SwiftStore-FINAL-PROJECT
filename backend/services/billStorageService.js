// Optional private S3 archival. Without a bucket, only extracted metadata is saved.
async function archiveBill(shopId, hash, file) {
  if (!process.env.INVOICE_S3_BUCKET) return null;
  const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
  const client = new S3Client({ region: process.env.AWS_REGION || 'ap-south-1' });
  const suffix = file.mimetype === 'application/pdf' ? 'pdf' : 'jpg';
  const key = `invoices/${encodeURIComponent(shopId)}/${hash}.${suffix}`;
  try {
    await client.send(new PutObjectCommand({ Bucket:process.env.INVOICE_S3_BUCKET,Key:key,Body:file.buffer,ContentType:file.mimetype,ServerSideEncryption:'AES256' }));
    return key;
  } catch { throw Object.assign(new Error('Private invoice archive failed. Check S3 configuration.'),{status:502}); }
  finally {client.destroy();}
}
module.exports={archiveBill};
