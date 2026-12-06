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

### Update: reservations page, no-show release, arrival to order, stock prices
- Reservations is a normal page in the sidebar (under Tables), not a popup. Only the table-layout picker is a popup.
- A booked table is held from X minutes before (15 to 90) and released automatically Y minutes after the booking time (5 to 60) if the guests have not arrived; the booking is marked no-show.
- Held tables show a blue dashed outline and a blue tag. Red is only used for a held table that is still occupied.
- Tapping a held table in New order > Dine-in offers "NAME arrived: start order". That seats the party, selects the table, puts their name on the order and opens the menu.
- Stock > ⚙ has a Price (per kg, litre or piece). Waste cost is now worked out from it (500 g at Rs. 1200/kg = Rs. 600). If no price is set it falls back to the last restock cost.
- "What to order today" is now a list popup (finished, low, order soon, with amounts, what to buy and an estimated cost). The WhatsApp text is only made if you press Share.
- The Price filter was removed from New order.

### Close day files
- "Download today's Excel report" is the readable file. The backup file is JSON for restoring only and is now named ..._BACKUP_for_restore_DATE.json.
- If only one file downloads, the browser blocked the second one. Choose "Allow multiple downloads" for the manager site.

### Edit and delete (new)
- Waste and Restock pages: every entry has Edit and Delete. Waste delete asks whether to put the food back in stock. Restock edit/delete corrects stock and the matching Expenses entry. Deleting shows an Undo.
- Reservations: Edit details (name, phone, guests, note) on live bookings; History shows "Put back as confirmed" for no-show, cancelled and declined bookings.
- Upload the new extras.js together with index.html and reservations.js.
