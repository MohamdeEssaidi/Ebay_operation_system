# Resell Tracker — Google Sheets Automation System

A fully automated 4-sheet Google Sheets system built with Apps Script to manage your reselling operation end-to-end — from deal research to listing, with permanent SKU tracking throughout.

---

## Overview

Resell Tracker removes the manual overhead of running a reselling business by automating the flow of products across four dedicated sheets. Every product you evaluate, purchase, and list is tracked with a unique SKU that never changes, never duplicates, and never depends on row positions.

---

## Sheets

### 1. Deals
Your research workspace. Evaluate potential products before committing to a purchase.

**Automation:** Profit and ROI recalculate instantly when any price field changes. Setting Status to `Purchased` silently moves the row to the Purchased sheet

---

### 2. Purchased
Tracks every item from order to delivery and handles SKU assignment.

**Automation:**
- `New Product` → generates a new unique SKU (e.g. `SKU-0001`) and registers it in SKU Master
- `Restock` → prompts you to select an existing SKU; Product Name auto-fills
- `Delivered` → silently moves the row to Ready to List

---

### 3. Ready to List
The main VA workspace for creating and publishing listings.

---

### 4. SKU Master
The permanent registry of every SKU ever created.
This sheet is the source of truth. It is written to automatically and should not be edited manually.

---

## SKU System

SKUs are the backbone of the entire system. Here is how they work:

- **Format:** `SKU-0001`, `SKU-0002`, … `SKU-9999+`
- **Generation:** The counter is stored in Google's Document Properties — completely independent of row numbers or sheet structure
- **Collision-safe:** Every new SKU is checked against the full SKU Master before being assigned
- **Permanent:** Once created, a SKU is never modified, reassigned, or deleted
- **Restock flow:** Restocking an existing product reuses its original SKU — no duplicates, full history continuity

---

## Automation Flow

```
Deals
  └─ Status = "Purchased"
        │
        ▼
    Purchased  ──────────────────────────► SKU Master
        │           (New Product: new SKU)
        │           (Restock: existing SKU)
        │
        └─ Delivery Status = "Delivered"
                │
                ▼
          Ready to List
```

All transitions happen silently in the background.

---

## Setup

**Requirements**
- A Google account
- A blank Google Spreadsheet

**Steps**

1. Open your Google Spreadsheet
2. Go to **Extensions → Apps Script**
3. Delete any existing code in the editor
4. Paste the full contents of `ResellTracker_AppScript.gs`
5. Save with `Ctrl + S`
6. In the function dropdown, select `setupSheets` and click **Run ▶**
7. Grant the required permissions when prompted
8. Reload your spreadsheet

All four sheets will be created with headers, dropdowns, styling, and frozen rows. The **📦 Resell Tracker** menu will appear in your menu bar.

---

## Menu Options

The custom menu gives you manual controls for common tasks:

| Option | What it does |
|---|---|
| Setup All Sheets | Creates and configures all sheets (run once) |
| Recalculate All Deals | Refreshes profit and ROI on every Deals row |
| Refresh SKU Dropdown | Shows a count of registered SKUs |
| View SKU Master | Navigates to the SKU Master sheet |
| Force Move Selected Deal → Purchased | Manually triggers the move for the selected row |

---

## Design Principles 

- **Batch API calls** — all reads and writes are batched to avoid Apps Script timeouts
- **Row-number independent** — SKU counters and row detection never rely on position
- **Non-destructive** — moving a row to the next sheet preserves all original data
- 
---

## Notes

- The `onEdit` trigger fires automatically on every edit — no manual trigger setup needed for basic use
- For shared spreadsheets with multiple editors, install an **installable trigger** via `Extensions → Apps Script → Triggers` pointing to the `onEdit` function for more reliable firing
- The SKU counter persists in Document Properties — it survives sheet deletions, row reordering, and file copies (as long as the script is copied with it)
- New rows moved from one sheet to the next are highlighted (yellow for Purchased, green for Ready to List) so they are easy to spot

---

## License

Free to use and modify for personal or business use.
