# HOW TO RUN YOUR WMS PROJECT

## STEP 1 — Open terminal in the backend folder
Right-click the `backend` folder → "Open in Terminal"
(or cd into it: cd wms-project/backend)

## STEP 2 — Install packages (do this ONLY ONCE)
npm install

## STEP 3 — Set up the database (do this ONLY ONCE)
Make sure PostgreSQL is running, then run:
psql -U postgres -d inventory -f schema.sql

If it asks for a password, type: megh380

## STEP 4 — Start the server (do this every time)
node server.js

You should see:
  🚀 WMS Server running!
  👉 Open your app: http://localhost:5000

## STEP 5 — Open your app
Go to: http://localhost:5000
That's it! You'll see your login page.

---

## IF YOU GET AN ERROR:

"ECONNREFUSED" → PostgreSQL is not running. Start it first.
"password authentication failed" → Open .env file and fix DB_PASSWORD
"relation does not exist" → You skipped Step 3. Run the schema.sql command.
"Cannot find module" → You skipped Step 2. Run npm install.
