# User guide — QR Tracker

QR Tracker is a free tool for creating QR codes and seeing how they are used: **no account
required, no personal data collected**.

👉 <https://titouanlegourrierec.github.io/qr-tracker/> — or first look at an
[example dashboard](https://titouanlegourrierec.github.io/qr-tracker/#/demo) with made-up
data.

## Create a QR code

1. Open the **Create** page.
2. Paste the destination address (your web page, a form, a document…). `example.org/page`
   is fine: `https://` is added for you.
3. Give it a name if you want to find it later ("Hallway poster, building B"). Only you see
   it.
4. Click **Create QR code** (an anti-bot check runs automatically).

The page then shows **Your QR code is ready**, in two parts.

**Print it**: the QR code with a recap of its name, where it leads and its **QR code link**
(the short address inside the QR code, …/r/ followed by 7 characters). From there:

- **Download PNG (for print)** (1024 px) or **Download SVG** (vector, for designers);
- **Print a poster**: a page with the QR code in large, a headline ("Scan me" by default),
  an optional line of text and, if you want, the website it leads to. Print it, or choose
  "Save as PDF" in the print window.

**Keep your private dashboard link** ⚠️: it opens the QR code's statistics and settings.
There is no account, so this link is the only way back and it cannot be recovered; keep it
private, since anyone who has it can change or delete the QR code. Bookmark it or keep it in
your notes or password manager, then tick **I have saved my dashboard link**; until you do,
your browser asks for confirmation before you close or reload the page. (The link ends with
the QR code's **secret key**; _Show the secret key on its own_ gives it separately.)

The QR code is also added to **My QR codes**, but only in the browser where you created it.
If your browser refuses (private browsing, full storage), the page says so, and **Create
another QR code** asks before leaving.

## My QR codes

One card per QR code created in this browser: its name, where it leads, its number of scans
and last scan, and whether it is disabled. **Statistics** opens its dashboard; **Download**
gives the PNG again; **Remove from list** forgets it in this browser only (the QR code keeps
working, but without its dashboard link you cannot see its statistics again).

- **Open a QR code from its link**: paste a dashboard link — made in another browser, or a
  read-only link someone shared — to open it. If you only have the 7-character code and the
  secret key, follow _I have the 7-character code and the secret key instead_.
- **Keep this list safe**: the list lives only in this browser, and clearing your browsing
  data deletes it. **Save a backup** downloads it as a file; **Restore a backup** brings it
  back, here or in another browser.

## View the statistics

Open your **dashboard link**, or click _Statistics_ on a card in **My QR codes**.

The top of the dashboard recalls which QR code it is, where it leads and its QR code link,
with the same download and poster buttons as after creation, and **Manage** (see below).

The numbers come next: scans; **visitors**, each counted once per day (to protect privacy
nobody is recognized from one day to the next, so someone who scans on three days counts
three times); the first and last scan. Then scans per day and per hour; the hour-of-day
and day-of-week patterns; a world map of scan locations (zoom and drag it); and the top
countries, cities, devices, operating systems, browsers and languages. Until the first scan,
the dashboard just says **No scans yet**.

Choose the period with **7 days**, **30 days**, **All time** or **Custom** (two dates).
**More options** holds:

- **Include bots and link previews**: apps such as WhatsApp or Slack open links to show a
  preview, and search engines crawl them; they are left out unless you tick this box;
- **Export scans (CSV)**: the anonymized per-scan data for Excel, R or Python, for the same
  days as the dashboard but with each scan's time in UTC (`scanned_at`, ending in `Z`);
- the time zone used: your browser's, as is the date format.

## Edit or delete

**Manage** (at the top of the dashboard) leads to the management panel, where you can:

- **change the destination** without reprinting: the same QR code opens the new address;
- **disable** the link for a while (scans show a "link disabled" page), then re-enable it;
- **add it to My QR codes**, when you opened the dashboard from a link in a browser that
  did not have it yet;
- **permanently delete** the QR code and all its statistics, after a confirmation. This
  cannot be undone and the printed QR code stops working; **My QR codes** then confirms the
  deletion.

## Share the statistics

To show the statistics to someone (a colleague, a client) without letting them change or
delete your QR code: in the management panel, under **Share the statistics (read-only)**,
click **Create a read-only link** and copy it. Whoever opens it sees the dashboard and can
export the CSV, but has no management panel.

**Replace the read-only link** gives a new one (the previous link stops working); **Revoke**
turns it off. Both ask for confirmation first. Your browser keeps the read-only link with the
QR code in **My QR codes** and in its backup file. In another browser, or if the link shown
no longer works because it was replaced elsewhere, replace it to get a new one.

## Report a QR code

If a QR code made with this service leads to a scam, malware or other harmful content, open
**Report abuse** (at the bottom of every page), paste the QR code link your phone showed
(…/r/ followed by 7 characters) and pick what is wrong. Reports are reviewed and harmful
links are blocked for everyone. Reporting needs no account and does not record who you are.

Destinations known to Google Safe Browsing as phishing or malware are refused when a QR code
is created or edited.

## Printing tips

- Print from the **PNG** (1024 px), the **SVG** or the **poster**.
- Keep a white margin around the QR code, and test it with your phone before printing at
  scale (your own scans count too).

## Privacy at a glance

No IP address or persistent identifier is ever kept; scan data is anonymous and deleted
after 12 months. Details: the site's **Privacy** page.

## Having trouble?

Write to <titouanlegourrierec@kaist.ac.kr> or open an
[issue](https://github.com/titouanlegourrierec/qr-tracker/issues).
