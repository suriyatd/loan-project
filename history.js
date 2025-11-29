async function load() {
    const res = await fetch('/history-loan');
    const data = await res.json();
    const tbody = document.querySelector('#loansTable tbody');
    tbody.innerHTML = '';
    data.loans.forEach(l => {
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${l.id}</td><td>${l.name}</td><td>${l.mobile}</td><td>${l.email}</td><td>${l.scheme}</td><td>${l.requested_amount}</td><td>${l.interest_percent}</td><td>${l.interest_amount}</td><td>${l.total_amount}</td><td>${l.monthly_emi}</td><td>${new Date(l.created_at).toLocaleString()}</td>`;
        tbody.appendChild(tr);
    });
    document.getElementById('summary').innerText = `Total loans: ${data.totalLoans} | Sum of requested amounts: ${data.totalAmount}`;
}
load();