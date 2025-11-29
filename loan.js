function qs(sel) { return document.querySelector(sel) }

document.addEventListener('DOMContentLoaded', () => {
    try {
        const form = qs('#loanForm');
        const calcBtn = qs('#calcBtn');
        const calcResult = qs('#calcResult');
        const formError = qs('#formError');

        if (!form) {
            console.warn('loan.js: #loanForm not found');
            return;
        }

        // prefill from query
        // prefill from query or hidden inputs
        const params = new URLSearchParams(window.location.search);
        const schemeName = params.get('scheme') || qs('#scheme').value || '';
        const amt = params.get('requestedAmount') || '';
        const maxParam = params.get('maxAmount');
        const rateParam = params.get('interestPercent') || params.get('interest') || params.get('rate');
        const maxVal = maxParam != null ? Number(maxParam) : Number(qs('#maxAmount').value || 0);
        const rateVal = rateParam != null ? Number(rateParam) : Number(qs('#interestPercent').value || 0);

        // populate display and hidden inputs
        const schemeDisplay = qs('#schemeName');
        const schemeMaxDisplay = qs('#schemeMax');
        const schemeRateDisplay = qs('#schemeRate');
        if (schemeDisplay) schemeDisplay.innerText = schemeName || '-';
        if (schemeMaxDisplay) schemeMaxDisplay.innerText = maxVal || '-';
        if (schemeRateDisplay) schemeRateDisplay.innerText = rateVal || '-';
        const schemeInput = qs('#scheme');
        if (schemeInput) schemeInput.value = schemeName;
        const maxInput = qs('#maxAmount');
        if (maxInput) maxInput.value = maxVal;
        const rateInput = qs('#interestPercent');
        if (rateInput) rateInput.value = rateVal;
        const amtInput = qs('#amount');
        if (amtInput && amt) amtInput.value = amt;

        if (calcBtn) {
            calcBtn.addEventListener('click', () => {
                // read scheme details from hidden inputs populated earlier
                const selVal = qs('#scheme') ? qs('#scheme').value : '';
                const max = Number(qs('#maxAmount').value || 0);
                const rate = Number(qs('#interestPercent').value || 0);
                const amount = Number(qs('#amount').value || 0);
                if (amount <= 0 || amount > max) {
                    if (calcResult) calcResult.innerText = 'Enter valid amount within scheme max';
                    return;
                }
                const interest = (amount * rate) / 100;
                const total = amount + interest;
                const monthly = Math.round(total / 12);
                if (calcResult) calcResult.innerText = `Interest: ${interest} | Total: ${total} | Monthly EMI: ${monthly}`;
            });
        }

        form.addEventListener('submit', async(e) => {
            e.preventDefault();
            if (formError) formError.innerText = '';
            const nameEl = qs('#name');
            const mobileEl = qs('#mobile');
            const emailEl = qs('#email');
            const sel = qs('#schemeSelect');
            const amountEl = qs('#amount');

            const name = nameEl ? nameEl.value.trim() : '';
            const mobile = mobileEl ? mobileEl.value.trim() : '';
            const email = emailEl ? emailEl.value.trim() : '';
            // get scheme data from hidden inputs (populated from URL params)
            const schemeVal = qs('#scheme') ? qs('#scheme').value : schemeName;
            const max = Number(qs('#maxAmount').value || 0);
            const rate = Number(qs('#interestPercent').value || 0);
            const amountVal = amountEl ? Number(amountEl.value || 0) : 0;

            if (!name || !mobile || !email) { if (formError) formError.innerText = 'Please fill name, mobile and email'; return; }
            if (amountVal <= 0 || amountVal > max) { if (formError) formError.innerText = `Amount must be between 1 and ${max}`; return; }

            const payload = { name, mobile, email, scheme: schemeVal || '', maxAmount: max, requestedAmount: amountVal, interestPercent: rate };
            try {
                const resp = await fetch('/take-loan', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
                const json = await resp.json();
                if (json.success) {
                    alert('Loan application saved. ID: ' + json.id);
                    window.location = '/history.html';
                } else {
                    if (formError) formError.innerText = 'Server error: ' + (json.error || json.details || 'unknown');
                }
            } catch (err) {
                console.error('submit error', err);
                if (formError) formError.innerText = 'Network or server error';
            }
        });
    } catch (err) {
        console.error('loan.js init error', err);
    }
});