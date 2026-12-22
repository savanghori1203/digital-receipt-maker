(function () {
  "use strict";

  var STORAGE_KEY = "digitalReceiptDraft_v1";
  var COUNTER_KEY = "digitalReceiptCounter_v1";

  var els = {
    docType: document.getElementById("docType"),
    currency: document.getElementById("currency"),
    businessName: document.getElementById("businessName"),
    businessEmail: document.getElementById("businessEmail"),
    businessPhone: document.getElementById("businessPhone"),
    businessAddress: document.getElementById("businessAddress"),
    businessTaxId: document.getElementById("businessTaxId"),
    taxIdField: document.getElementById("taxIdField"),
    logoInput: document.getElementById("logoInput"),
    clientSectionLabel: document.getElementById("clientSectionLabel"),
    clientNameLabel: document.getElementById("clientNameLabel"),
    clientName: document.getElementById("clientName"),
    clientContact: document.getElementById("clientContact"),
    referenceField: document.getElementById("referenceField"),
    referenceNumber: document.getElementById("referenceNumber"),
    docNumber: document.getElementById("docNumber"),
    docDate: document.getElementById("docDate"),
    itemsList: document.getElementById("itemsList"),
    addItemBtn: document.getElementById("addItemBtn"),
    taxPercent: document.getElementById("taxPercent"),
    discountPercent: document.getElementById("discountPercent"),
    notes: document.getElementById("notes"),
    printBtn: document.getElementById("printBtn"),
    sampleBtn: document.getElementById("sampleBtn"),
    clearBtn: document.getElementById("clearBtn"),
    preview: document.getElementById("receiptPreview"),
    form: document.getElementById("receiptForm"),
    sampleNote: document.getElementById("sampleNote"),
    templatePicker: document.getElementById("templatePicker")
  };

  var logoDataUrl = null;
  var itemIdCounter = 0;
  var selectedTemplate = "classic";

  function setTemplate(name) {
    selectedTemplate = name;
    if (els.templatePicker) {
      var swatches = els.templatePicker.querySelectorAll(".template-swatch");
      swatches.forEach(function (btn) {
        var isActive = btn.dataset.template === name;
        btn.classList.toggle("active", isActive);
        btn.setAttribute("aria-pressed", isActive ? "true" : "false");
      });
    }
  }

  var DOC_TYPE_CONFIG = {
    "Invoice":          { clientSectionLabel: "Bill To",        clientNameLabel: "Client Name",   showTaxId: false, showReference: false, showPrices: true },
    "Tax Invoice":      { clientSectionLabel: "Bill To",        clientNameLabel: "Client Name",   showTaxId: true,  showReference: false, showPrices: true },
    "Proforma Invoice": { clientSectionLabel: "Bill To",        clientNameLabel: "Client Name",   showTaxId: false, showReference: false, showPrices: true },
    "Receipt":          { clientSectionLabel: "Bill To",        clientNameLabel: "Client Name",   showTaxId: false, showReference: false, showPrices: true },
    "Sales Receipt":    { clientSectionLabel: "Sold To",        clientNameLabel: "Customer Name", showTaxId: false, showReference: false, showPrices: true },
    "Cash Receipt":     { clientSectionLabel: "Received From",  clientNameLabel: "Payer Name",    showTaxId: false, showReference: false, showPrices: true },
    "Quote":            { clientSectionLabel: "Prepared For",   clientNameLabel: "Client Name",   showTaxId: false, showReference: false, showPrices: true },
    "Estimate":         { clientSectionLabel: "Prepared For",   clientNameLabel: "Client Name",   showTaxId: false, showReference: false, showPrices: true },
    "Credit Note":      { clientSectionLabel: "Bill To",        clientNameLabel: "Client Name",   showTaxId: false, showReference: true,  showPrices: true },
    "Purchase Order":   { clientSectionLabel: "Vendor",         clientNameLabel: "Vendor Name",   showTaxId: false, showReference: false, showPrices: true },
    "Delivery Note":    { clientSectionLabel: "Deliver To",     clientNameLabel: "Recipient Name", showTaxId: false, showReference: false, showPrices: false }
  };

  function getDocTypeConfig() {
    return DOC_TYPE_CONFIG[els.docType.value] || DOC_TYPE_CONFIG["Invoice"];
  }

  function applyDocTypeConfig() {
    var config = getDocTypeConfig();
    if (els.clientSectionLabel) els.clientSectionLabel.textContent = config.clientSectionLabel;
    if (els.clientNameLabel) {
      var labelText = els.clientNameLabel.querySelector(".label-text");
      if (labelText) labelText.textContent = config.clientNameLabel;
    }
    if (els.taxIdField) els.taxIdField.classList.toggle("field-hidden", !config.showTaxId);
    if (els.referenceField) els.referenceField.classList.toggle("field-hidden", !config.showReference);
    return config;
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatMoney(amount, symbol) {
    var n = isFinite(amount) ? amount : 0;
    return symbol + n.toFixed(2);
  }

  function nextDocNumber() {
    var n = parseInt(localStorage.getItem(COUNTER_KEY) || "0", 10) + 1;
    try { localStorage.setItem(COUNTER_KEY, String(n)); } catch (e) {}
    return "INV-" + String(n).padStart(4, "0");
  }

  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  function makeItemRow(desc, qty, price) {
    itemIdCounter++;
    var row = document.createElement("div");
    row.className = "item-row";
    row.dataset.id = itemIdCounter;
    row.innerHTML =
      '<input type="text" class="item-desc" placeholder="Item description" value="' + escapeHtml(desc || "") + '">' +
      '<input type="number" class="item-qty" min="0" step="1" placeholder="Qty" value="' + (qty != null ? qty : 1) + '">' +
      '<input type="number" class="item-price" min="0" step="0.01" placeholder="Price" value="' + (price != null ? price : "") + '">' +
      '<button type="button" class="remove-item" aria-label="Remove item" title="Remove item">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
          '<path d="M4 7h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
          '<path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
          '<path d="M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M10 11v6M14 11v6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
        '</svg>' +
      '</button>';
    return row;
  }

  function addItem(desc, qty, price) {
    var row = makeItemRow(desc, qty, price);
    els.itemsList.appendChild(row);
    return row;
  }

  function removeItem(row) {
    if (els.itemsList.children.length > 1) {
      row.remove();
    } else {
      row.querySelector(".item-desc").value = "";
      row.querySelector(".item-qty").value = 1;
      row.querySelector(".item-price").value = "";
    }
    render();
  }

  function collectItems() {
    var rows = els.itemsList.querySelectorAll(".item-row");
    var items = [];
    rows.forEach(function (row) {
      var desc = row.querySelector(".item-desc").value.trim();
      var qty = parseFloat(row.querySelector(".item-qty").value) || 0;
      var price = parseFloat(row.querySelector(".item-price").value) || 0;
      if (desc || qty || price) {
        items.push({ desc: desc, qty: qty, price: price, amount: qty * price });
      }
    });
    return items;
  }

  function render() {
    var config = applyDocTypeConfig();
    var symbol = els.currency.value;
    var items = collectItems();
    var subtotal = items.reduce(function (sum, it) { return sum + it.amount; }, 0);
    var discountPct = parseFloat(els.discountPercent.value) || 0;
    var taxPct = parseFloat(els.taxPercent.value) || 0;
    var discountAmt = subtotal * (discountPct / 100);
    var taxable = subtotal - discountAmt;
    var taxAmt = taxable * (taxPct / 100);
    var grandTotal = taxable + taxAmt;

    var docType = els.docType.value;
    var docNumber = els.docNumber.value || "—";
    var docDate = els.docDate.value || todayISO();

    var itemRowsHtml = items.length
      ? items.map(function (it) {
          return config.showPrices
            ? "<tr><td>" + escapeHtml(it.desc || "Item") + "</td>" +
              '<td class="num">' + it.qty + "</td>" +
              '<td class="num">' + formatMoney(it.price, symbol) + "</td>" +
              '<td class="num">' + formatMoney(it.amount, symbol) + "</td></tr>"
            : "<tr><td>" + escapeHtml(it.desc || "Item") + "</td>" +
              '<td class="num">' + it.qty + "</td></tr>";
        }).join("")
      : '<tr><td colspan="' + (config.showPrices ? 4 : 2) + '" style="text-align:center;color:#999;">No items yet</td></tr>';

    var logoHtml = logoDataUrl ? '<img class="r-logo" src="' + logoDataUrl + '" alt="Business logo">' : "";

    var html =
      '<div class="r-top">' +
        logoHtml +
        '<div class="r-business-name">' + escapeHtml(els.businessName.value || "Your Business Name") + "</div>" +
        (els.businessAddress.value ? '<div class="r-meta-line">' + escapeHtml(els.businessAddress.value) + "</div>" : "") +
        (els.businessEmail.value || els.businessPhone.value
          ? '<div class="r-meta-line">' + escapeHtml([els.businessEmail.value, els.businessPhone.value].filter(Boolean).join(" · ")) + "</div>"
          : "") +
        (config.showTaxId && els.businessTaxId.value ? '<div class="r-meta-line">Tax ID: ' + escapeHtml(els.businessTaxId.value) + "</div>" : "") +
      "</div>" +
      '<div class="r-doctype">' + escapeHtml(docType.toUpperCase()) + "</div>" +
      '<div class="r-info-row"><span>No: ' + escapeHtml(docNumber) + "</span><span>Date: " + escapeHtml(docDate) + "</span></div>" +
      (config.showReference && els.referenceNumber.value ? '<div class="r-info-row"><span>Original Invoice No: ' + escapeHtml(els.referenceNumber.value) + "</span><span></span></div>" : "") +
      (els.clientName.value ? '<div class="r-info-row"><span>' + escapeHtml(config.clientSectionLabel) + ": " + escapeHtml(els.clientName.value) + "</span><span>" + escapeHtml(els.clientContact.value || "") + "</span></div>" : "") +
      "<table><thead><tr><th>Item</th><th class=\"num\">Qty</th>" + (config.showPrices ? "<th class=\"num\">Price</th><th class=\"num\">Amount</th>" : "") + "</tr></thead><tbody>" +
      itemRowsHtml +
      "</tbody></table>" +
      (config.showPrices
        ? '<div class="r-totals">' +
            '<div class="r-total-row"><span>Subtotal</span><span>' + formatMoney(subtotal, symbol) + "</span></div>" +
            (discountPct ? '<div class="r-total-row"><span>Discount (' + discountPct + '%)</span><span>-' + formatMoney(discountAmt, symbol) + "</span></div>" : "") +
            (taxPct ? '<div class="r-total-row"><span>Tax (' + taxPct + '%)</span><span>' + formatMoney(taxAmt, symbol) + "</span></div>" : "") +
            '<div class="r-total-row r-grand"><span>Total</span><span>' + formatMoney(grandTotal, symbol) + "</span></div>" +
          "</div>"
        : "") +
      (els.notes.value ? '<div class="r-notes">' + escapeHtml(els.notes.value) + "</div>" : "");

    els.preview.className = "receipt theme-" + selectedTemplate;
    els.preview.innerHTML = html;
    saveDraft();
  }

  function saveDraft() {
    try {
      var draft = {
        docType: els.docType.value,
        currency: els.currency.value,
        businessName: els.businessName.value,
        businessEmail: els.businessEmail.value,
        businessPhone: els.businessPhone.value,
        businessAddress: els.businessAddress.value,
        businessTaxId: els.businessTaxId.value,
        clientName: els.clientName.value,
        clientContact: els.clientContact.value,
        referenceNumber: els.referenceNumber.value,
        docNumber: els.docNumber.value,
        docDate: els.docDate.value,
        taxPercent: els.taxPercent.value,
        discountPercent: els.discountPercent.value,
        notes: els.notes.value,
        logo: logoDataUrl,
        template: selectedTemplate,
        items: collectItems().map(function (it) { return { desc: it.desc, qty: it.qty, price: it.price }; })
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch (e) { /* storage unavailable, ignore */ }
  }

  function loadDraft() {
    var raw;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { raw = null; }
    if (!raw) return false;
    try {
      var d = JSON.parse(raw);
      els.docType.value = d.docType || "Receipt";
      els.currency.value = d.currency || "$";
      els.businessName.value = d.businessName || "";
      els.businessEmail.value = d.businessEmail || "";
      els.businessPhone.value = d.businessPhone || "";
      els.businessAddress.value = d.businessAddress || "";
      els.businessTaxId.value = d.businessTaxId || "";
      els.clientName.value = d.clientName || "";
      els.clientContact.value = d.clientContact || "";
      els.referenceNumber.value = d.referenceNumber || "";
      els.docNumber.value = d.docNumber || "";
      els.docDate.value = d.docDate || todayISO();
      els.taxPercent.value = d.taxPercent || 0;
      els.discountPercent.value = d.discountPercent || 0;
      els.notes.value = d.notes || "";
      logoDataUrl = d.logo || null;
      setTemplate(d.template || "classic");
      els.itemsList.innerHTML = "";
      if (d.items && d.items.length) {
        d.items.forEach(function (it) { addItem(it.desc, it.qty, it.price); });
      } else {
        addItem();
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function fillSample() {
    els.docType.value = "Invoice";
    els.currency.value = "$";
    els.businessName.value = "Bright Path Consulting";
    els.businessEmail.value = "contact@brightpathconsulting.com";
    els.businessPhone.value = "+1 (555) 010-2020";
    els.businessAddress.value = "123 Market Street, Springfield, USA";
    els.clientName.value = "Global Retail Inc.";
    els.clientContact.value = "accounts@globalretail.com";
    els.businessTaxId.value = "";
    els.referenceNumber.value = "";
    els.docNumber.value = nextDocNumber();
    els.docDate.value = todayISO();
    els.taxPercent.value = 8;
    els.discountPercent.value = 5;
    els.notes.value = "Thank you for your business! Payment is due within 15 days.";
    els.itemsList.innerHTML = "";
    addItem("Consulting Services", 1, 450);
    addItem("Website Hosting (Monthly)", 3, 15);
    addItem("Logo & Branding Design", 1, 120);
    render();
    showSampleNote(true);
  }

  function showSampleNote(show) {
    if (els.sampleNote) els.sampleNote.classList.toggle("visible", show);
  }

  function clearForm() {
    els.form.reset();
    els.docNumber.value = nextDocNumber();
    els.docDate.value = todayISO();
    logoDataUrl = null;
    setTemplate("classic");
    els.itemsList.innerHTML = "";
    addItem();
    showSampleNote(false);
    render();
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
  }

  // Event wiring
  els.form.addEventListener("input", function () {
    showSampleNote(false);
    render();
  });
  els.form.addEventListener("change", function () {
    showSampleNote(false);
    render();
  });

  els.addItemBtn.addEventListener("click", function () {
    showSampleNote(false);
    addItem();
    render();
  });

  if (els.templatePicker) {
    els.templatePicker.addEventListener("click", function (e) {
      var btn = e.target.closest(".template-swatch");
      if (!btn) return;
      setTemplate(btn.dataset.template);
      render();
    });
  }

  els.itemsList.addEventListener("click", function (e) {
    if (e.target.classList.contains("remove-item")) {
      showSampleNote(false);
      removeItem(e.target.closest(".item-row"));
    }
  });

  els.logoInput.addEventListener("change", function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (ev) {
      logoDataUrl = ev.target.result;
      render();
    };
    reader.readAsDataURL(file);
  });

  els.printBtn.addEventListener("click", function () {
    var originalTitle = document.title;
    document.title = "";
    function restoreTitle() {
      document.title = originalTitle;
      window.removeEventListener("afterprint", restoreTitle);
    }
    window.addEventListener("afterprint", restoreTitle);
    window.print();
    setTimeout(restoreTitle, 2000);
  });

  els.sampleBtn.addEventListener("click", fillSample);
  els.clearBtn.addEventListener("click", clearForm);

  // Init: first-time visitors (no saved draft) see a fully filled, generic
  // sample receipt instead of a blank form, so the tool looks complete immediately.
  if (!loadDraft()) {
    fillSample();
  } else {
    render();
  }
})();
