(function () {
    "use strict";

    var SPONSORSHIPS = [
        { id: "title",          name: "Title Sponsor",               cost: 12000, max: 1,  includesEntry: true  },
        { id: "platinum",       name: "Platinum Sponsor",            cost: 7000,  max: 2,  includesEntry: true  },
        { id: "gold",           name: "Gold Sponsor",                cost: 4000,  max: 14, includesEntry: true  },
        { id: "captains-party", name: "Captains Party Sponsor",      cost: 6000,  max: 1,  includesEntry: true  },
        { id: "weigh-in",       name: "Weigh-In & Awards Sponsor",   cost: 6000,  max: 1,  includesEntry: true  },
        { id: "prize-drawing",  name: "Prize Drawing Sponsor",       cost: 4000,  max: 1,  includesEntry: true  },
        { id: "goodie-bag",     name: "Goodie Bag / Bucket Sponsor", cost: 2500,  max: 4,  includesEntry: false },
        { id: "hat",            name: "Hat Sponsor",                 cost: 3500,  max: 2,  includesEntry: false },
        { id: "shirt",          name: "Shirt Sponsor",               cost: 1500,  max: 20, includesEntry: false }
    ];

    var ENTRY_COST       = 1500;
    var EXTRA_ANGLER_COST = 250;
    var FREE_ANGLERS     = 6;
    var STORAGE_KEY      = "ufbcn_tournament_slots";

    function getSlots() {
        try {
            var raw = localStorage.getItem(STORAGE_KEY);
            if (raw) return JSON.parse(raw);
        } catch (_) {  }
        var slots = {};
        SPONSORSHIPS.forEach(function (s) { slots[s.id] = s.max; });
        return slots;
    }
    function saveSlots(slots) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(slots));
    }

    function fmt(n) {
        return "$" + n.toLocaleString("en-US");
    }
    function findSponsorship(id) {
        for (var i = 0; i < SPONSORSHIPS.length; i++) {
            if (SPONSORSHIPS[i].id === id) return SPONSORSHIPS[i];
        }
        return null;
    }

    var form               = document.getElementById("tournamentForm");
    var entryStepperEl     = document.getElementById("entryStepper");
    var entryTotalEl       = document.getElementById("entryTotal");
    var sponsorshipRowsEl  = document.getElementById("sponsorshipRows");
    var addSponsorshipBtn  = document.getElementById("addSponsorshipBtn");
    var crewBlocksEl       = document.getElementById("crewBlocks");
    var summaryBody        = document.getElementById("summaryBody");
    var summaryTotal       = document.getElementById("summaryTotal");
    var modal              = document.getElementById("successModal");
    var modalClose         = document.getElementById("modalClose");
    var honeypot           = document.getElementById("hp_url");


    function initStepper(container, opts) {
        var min      = opts.min   != null ? opts.min : 0;
        var max      = opts.max   != null ? opts.max : Infinity;
        var value    = opts.value != null ? opts.value : min;
        var onChange = opts.onChange || function () {};

        var minusBtn = container.querySelector(".stepper__btn--minus");
        var plusBtn  = container.querySelector(".stepper__btn--plus");
        var valueEl  = container.querySelector(".stepper__value");

        function clamp(v) { return Math.max(min, Math.min(max, v)); }

        function render() {
            valueEl.textContent = value;
            minusBtn.disabled   = value <= min;
            plusBtn.disabled    = value >= max;
        }

        function onMinus() { if (value > min)  { value--; render(); onChange(value); } }
        function onPlus()  { if (value < max)  { value++; render(); onChange(value); } }

        minusBtn.addEventListener("click", onMinus);
        plusBtn.addEventListener("click", onPlus);
        render();

        return {
            getValue: function () { return value; },
            setValue: function (v) { value = clamp(v); render(); onChange(value); },
            setMax:  function (m) { max = m; value = clamp(value); render(); },
            destroy: function () {
                minusBtn.removeEventListener("click", onMinus);
                plusBtn.removeEventListener("click", onPlus);
            }
        };
    }


    function initCustomSelect(container) {
        var trigger     = container.querySelector(".custom-select__trigger");
        var textEl      = container.querySelector(".custom-select__text");
        var dropdown    = container.querySelector(".custom-select__dropdown");
        var hidden      = container.querySelector('input[type="hidden"]');
        var placeholder = textEl.dataset.placeholder;

        if (container._selectBound) return;
        container._selectBound = true;

        function open()  { closeAllSelects(); container.classList.add("is-open"); trigger.setAttribute("aria-expanded", "true"); }
        function close() { container.classList.remove("is-open"); trigger.setAttribute("aria-expanded", "false"); }
        function toggle() { container.classList.contains("is-open") ? close() : open(); }

        function selectByEl(opt) {
            dropdown.querySelectorAll(".custom-select__option").forEach(function (o) { o.classList.remove("is-selected"); });
            if (opt) {
                opt.classList.add("is-selected");
                textEl.textContent = opt.dataset.label || opt.textContent;
                textEl.classList.remove("is-placeholder");
                if (hidden) hidden.value = opt.dataset.value;
            } else {
                textEl.textContent = placeholder;
                textEl.classList.add("is-placeholder");
                if (hidden) hidden.value = "";
            }
            close();
            var group = container.closest(".form__group");
            if (group) group.classList.remove("has-error");
            container.dispatchEvent(new Event("change", { bubbles: true }));
        }

        trigger.addEventListener("click", function (e) { e.stopPropagation(); toggle(); });
        trigger.addEventListener("keydown", function (e) {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
            if (e.key === "Escape") close();
        });

        dropdown.addEventListener("click", function (e) {
            var opt = e.target.closest(".custom-select__option");
            if (opt && !opt.classList.contains("is-disabled")) {
                e.stopPropagation();
                selectByEl(opt);
            }
        });

        container._select = {
            getValue: function () { return hidden ? hidden.value : ""; },
            setValue: function (val) {
                var match = dropdown.querySelector('[data-value="' + val + '"]');
                if (match && !match.classList.contains("is-disabled")) {
                    dropdown.querySelectorAll(".custom-select__option").forEach(function (o) { o.classList.remove("is-selected"); });
                    match.classList.add("is-selected");
                    textEl.textContent = match.dataset.label || match.textContent;
                    textEl.classList.remove("is-placeholder");
                    if (hidden) hidden.value = val;
                }
            },
            clear: function () { selectByEl(null); },
            close: close
        };
    }

    function closeAllSelects() {
        document.querySelectorAll(".custom-select.is-open").forEach(function (s) {
            s.classList.remove("is-open");
            var t = s.querySelector(".custom-select__trigger");
            if (t) t.setAttribute("aria-expanded", "false");
        });
    }
    document.addEventListener("click", closeAllSelects);


    function shirtSelectHTML(nameAttr, required) {
        var reqAttr = required ? ' data-required="true"' : '';
        return '' +
            '<div class="custom-select custom-select--compact" data-name="' + nameAttr + '"' + reqAttr + '>' +
                '<div class="custom-select__trigger" role="combobox" aria-expanded="false" tabindex="0">' +
                    '<span class="custom-select__text is-placeholder" data-placeholder="Size">Size</span>' +
                    '<span class="custom-select__arrow"></span>' +
                '</div>' +
                '<div class="custom-select__dropdown" role="listbox">' +
                    '<div class="custom-select__option" data-value="S" role="option">S</div>' +
                    '<div class="custom-select__option" data-value="M" role="option">M</div>' +
                    '<div class="custom-select__option" data-value="L" role="option">L</div>' +
                    '<div class="custom-select__option" data-value="XL" role="option">XL</div>' +
                    '<div class="custom-select__option" data-value="2XL" role="option">2XL</div>' +
                    '<div class="custom-select__option" data-value="3XL" role="option">3XL</div>' +
                '</div>' +
                '<input type="hidden" name="' + nameAttr + '" value="">' +
            '</div>';
    }


    var crewBlocks = [];
    var blockIdCounter = 0;

    function createCrewBlock(type, label, parentRowId) {
        var bid = blockIdCounter++;
        var isSponsor = type === "sponsor";
        var prefix = "cb" + bid + "_";

        var el = document.createElement("div");
        el.className = "crew-block" + (isSponsor ? " crew-block--sponsor" : "");
        el.dataset.blockId = bid;

        el.innerHTML =
            '<div class="crew-block__title">' + label + '</div>' +

            '<div class="crew-block__section-label">Boat Information</div>' +
            '<div class="form__group">' +
                '<label class="form__label">Boat Name <span class="req">*</span></label>' +
                '<input type="text" class="form__input" name="' + prefix + 'boatName" placeholder="e.g. Sea Breeze" required>' +
                '<span class="form__error">Please enter your boat name</span>' +
            '</div>' +
            '<div class="form__group">' +
                '<label class="form__label">Boat Make and Size <span class="req">*</span></label>' +
                '<input type="text" class="form__input" name="' + prefix + 'boatMakeSize" placeholder="e.g. Yellowfin 36" required>' +
                '<span class="form__error">Please enter boat make and size</span>' +
            '</div>' +

            '<div class="crew-block__section-label">Captain</div>' +
            '<div class="form__crew-row">' +
                '<span class="form__crew-num">C</span>' +
                '<div class="form__group form__group--grow">' +
                    '<input type="text" class="form__input" name="' + prefix + 'captainName" placeholder="Captain\'s full name" required>' +
                    '<span class="form__error">Captain name is required</span>' +
                '</div>' +
                '<div class="form__group form__group--shirt">' +
                    shirtSelectHTML(prefix + "captainShirt", true) +
                    '<span class="form__error">Required</span>' +
                '</div>' +
            '</div>' +

            '<div class="crew-block__anglers-label">Anglers</div>' +
            '<div class="crew-block__angler-list"></div>' +
            '<div class="crew-block__extra-info" style="display:none"></div>' +
            '<button type="button" class="crew-block__add-btn"><span>+</span> Add Angler</button>';

        crewBlocksEl.appendChild(el);

        var block = {
            id: bid,
            type: type,
            label: label,
            parentRowId: parentRowId,
            el: el,
            anglerCount: 0,
            anglerList: el.querySelector(".crew-block__angler-list"),
            addBtn: el.querySelector(".crew-block__add-btn"),
            extraInfo: el.querySelector(".crew-block__extra-info")
        };

        var captainSelect = el.querySelector(".custom-select");
        initCustomSelect(captainSelect);

        addAnglerToBlock(block);

        block.addBtn.addEventListener("click", function () {
            addAnglerToBlock(block);
        });

        crewBlocks.push(block);
        updateTotal();
        return block;
    }

    function removeCrewBlock(bid) {
        for (var i = 0; i < crewBlocks.length; i++) {
            if (crewBlocks[i].id === bid) {
                var block = crewBlocks[i];
                block.el.style.animation = "slideOut .2s ease forwards";
                setTimeout(function () { block.el.remove(); }, 200);
                crewBlocks.splice(i, 1);
                updateTotal();
                return;
            }
        }
    }

    function addAnglerToBlock(block) {
        block.anglerCount++;
        var num = block.anglerCount;
        var prefix = "cb" + block.id + "_angler" + num;

        var row = document.createElement("div");
        row.className = "crew-block__angler-row";

        var isPaid = num > FREE_ANGLERS;

        row.innerHTML =
            '<span class="form__crew-num">' + num + '</span>' +
            '<div class="form__group form__group--grow">' +
                '<input type="text" class="form__input" name="' + prefix + 'Name" placeholder="Angler name">' +
            '</div>' +
            '<div class="form__group form__group--shirt">' +
                shirtSelectHTML(prefix + "Shirt", false) +
            '</div>' +
            (isPaid ? '<span class="crew-block__paid-badge">+$250</span>' : '') +
            '<button type="button" class="crew-block__angler-remove" aria-label="Remove angler">&times;</button>';

        block.anglerList.appendChild(row);

        var selectEl = row.querySelector(".custom-select");
        initCustomSelect(selectEl);

        row.querySelector(".crew-block__angler-remove").addEventListener("click", function () {
            removeAnglerFromBlock(block, row);
        });

        updateBlockAnglerUI(block);
        updateTotal();
    }

    function removeAnglerFromBlock(block, row) {
        row.remove();
        block.anglerCount--;
        renumberAnglers(block);
        updateBlockAnglerUI(block);
        updateTotal();
    }

    function renumberAnglers(block) {
        var rows = block.anglerList.querySelectorAll(".crew-block__angler-row");
        block.anglerCount = rows.length;
        for (var i = 0; i < rows.length; i++) {
            var num = i + 1;
            var numEl = rows[i].querySelector(".form__crew-num");
            if (numEl) numEl.textContent = num;

            var badge = rows[i].querySelector(".crew-block__paid-badge");
            if (num > FREE_ANGLERS) {
                if (!badge) {
                    badge = document.createElement("span");
                    badge.className = "crew-block__paid-badge";
                    badge.textContent = "+$250";
                    var removeBtn = rows[i].querySelector(".crew-block__angler-remove");
                    rows[i].insertBefore(badge, removeBtn);
                }
            } else {
                if (badge) badge.remove();
            }
        }
    }

    function updateBlockAnglerUI(block) {
        var extraCount = Math.max(0, block.anglerCount - FREE_ANGLERS);
        if (extraCount > 0) {
            block.extraInfo.style.display = "flex";
            block.extraInfo.textContent = extraCount + " extra angler" + (extraCount > 1 ? "s" : "") + " \u00D7 $250 = " + fmt(extraCount * EXTRA_ANGLER_COST);
        } else {
            block.extraInfo.style.display = "none";
        }
        block.addBtn.innerHTML = '<span>+</span> Add Angler' + (block.anglerCount >= FREE_ANGLERS ? ' ($250)' : '');
    }

    function syncEntryBlocks(count) {
        var entryBlocks = crewBlocks.filter(function (b) { return b.type === "entry"; });
        var current = entryBlocks.length;

        if (count > current) {
            for (var i = current; i < count; i++) {
                createCrewBlock("entry", "Entry #" + (i + 1), null);
            }
        } else if (count < current) {
            for (var j = current - 1; j >= count; j--) {
                removeCrewBlock(entryBlocks[j].id);
            }
        }

        var remaining = crewBlocks.filter(function (b) { return b.type === "entry"; });
        for (var k = 0; k < remaining.length; k++) {
            remaining[k].label = "Entry #" + (k + 1);
            remaining[k].el.querySelector(".crew-block__title").textContent = "Entry #" + (k + 1);
        }
    }

    function syncSponsorBlocks(rowId, spId, qty, label) {
        var matching = crewBlocks.filter(function (b) {
            return b.type === "sponsor" && b.parentRowId === rowId;
        });

        if (matching.length > 0 && label && matching[0].label.indexOf(label) === -1) {
            matching.forEach(function (b) { removeCrewBlock(b.id); });
            matching = [];
        }

        var current = matching.length;
        if (qty > current) {
            for (var i = current; i < qty; i++) {
                var blockLabel = label + (qty > 1 ? " #" + (i + 1) : "");
                createCrewBlock("sponsor", blockLabel, rowId);
            }
        } else if (qty < current) {
            for (var j = current - 1; j >= qty; j--) {
                removeCrewBlock(matching[j].id);
            }
        }

        var updated = crewBlocks.filter(function (b) {
            return b.type === "sponsor" && b.parentRowId === rowId;
        });
        for (var k = 0; k < updated.length; k++) {
            var newLabel = label + (updated.length > 1 ? " #" + (k + 1) : "");
            updated[k].label = newLabel;
            updated[k].el.querySelector(".crew-block__title").textContent = newLabel;
        }
    }

    var rowCounter     = 0;
    var sponsorshipRows = [];

    function getUsedIds() {
        var ids = [];
        sponsorshipRows.forEach(function (r) { if (r.sponsorshipId) ids.push(r.sponsorshipId); });
        return ids;
    }

    function buildSponsorOptions(dropdown, excludeIds, currentId) {
        dropdown.innerHTML = "";
        var slots = getSlots();

        SPONSORSHIPS.forEach(function (s) {
            var left    = slots[s.id] != null ? slots[s.id] : s.max;
            var isUsed  = excludeIds.indexOf(s.id) !== -1 && s.id !== currentId;
            var soldOut = left <= 0;
            var disabled = isUsed || soldOut;
            var low     = !soldOut && left <= 2 && s.max > 2;

            var opt = document.createElement("div");
            opt.className = "custom-select__option" + (disabled ? " is-disabled" : "");
            opt.setAttribute("role", "option");
            opt.dataset.value = s.id;
            opt.dataset.label = s.name + " \u2014 " + fmt(s.cost);

            var badgeClass, badgeText;
            if (soldOut)    { badgeClass = "sold-out";  badgeText = "Sold Out"; }
            else if (isUsed){ badgeClass = "sold-out";  badgeText = "Added"; }
            else if (low)   { badgeClass = "low";       badgeText = left + " left"; }
            else            { badgeClass = "available"; badgeText = left + " left"; }

            opt.innerHTML =
                '<span class="custom-select__option-main">' +
                    '<span class="custom-select__option-name">' + s.name + '</span>' +
                    '<span class="custom-select__option-desc">' + (s.includesEntry ? "Includes tournament entry" : "Sponsorship only") + '</span>' +
                '</span>' +
                '<span class="custom-select__option-meta">' +
                    '<span class="custom-select__option-cost">' + fmt(s.cost) + '</span>' +
                    '<span class="custom-select__option-badge custom-select__option-badge--' + badgeClass + '">' + badgeText + '</span>' +
                '</span>';

            dropdown.appendChild(opt);
        });
    }

    function refreshAllSponsorOptions() {
        var usedIds = getUsedIds();
        sponsorshipRows.forEach(function (r) {
            var dd = r.selectEl.querySelector(".custom-select__dropdown");
            buildSponsorOptions(dd, usedIds, r.sponsorshipId);
            if (r.sponsorshipId && r.selectEl._select) {
                r.selectEl._select.setValue(r.sponsorshipId);
            }
        });
        updateAddBtnState();
    }

    function updateAddBtnState() {
        var usedIds = getUsedIds();
        var slots   = getSlots();
        var hasAvailable = SPONSORSHIPS.some(function (s) {
            return usedIds.indexOf(s.id) === -1 && (slots[s.id] || 0) > 0;
        });
        addSponsorshipBtn.disabled = !hasAvailable;
    }

    function addSponsorshipRow() {
        var id  = rowCounter++;
        var row = document.createElement("div");
        row.className = "sponsor-row";
        row.dataset.rowId = id;

        row.innerHTML =
            '<div class="sponsor-row__top">' +
                '<div class="custom-select sponsor-row__select">' +
                    '<div class="custom-select__trigger" role="combobox" aria-expanded="false" tabindex="0">' +
                        '<span class="custom-select__text is-placeholder" data-placeholder="Select sponsorship\u2026">Select sponsorship\u2026</span>' +
                        '<span class="custom-select__arrow"></span>' +
                    '</div>' +
                    '<div class="custom-select__dropdown" role="listbox"></div>' +
                    '<input type="hidden" name="sponsorship_' + id + '" value="">' +
                '</div>' +
                '<button type="button" class="sponsor-row__remove" aria-label="Remove sponsorship">\u00D7</button>' +
            '</div>' +
            '<div class="sponsor-row__bottom" style="display:none">' +
                '<span class="sponsor-row__avail"></span>' +
                '<div class="stepper">' +
                    '<button type="button" class="stepper__btn stepper__btn--minus" aria-label="Decrease">\u2212</button>' +
                    '<span class="stepper__value">1</span>' +
                    '<button type="button" class="stepper__btn stepper__btn--plus" aria-label="Increase">+</button>' +
                '</div>' +
                '<span class="sponsor-row__cost">' + fmt(0) + '</span>' +
            '</div>';

        sponsorshipRowsEl.appendChild(row);

        var selectEl  = row.querySelector(".custom-select");
        var bottomEl  = row.querySelector(".sponsor-row__bottom");
        var availEl   = row.querySelector(".sponsor-row__avail");
        var costEl    = row.querySelector(".sponsor-row__cost");
        var removeBtn = row.querySelector(".sponsor-row__remove");
        var stepperEl = row.querySelector(".stepper");

        buildSponsorOptions(selectEl.querySelector(".custom-select__dropdown"), getUsedIds(), null);
        initCustomSelect(selectEl);

        var rowData = {
            id: id,
            el: row,
            selectEl: selectEl,
            stepper: null,
            sponsorshipId: null,
            qty: 0
        };

        selectEl.addEventListener("change", function () {
            var val = selectEl._select.getValue();
            var prevId = rowData.sponsorshipId;
            rowData.sponsorshipId = val || null;

            if (prevId && prevId !== val) {
                syncSponsorBlocks(id, prevId, 0, "");
            }

            if (val) {
                var sp    = findSponsorship(val);
                var slots = getSlots();
                var left  = slots[val] != null ? slots[val] : sp.max;

                bottomEl.style.display = "flex";
                availEl.textContent    = left + " available";

                if (rowData.stepper) {
                    rowData.stepper.setMax(left);
                    rowData.stepper.setValue(1);
                } else {
                    rowData.stepper = initStepper(stepperEl, {
                        min: 1,
                        max: left,
                        value: 1,
                        onChange: function (v) {
                            var currentSp = findSponsorship(rowData.sponsorshipId);
                            rowData.qty = v;
                            costEl.textContent = fmt(currentSp.cost * v);
                            syncSponsorBlocks(id, rowData.sponsorshipId, v, currentSp.name);
                            updateTotal();
                        }
                    });
                }
                rowData.qty = 1;
                costEl.textContent = fmt(sp.cost);
                row.classList.remove("has-error");

                syncSponsorBlocks(id, val, 1, sp.name);
            } else {
                bottomEl.style.display = "none";
                rowData.sponsorshipId  = null;
                rowData.qty            = 0;
                syncSponsorBlocks(id, "", 0, "");
            }

            refreshAllSponsorOptions();
            updateTotal();
        });

        removeBtn.addEventListener("click", function () {
            if (rowData.stepper) rowData.stepper.destroy();
            syncSponsorBlocks(id, rowData.sponsorshipId || "", 0, "");
            sponsorshipRows = sponsorshipRows.filter(function (r) { return r.id !== id; });
            row.style.animation = "slideOut .2s ease forwards";
            setTimeout(function () {
                row.remove();
                refreshAllSponsorOptions();
                updateTotal();
            }, 200);
        });

        sponsorshipRows.push(rowData);
        updateAddBtnState();
    }

    addSponsorshipBtn.addEventListener("click", addSponsorshipRow);

    var entryStepper = initStepper(entryStepperEl, {
        min: 1, max: Infinity, value: 1,
        onChange: function (v) {
            entryTotalEl.textContent = fmt(v * ENTRY_COST);
            syncEntryBlocks(v);
            updateTotal();
        }
    });

    syncEntryBlocks(1);

    function updateTotal() {
        var entryCount  = entryStepper.getValue();
        var entryCost   = entryCount * ENTRY_COST;
        var sponsorCost = 0;
        var extraAnglerCost = 0;

        sponsorshipRows.forEach(function (r) {
            if (r.sponsorshipId && r.qty > 0) {
                var sp = findSponsorship(r.sponsorshipId);
                if (sp) sponsorCost += sp.cost * r.qty;
            }
        });

        crewBlocks.forEach(function (b) {
            var extra = Math.max(0, b.anglerCount - FREE_ANGLERS);
            extraAnglerCost += extra * EXTRA_ANGLER_COST;
        });

        var total = entryCost + sponsorCost + extraAnglerCost;

        summaryBody.innerHTML = "";
        addSummaryRow("Tournament Entr" + (entryCount === 1 ? "y" : "ies") + " (" + entryCount + "\u00D7)", fmt(entryCost));

        if (extraAnglerCost > 0) {
            var totalExtra = 0;
            crewBlocks.forEach(function (b) { totalExtra += Math.max(0, b.anglerCount - FREE_ANGLERS); });
            addSummaryRow("Extra Anglers (" + totalExtra + "\u00D7)", fmt(extraAnglerCost));
        }

        sponsorshipRows.forEach(function (r) {
            if (r.sponsorshipId && r.qty > 0) {
                var sp = findSponsorship(r.sponsorshipId);
                if (sp) {
                    var label = sp.name + (r.qty > 1 ? " (" + r.qty + "\u00D7)" : "");
                    addSummaryRow(label, fmt(sp.cost * r.qty));
                }
            }
        });

        summaryTotal.textContent = fmt(total);
    }

    function addSummaryRow(label, cost) {
        var row = document.createElement("div");
        row.className = "form__summary-row";
        row.innerHTML = "<span>" + label + "</span><span>" + cost + "</span>";
        summaryBody.appendChild(row);
    }

    function setError(el, show) {
        var group = el.closest(".form__group");
        if (!group) return;
        if (show) group.classList.add("has-error");
        else      group.classList.remove("has-error");
    }

    function validateField(input) {
        if (input.type === "text" && input.required) {
            var empty = !input.value.trim();
            setError(input, empty);
            return !empty;
        }
        return true;
    }

    function validateForm() {
        var valid = true;

        form.querySelectorAll('input[type="text"][required]').forEach(function (inp) {
            if (!validateField(inp)) valid = false;
        });

        form.querySelectorAll('.custom-select[data-required="true"]').forEach(function (cs) {
            var val   = cs.querySelector('input[type="hidden"]').value;
            var group = cs.closest(".form__group");
            if (!val) { if (group) group.classList.add("has-error"); valid = false; }
            else      { if (group) group.classList.remove("has-error"); }
        });
        crewBlocks.forEach(function (block) {
            var rows = block.anglerList.querySelectorAll(".crew-block__angler-row");
            rows.forEach(function (row) {
                var nameInput = row.querySelector('input[type="text"]');
                var sizeSelect = row.querySelector('.custom-select');
                if (nameInput && nameInput.value.trim() && sizeSelect) {
                    var sizeVal = sizeSelect.querySelector('input[type="hidden"]').value;
                    var sGroup  = sizeSelect.closest(".form__group");
                    if (!sizeVal) { if (sGroup) sGroup.classList.add("has-error"); valid = false; }
                    else          { if (sGroup) sGroup.classList.remove("has-error"); }
                }
            });
        });

        sponsorshipRows.forEach(function (r) {
            if (!r.sponsorshipId) {
                r.el.classList.add("has-error");
                valid = false;
            } else {
                r.el.classList.remove("has-error");
            }
        });

        return valid;
    }

    form.addEventListener("input", function (e) {
        if (e.target.matches('input[type="text"]') && e.target.value.trim()) {
            setError(e.target, false);
        }
    });
    form.addEventListener("focusout", function (e) {
        if (e.target.matches('input[type="text"][required]')) {
            validateField(e.target);
        }
    });

    function collectFormData() {
        var data = {
            companyName: document.getElementById("companyName").value.trim(),
            entryCount: entryStepper.getValue(),
            sponsorships: [],
            crews: [],
            total: 0
        };

        sponsorshipRows.forEach(function (r) {
            if (r.sponsorshipId && r.qty > 0) {
                var sp = findSponsorship(r.sponsorshipId);
                if (sp) {
                    data.sponsorships.push({
                        name: sp.name,
                        qty: r.qty,
                        total: sp.cost * r.qty
                    });
                }
            }
        });

        crewBlocks.forEach(function (block) {
            var prefix = "cb" + block.id + "_";
            var crew = {
                label: block.label,
                type: block.type,
                boatName: (form.querySelector('[name="' + prefix + 'boatName"]') || {}).value || "",
                boatMakeSize: (form.querySelector('[name="' + prefix + 'boatMakeSize"]') || {}).value || "",
                captainName: (form.querySelector('[name="' + prefix + 'captainName"]') || {}).value || "",
                captainShirt: (form.querySelector('[name="' + prefix + 'captainShirt"]') || {}).value || "",
                anglers: []
            };

            var rows = block.anglerList.querySelectorAll(".crew-block__angler-row");
            rows.forEach(function (row) {
                var nameInput = row.querySelector('input[type="text"]');
                var shirtInput = row.querySelector('input[type="hidden"]');
                crew.anglers.push({
                    name: nameInput ? nameInput.value.trim() : "",
                    shirt: shirtInput ? shirtInput.value : ""
                });
            });

            data.crews.push(crew);
        });

        var total = data.entryCount * ENTRY_COST;
        data.sponsorships.forEach(function (s) { total += s.total; });
        crewBlocks.forEach(function (b) {
            total += Math.max(0, b.anglerCount - FREE_ANGLERS) * EXTRA_ANGLER_COST;
        });
        data.total = total;

        return data;
    }


    form.addEventListener("submit", function (e) {
        e.preventDefault();

        if (honeypot && honeypot.value) {
            modal.classList.add("is-visible");
            return;
        }

        if (!validateForm()) {
            form.classList.add("form--shake");
            setTimeout(function () { form.classList.remove("form--shake"); }, 400);
            var firstErr = form.querySelector(".has-error");
            if (firstErr) firstErr.scrollIntoView({ behavior: "smooth", block: "center" });
            return;
        }

        var slots = getSlots();
        var ok = true;
        sponsorshipRows.forEach(function (r) {
            if (r.sponsorshipId && r.qty > 0) {
                var avail = slots[r.sponsorshipId] || 0;
                if (avail < r.qty) {
                    var sp = findSponsorship(r.sponsorshipId);
                    alert("Sorry, only " + avail + " slot(s) remain for " + sp.name + ". Please adjust your quantity.");
                    ok = false;
                } else {
                    slots[r.sponsorshipId] -= r.qty;
                }
            }
        });
        if (!ok) return;
        saveSlots(slots);

        var payload = collectFormData();
        var submitBtn = document.getElementById("submitBtn");
        submitBtn.disabled = true;
        submitBtn.textContent = "Submitting\u2026";

        fetch("submit.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        })
        .then(function (res) { return res.json(); })
        .then(function (data) {
            if (data.success) {
                modal.classList.add("is-visible");
                resetForm();
            }
        })
        .catch(function () {
            modal.classList.add("is-visible");
            resetForm();
        })
        .finally(function () {
            submitBtn.disabled = false;
            submitBtn.textContent = "Submit Entry Form";
        });
    });

    function resetForm() {
        form.reset();

        crewBlocks.slice().forEach(function (b) { b.el.remove(); });
        crewBlocks = [];
        blockIdCounter = 0;

        sponsorshipRows.forEach(function (r) {
            if (r.stepper) r.stepper.destroy();
            r.el.remove();
        });
        sponsorshipRows = [];
        rowCounter = 0;

        entryStepper.setValue(1);
        syncEntryBlocks(1);
        refreshAllSponsorOptions();
        updateAddBtnState();
        updateTotal();
    }

    modalClose.addEventListener("click", function () { modal.classList.remove("is-visible"); });
    modal.addEventListener("click", function (e) { if (e.target === modal) modal.classList.remove("is-visible"); });

    updateAddBtnState();
    updateTotal();
})();
