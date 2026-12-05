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

### Reservation tools (updated)
- Reservations > Choose table opens the floor layout as a popup. Tap a table to assign it. Tables already booked near that time show a red lock tag.
- Confirm + WhatsApp: saves the booking, then opens WhatsApp to the customer's number with the name, date, time, party size, table and branch already typed. Press send.
- Tables are held from 60 minutes before the booking time (changeable: 30/45/60/90) until 30 minutes after (15/30/45). Dine-in guests cannot take a held table; owner can override for 15 minutes.

### Update: sidebar, table fix, morning checklist
- Reservations now has its own button in the sidebar (under Tables) with a red count badge for new requests.
- New order > Dine-in: a table you tap but never order on is released again when you go back to the table picker, pick another table, or change the order type. Tables with orders are never released.
- First login of each new day shows a "Before you open" checklist with three things only: reservations (waiting requests and today's bookings), stock (finished and low items) and items to restock (with what to buy). It shows once per day for the whole shop.
