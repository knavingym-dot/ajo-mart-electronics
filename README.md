# Ajo Mart — Full-Stack Electronics E-Commerce Application

Ajo Mart is a full-stack electronics store inspired by Amazon and Flipkart, built with **React 19**, **Tailwind CSS**, **Express**, and **PostgreSQL (Drizzle ORM)**.

## Catalog & Assets
- **216 unique, non-repeating electronics products** across **12 departments** (18 products per category: Smartphones, Laptops & Computers, Smart TVs & Home Entertainment, Audio/Headphones/Speakers, Smartwatches & Wearables, Cameras & Photography Gear, Tablets & E-Readers, Gaming Consoles & Accessories, Large Home Appliances, Kitchen Electronics, Smart Home & Networking, and Computer Peripherals & Power Accessories).
- Every product has a unique title, model number, brand, MRP/selling price, discount percentage, rating, warranty info, technical specifications (`keySpecs`), 1-to-1 primary product asset, and 3-view gallery on the Product Detail Page.

## Database Setup (`database.sql` & Drizzle)
1. Configure your PostgreSQL environment variables in `.env` based on `.env.example` (`SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SESSION_SECRET`, optional `ADMIN_PASSCODE`).
2. Push the schema via Drizzle (`npx drizzle-kit push --config=src/db/drizzle.config.ts`) or run the included `/database.sql` script directly against PostgreSQL:
   ```bash
   psql -h "$SQL_HOST" -U "$SQL_USER" -d "$SQL_DB_NAME" -f database.sql
   ```
3. On first catalog API request, `ensureCatalogSeeded()` automatically ensures all 216 products, promo coupons (`ELECTRO10`, `SAVE2000`, `MEGA5000`), and initial customer reviews exist in PostgreSQL idempotently.

## Running the App
```bash
npm install
npm run dev    # Starts Express + Vite dev server on port 3000
npm run build  # Builds production bundle into dist/
npm start      # Runs server.ts
```

## Authentication, RBAC & Admin Access
- Public sign-up (`POST /api/auth/signup`) always creates a standard `User` account with `scrypt`-hashed passwords and HTTP-only signed session cookies.
- To activate **Admin Console** (`/admin`) access:
  - **First-Run Bootstrap:** When zero `Admin` accounts exist in the database, a signed-in user can activate Admin role from **Account Settings** (`POST /api/auth/claim-admin`).
  - **Passcode Promotion:** Once an Admin exists, set `ADMIN_PASSCODE` in environment secrets to authorize additional admin promotions, or promote users directly inside **Admin Console -> Users**.

## Simulated Payment Notice
Checkout uses clearly labeled simulated payment options (`Simulated Card`, `Simulated UPI`, and `Cash on Delivery`). Orders validate inventory atomically inside a PostgreSQL transaction and support 6-stage fulfillment tracking (`Placed` -> `Confirmed` -> `Packed` -> `Shipped` -> `Out for Delivery` -> `Delivered`) plus printable itemized invoices.
