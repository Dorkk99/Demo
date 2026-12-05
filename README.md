# Richmo Pizzeria Manager
Upload EVERYTHING in this folder to GitHub (index.html, sync.js, sync-config.js, config.js, supabase-setup.sql, assets), then press Ctrl+F5.
Cloud sync (Supabase) is already set. Starter PINs: Owner 1111, Reception 2222.
Printing: pick the receipt printer, Margins None. Receipts are cut to the 80mm roll size.

## Reservations (new)
1. Supabase > SQL Editor > run `supabase-reservations.sql` once.
2. Upload `reservations.js` and the updated `index.html` with the other files.
3. New website bookings appear on **New order** as a red banner with a **Reservations** button (and a floating 🔔 button on every page, plus a beep).
4. Staff: Call the customer, pick a table and time, press Confirm. The customer's booking page updates by itself.
5. From 45 minutes before the confirmed time until 45 minutes after, that table cannot be picked for dine-in guests. If it is still occupied then, staff get a "Clear Table" warning. Press "Guests arrived" to seat the party (table turns busy).
