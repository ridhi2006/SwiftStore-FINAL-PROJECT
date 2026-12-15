# SwiftStore
     
Open this folder in VS Code. Use Node.js 22 and a running MongoDB instance.

1. In the first PowerShell terminal, run `cd backend`, then `npm install`. Copy `.env.example` to `.env` if setting up a new environment. Preserve your existing private settings.
2. Set `MONGODB_URI` and `JWT_SECRET` in the backend environment. Generate a random secret with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. Run `npm start`.
3. In a second terminal, run `cd swiftstore-frontend`, `npm install`, and `npm run dev`. Visit http://localhost:5500.
4. Choose a location, open Login / Create account, register, then sign in. Signup creates a customer. Passwords use bcrypt cost 12. Sessions expire after 15 minutes. Browser-only demo accounts must register again.

Staff accounts require an administrator to verify the user and set the corresponding MongoDB users document's role to OWNER with shopIds containing the assigned shop ID, or RIDER with riderId containing the assigned rider profile ID. Existing orders lacking a verified customerId need administrator reconciliation before customer access. Razorpay test credentials are optional for password login and cash-on-delivery.

## Enable real invoice extraction

Create a Gemini API key at https://aistudio.google.com/apikey and set these in `backend/.env`:

```dotenv
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-3.8-flash
INVOICE_TESSERACT=false
```

Model availability depends on the API project. If your key does not have access to this model, choose a supported multimodal model with structured output from your project's model list. Restart the backend after changes. Upload a clear JPEG, PNG or PDF (8 MB maximum), or use the camera file picker on a supported mobile browser. Uploaded bills are sent to Google's Gemini API; obtain the appropriate permission before sending business documents. Extraction is not guaranteed correct: confirm every line, pack count, invoice identity and received quantities before committing. No raw invoices are kept by default, only extracted metadata and a hash. Tesseract.js can be enabled as an optional English OCR prepass for images (first run may download language data); Gemini still performs structured extraction. PDFs bypass Sharp and Tesseract, and are sent directly to Gemini.

## Enable MongoDB (recommended for this project)

Create a MongoDB Atlas cluster or run MongoDB locally. Add a connection string in `backend/.env`:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017
MONGODB_DB=swiftstore
```

For Atlas, use its own `mongodb+srv://...` connection string and database user. Restart Node. The backend seeds the original store catalogue into `demo_state` if absent. MongoDB writes use a single-document compare-and-swap revision check so invoice, ledger and inventory/order changes commit together, even when concurrent requests arrive. Standalone MongoDB works; a replica set is not required by this demo design. The aggregate has MongoDB's document-size limit and is unsuitable for an unbounded production catalogue; use normalized collections and transactions at scale.

The inventory module alone can use `backend/runtime/store.json` (serialized writes and atomic rename, single backend process only). This makes the feature easy to demo without an external database. Switching storage modes starts a separate database; no automatic import of earlier browser-only orders or local-file data is performed. Back up old demo data if needed. Do not delete runtime data unless intentionally resetting the demo.

## Optional private S3 bill archive

Set `INVOICE_S3_BUCKET` and `AWS_REGION` in the backend environment and provide AWS credentials via the standard SDK credentials chain (IAM role or local AWS profile). The bucket must be private; allow only the required PutObject permission under `invoices/`. The backend archives the preprocessed image or original PDF with server-side encryption; it stores the S3 object key in the invoice record. There is no public bill URL or download route. Leave the bucket blank to avoid storing raw bills. Configure your own retention policies.

## Architecture

```text
React vendor dashboard → Multer upload → Sharp / optional Tesseract
                                      → Gemini structured JSON extraction
                                      → Fuse.js + exact/saved product mapping
                                      → Vendor receipt confirmation
                                      → Shared stock/order store (MongoDB or local file)
                                      → Socket.IO invalidation → React customer storefront
```

```text
backend/
  controllers/invoiceController.js
  data/seed.json
  middleware/uploadMiddleware.js
  models/store.js
  routes/{commerceRoutes,invoiceRoutes,inventoryRoutes}.js
  routes/{locationRoutes,otpRoutes,paymentRoutes}.js   # Original integrations
  services/{aiExtractionService,ocrService,billStorageService}.js
  services/{productMatchingService,stockUpdateService,orderService}.js
  utils/{validation,duplicateDetector,unitConverter}.js
  tests/inventory.test.js
  server.js
swiftstore-frontend/src/
  features/inventory/{SmartInventory.jsx,inventory.css}
  services/{commerce-service,invoice-service,api}.js
  pages/OwnerPage.jsx
  app/                             # Existing React controller/navigation
  components/, pages/, features/  # Existing features retained
```

