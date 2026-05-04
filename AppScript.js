
const SHEET = {
  DEALS:        'Deals',
  PURCHASED:    'Purchased',
  READY:        'Ready to List',
  SKU_MASTER:   'SKU Master',
};

const SKU_PREFIX   = 'SKU-';
const SKU_PAD      = 4;          // e.g. SKU-0001

// Column indices (1-based) — update here if you add columns
const COL = {
  DEALS: {
    PRODUCT_NAME:     1,
    SOURCE_LINK:      2,
    BUY_PRICE:        3,
    EST_SALE_PRICE:   4,
    EST_FEES:         5,
    EST_SHIPPING:     6,
    EST_PROFIT:       7,   // AUTO
    ROI_PCT:          8,   // AUTO
    RISK_LEVEL:       9,
    STATUS:           10,
    NOTES:            11,
  },
  PURCHASED: {
    ITEM_TYPE:        1,
    SKU:              2,
    PRODUCT_NAME:     3,
    PURCHASE_LINK:    4,
    COST:             5,
    PURCHASE_DATE:    6,
    SELLER_NAME:      7,
    TRACKING_NUMBER:  8,
    CARRIER:          9,
    DELIVERY_STATUS:  10,
  },
  READY: {
    SKU:              1,
    PRODUCT_NAME:     2,
    COST:             3,
    TITLE:            4,
    PRICE:            5,
    IMAGE_STATUS:     6,
    LISTING_STATUS:   7,
    LISTING_LINK:     8,
    LISTING_DATE:     9,
  },
  SKU_MASTER: {
    SKU:              1,
    PRODUCT_NAME:     2,
  },
};


//  SETUP — Run once to create / configure sheets

function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  _ensureSheet(ss, SHEET.DEALS,      _setupDeals);
  _ensureSheet(ss, SHEET.PURCHASED,  _setupPurchased);
  _ensureSheet(ss, SHEET.READY,      _setupReady);
  _ensureSheet(ss, SHEET.SKU_MASTER, _setupSkuMaster);

  SpreadsheetApp.getUi().alert('✅ All sheets set up successfully!');
}

function _ensureSheet(ss, name, setupFn) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  setupFn(sh);
}

//  Deals sheet 
function _setupDeals(sh) {
  const headers = [
    'Product Name', 'Source Link', 'Buy Price', 'Estimated Sale Price',
    'Estimated Fees', 'Estimated Shipping', 'Estimated Profit (AUTO)',
    'ROI % (AUTO)', 'Risk Level', 'Status', 'Notes'
  ];
  _writeHeaders(sh, headers);

  // Dropdowns
  const lastRow = 1000;
  _setDropdown(sh, 2, lastRow, COL.DEALS.RISK_LEVEL,  ['Low', 'Medium', 'High']);
  _setDropdown(sh, 2, lastRow, COL.DEALS.STATUS,
    ['Researching', 'Ready to Buy', 'Purchased', 'Rejected']);

  // Style AUTO columns so users know not to edit them
  sh.getRange(1, COL.DEALS.EST_PROFIT).setNote('⚠️ Auto-calculated. Do not edit manually.');
  sh.getRange(1, COL.DEALS.ROI_PCT).setNote('⚠️ Auto-calculated. Do not edit manually.');

  _styleHeader(sh, headers.length);
}

//  Purchased sheet 
function _setupPurchased(sh) {
  const headers = [
    'Item Type', 'SKU', 'Product Name', 'Purchase Link',
    'Cost', 'Purchase Date', 'Seller Name', 'Tracking Number',
    'Carrier', 'Delivery Status'
  ];
  _writeHeaders(sh, headers);

  const lastRow = 1000;
  _setDropdown(sh, 2, lastRow, COL.PURCHASED.ITEM_TYPE,
    ['New Product', 'Restock']);
  _setDropdown(sh, 2, lastRow, COL.PURCHASED.CARRIER,
    ['USPS', 'UPS', 'FedEx', 'DHL', 'Amazon Logistics', 'Other']);
  _setDropdown(sh, 2, lastRow, COL.PURCHASED.DELIVERY_STATUS,
    ['Ordered', 'Shipped', 'Delivered']);

  _styleHeader(sh, headers.length);
}

//  Ready to List sheet 
function _setupReady(sh) {
  const headers = [
    'SKU', 'Product Name', 'Cost', 'Title', 'Price',
    'Image Status', 'Listing Status', 'Listing Link', 'Listing Date'
  ];
  _writeHeaders(sh, headers);

  const lastRow = 1000;
  _setDropdown(sh, 2, lastRow, COL.READY.IMAGE_STATUS,
    ['Not Started', 'Done']);
  _setDropdown(sh, 2, lastRow, COL.READY.LISTING_STATUS,
    ['Not Started', 'In Progress', 'Listed']);

  _styleHeader(sh, headers.length);
}

//  SKU Master sheet 
function _setupSkuMaster(sh) {
  const headers = ['SKU', 'Product Name'];
  _writeHeaders(sh, headers);
  _styleHeader(sh, headers.length);
}


//  ON EDIT TRIGGER — Main automation hub
function onEdit(e) {
  if (!e || !e.range) return;
  const sh    = e.range.getSheet();
  const name  = sh.getName();
  const col   = e.range.getColumn();
  const row   = e.range.getRow();
  const val   = e.value;

  if (row < 2) return; // skip header

  try {
    if (name === SHEET.DEALS) {
      _onEditDeals(sh, row, col, val, e);
    } else if (name === SHEET.PURCHASED) {
      _onEditPurchased(sh, row, col, val, e);
    }
  } catch (err) {
    Logger.log('onEdit error: ' + err.message);
  }
}

//  Deals edit logic 
function _onEditDeals(sh, row, col, val, e) {
  const c = COL.DEALS;

  // Recalculate profit & ROI when any numeric input changes
  if ([c.BUY_PRICE, c.EST_SALE_PRICE, c.EST_FEES, c.EST_SHIPPING].includes(col)) {
    _recalcDealRow(sh, row);
  }

  // Status → "Purchased": move to Purchased sheet
  if (col === c.STATUS && val === 'Purchased') {
    _moveDealToPurchased(sh, row);
  }
}

function _recalcDealRow(sh, row) {
  const c = COL.DEALS;
  const vals = sh.getRange(row, c.BUY_PRICE, 1, 4).getValues()[0];
  const [buy, sale, fees, ship] = vals.map(v => parseFloat(v) || 0);
  const profit = sale - buy - fees - ship;
  const roi    = buy > 0 ? (profit / buy) * 100 : 0;

  sh.getRange(row, c.EST_PROFIT).setValue(profit.toFixed(2));
  sh.getRange(row, c.ROI_PCT).setValue(roi.toFixed(2) + '%');
}

function _moveDealToPurchased(dealSheet, row) {
  const c   = COL.DEALS;
  const data = dealSheet.getRange(row, 1, 1, c.NOTES).getValues()[0];
  const productName = data[c.PRODUCT_NAME - 1];
  const sourceLink  = data[c.SOURCE_LINK  - 1];
  const buyPrice    = data[c.BUY_PRICE    - 1];

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const purSh = ss.getSheetByName(SHEET.PURCHASED);

  const newRow = _getNextEmptyRow(purSh);

  // Pre-fill in one batch API call
  const fillRow = Array(Object.keys(COL.PURCHASED).length).fill('');
  fillRow[COL.PURCHASED.PRODUCT_NAME  - 1] = productName;
  fillRow[COL.PURCHASED.PURCHASE_LINK - 1] = sourceLink;
  fillRow[COL.PURCHASED.COST          - 1] = buyPrice;
  fillRow[COL.PURCHASED.PURCHASE_DATE - 1] = new Date();
  purSh.getRange(newRow, 1, 1, fillRow.length).setValues([fillRow]);

  // Highlight so user knows to complete the row
  purSh.getRange(newRow, 1, 1, Object.keys(COL.PURCHASED).length)
       .setBackground('#FFF9C4');

  // Stay on current sheet — no navigation
}

//  Purchased edit logic 
function _onEditPurchased(sh, row, col, val, e) {
  const c = COL.PURCHASED;

  // Item Type selected: handle SKU logic
  if (col === c.ITEM_TYPE) {
    if (val === 'New Product') {
      _assignNewSku(sh, row);
    } else if (val === 'Restock') {
      _showSkuPicker(sh, row);
    }
  }

  // Delivery Status → "Delivered": move to Ready to List
  if (col === c.DELIVERY_STATUS && val === 'Delivered') {
    _movePurchasedToReady(sh, row);
  }
}

function _assignNewSku(sh, row) {
  const ss        = SpreadsheetApp.getActiveSpreadsheet();
  const masterSh  = ss.getSheetByName(SHEET.SKU_MASTER);
  const newSku    = _generateUniqueSku(masterSh);
  const productName = sh.getRange(row, COL.PURCHASED.PRODUCT_NAME).getValue();

  // Write SKU into Purchased sheet
  sh.getRange(row, COL.PURCHASED.SKU).setValue(newSku);

  // Register in SKU Master
  const masterRow = _getNextEmptyRow(masterSh);
  masterSh.getRange(masterRow, COL.SKU_MASTER.SKU).setValue(newSku);
  masterSh.getRange(masterRow, COL.SKU_MASTER.PRODUCT_NAME).setValue(productName);

  // Clear highlight now item type is set
  sh.getRange(row, 1, 1, Object.keys(COL.PURCHASED).length).setBackground(null);
}

function _showSkuPicker(sh, row) {
  const ss       = SpreadsheetApp.getActiveSpreadsheet();
  const masterSh = ss.getSheetByName(SHEET.SKU_MASTER);
  const skuData  = masterSh.getRange(2, COL.SKU_MASTER.SKU,
                     masterSh.getLastRow() - 1, 2).getValues()
                     .filter(r => r[0] !== '');

  if (skuData.length === 0) {
    SpreadsheetApp.getUi().alert('No existing SKUs found in SKU Master. Please select "New Product" instead.');
    sh.getRange(row, COL.PURCHASED.ITEM_TYPE).setValue('');
    return;
  }

  // Build a numbered list for the prompt
  const list = skuData.map((r, i) => `${i + 1}. ${r[0]} — ${r[1]}`).join('\n');
  const ui   = SpreadsheetApp.getUi();
  const resp = ui.prompt(
    'Select Existing SKU',
    'Enter the NUMBER of the SKU to restock:\n\n' + list,
    ui.ButtonSet.OK_CANCEL
  );

  if (resp.getSelectedButton() !== ui.Button.OK) {
    sh.getRange(row, COL.PURCHASED.ITEM_TYPE).setValue('');
    return;
  }

  const idx = parseInt(resp.getResponseText().trim()) - 1;
  if (isNaN(idx) || idx < 0 || idx >= skuData.length) {
    ui.alert('Invalid selection. Please try again.');
    sh.getRange(row, COL.PURCHASED.ITEM_TYPE).setValue('');
    return;
  }

  const [selectedSku, selectedName] = skuData[idx];
  sh.getRange(row, COL.PURCHASED.SKU).setValue(selectedSku);
  sh.getRange(row, COL.PURCHASED.PRODUCT_NAME).setValue(selectedName);
  sh.getRange(row, 1, 1, Object.keys(COL.PURCHASED).length).setBackground(null);
}

function _movePurchasedToReady(purSh, row) {
  const c   = COL.PURCHASED;
  const sku         = purSh.getRange(row, c.SKU).getValue();
  const productName = purSh.getRange(row, c.PRODUCT_NAME).getValue();
  const cost        = purSh.getRange(row, c.COST).getValue();

  if (!sku) {
    SpreadsheetApp.getUi().alert('⚠️ This row has no SKU assigned. Please set Item Type and SKU before marking Delivered.');
    purSh.getRange(row, c.DELIVERY_STATUS).setValue('Shipped');
    return;
  }

  const ss      = SpreadsheetApp.getActiveSpreadsheet();
  const readySh = ss.getSheetByName(SHEET.READY);
  const newRow  = _getNextEmptyRow(readySh);

  readySh.getRange(newRow, COL.READY.SKU).setValue(sku);
  readySh.getRange(newRow, COL.READY.PRODUCT_NAME).setValue(productName);
  readySh.getRange(newRow, COL.READY.COST).setValue(cost);

  // Highlight new Ready row for VA attention
  readySh.getRange(newRow, 1, 1, Object.keys(COL.READY).length)
         .setBackground('#C8E6C9');

  // Stay on current sheet — no navigation
}


function _generateUniqueSku(masterSh) {
  const props   = PropertiesService.getDocumentProperties();
  const COUNTER = 'SKU_COUNTER';

  // Read all existing SKUs for collision check
  const existing = _getAllSkus(masterSh);

  let counter = parseInt(props.getProperty(COUNTER) || '0');
  let candidate;

  do {
    counter++;
    candidate = SKU_PREFIX + String(counter).padStart(SKU_PAD, '0');
  } while (existing.has(candidate));

  props.setProperty(COUNTER, String(counter));
  return candidate;
}

function _getAllSkus(masterSh) {
  const lastRow = masterSh.getLastRow();
  if (lastRow < 2) return new Set();
  const vals = masterSh.getRange(2, COL.SKU_MASTER.SKU, lastRow - 1, 1).getValues();
  return new Set(vals.map(r => r[0]).filter(v => v !== ''));
}


//  MENU — Manual triggers
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('📦 Resell Tracker')
    .addItem('Setup All Sheets',         'setupSheets')
    .addSeparator()
    .addItem('Recalculate All Deals',    'recalcAllDeals')
    .addItem('Refresh SKU Dropdown',     'refreshSkuDropdown')
    .addItem('View SKU Master',          'goToSkuMaster')
    .addSeparator()
    .addItem('Force Move Selected Deal → Purchased', 'forceMoveSelectedDeal')
    .addToUi();
}

function recalcAllDeals() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET.DEALS);
  if (!sh) return;
  const lastRow = sh.getLastRow();
  for (let r = 2; r <= lastRow; r++) {
    _recalcDealRow(sh, r);
  }
  SpreadsheetApp.getUi().alert('✅ All Deal rows recalculated.');
}

function goToSkuMaster() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setActiveSheet(ss.getSheetByName(SHEET.SKU_MASTER));
}


function refreshSkuDropdown() {
  SpreadsheetApp.getUi().alert('SKU Master has ' + _getAllSkus(
    SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET.SKU_MASTER)
  ).size + ' SKUs registered.');
}


function forceMoveSelectedDeal() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  if (sh.getName() !== SHEET.DEALS) {
    SpreadsheetApp.getUi().alert('Please select a row in the Deals sheet first.');
    return;
  }
  const row = sh.getActiveRange().getRow();
  if (row < 2) return;
  _moveDealToPurchased(sh, row);
}

function _writeHeaders(sh, headers) {
  sh.getRange(1, 1, 1, headers.length).setValues([headers]);
}

function _styleHeader(sh, numCols) {
  const hdr = sh.getRange(1, 1, 1, numCols);
  hdr.setBackground('#1a1a2e')
     .setFontColor('#ffffff')
     .setFontWeight('bold')
     .setFontSize(10);
  sh.setFrozenRows(1);
}

function _setDropdown(sh, startRow, endRow, col, values) {
  const rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(values, true)
    .setAllowInvalid(false)
    .build();
  sh.getRange(startRow, col, endRow - startRow + 1, 1).setDataValidation(rule);
}


function _getNextEmptyRow(sh) {
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return 2;
  // Read entire first column in one API call, find first empty cell
  const vals = sh.getRange(2, 1, lastRow, 1).getValues();
  for (let i = 0; i < vals.length; i++) {
    if (!vals[i][0]) return i + 2;
  }
  return lastRow + 1;
}
