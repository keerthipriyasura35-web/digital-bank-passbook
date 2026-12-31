/* ============================================================================
   Digital Bank Passbook - Transaction History Page Controller
   ============================================================================ */

document.addEventListener('DOMContentLoaded', async () => {
  if (!App.requireAuth()) return;

  const filterForm = document.getElementById('filterForm');
  const searchInput = document.getElementById('searchInput');
  const typeFilter = document.getElementById('typeFilter');
  const fromDate = document.getElementById('fromDate');
  const toDate = document.getElementById('toDate');
  const sortOrder = document.getElementById('sortOrder');
  const tbody = document.getElementById('transactionsBody');
  const paginationInfo = document.getElementById('paginationInfo');
  const prevPageBtn = document.getElementById('prevPageBtn');
  const nextPageBtn = document.getElementById('nextPageBtn');
  const resetFiltersBtn = document.getElementById('resetFiltersBtn');
  const txnModal = document.getElementById('txnModal');
  const closeModalBtn = document.getElementById('closeModalBtn');

  let currentPage = 1;
  let totalPages = 1;
  const pageLimit = 15;

  async function fetchTransactions(page = 1) {
    App.hideAlert('txnAlert');
    currentPage = page;

    const params = new URLSearchParams({
      page: String(page),
      limit: String(pageLimit),
      sort: sortOrder.value || 'desc',
    });

    if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
    if (typeFilter.value && typeFilter.value !== 'all') params.set('type', typeFilter.value);
    if (fromDate.value) params.set('from', fromDate.value);
    if (toDate.value) params.set('to', toDate.value);

    tbody.innerHTML = `
      <tr><td colspan="7" class="empty-state">Loading transactions...</td></tr>
    `;

    try {
      const res = await App.request(`/transactions?${params.toString()}`);
      const { transactions, pagination } = res.data;

      totalPages = pagination.totalPages;
      paginationInfo.textContent = `Showing ${transactions.length} of ${pagination.total} transaction(s) (Page ${pagination.page} of ${pagination.totalPages})`;
      prevPageBtn.disabled = pagination.page <= 1;
      nextPageBtn.disabled = pagination.page >= pagination.totalPages;

      if (transactions.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="7">
              <div class="empty-state">
                <strong>No matching transactions found</strong>
                <p>Try adjusting your search query, type filter, or date range.</p>
                <a href="deposit.html" class="btn btn-primary btn-sm">Add Deposit</a>
              </div>
            </td>
          </tr>
        `;
        return;
      }

      tbody.innerHTML = transactions
        .map((txn) => {
          const isDeposit = txn.transactionType === 'deposit';
          return `
            <tr data-txn-id="${App.escapeHtml(txn.transactionId)}" style="cursor:pointer;" title="Click to view full details">
              <td><span class="txn-id">${App.escapeHtml(txn.transactionId)}</span></td>
              <td>${App.formatDateTime(txn.transactionDate)}</td>
              <td>
                <span class="badge ${isDeposit ? 'badge-deposit' : 'badge-withdrawal'}">
                  ${isDeposit ? 'Deposit' : 'Withdrawal'}
                </span>
              </td>
              <td>${App.escapeHtml(txn.description)}</td>
              <td class="text-right tabular fw-700 ${isDeposit ? 'text-green' : 'text-red'}">
                ${isDeposit ? '+' : '-'}${App.formatINR(txn.amount)}
              </td>
              <td><span class="badge badge-status">${App.escapeHtml(txn.status)}</span></td>
              <td class="text-right tabular fw-600">${App.formatINR(txn.balanceAfterTransaction)}</td>
            </tr>
          `;
        })
        .join('');

      tbody.querySelectorAll('tr[data-txn-id]').forEach((row) => {
        row.addEventListener('click', () => openTransactionDetails(row.dataset.txnId));
      });
    } catch (err) {
      App.showAlert('txnAlert', err.message || 'Could not load transactions.');
      tbody.innerHTML = `<tr><td colspan="7" class="empty-state">Failed to load transactions.</td></tr>`;
    }
  }

  async function openTransactionDetails(transactionId) {
    try {
      const res = await App.request(`/transactions/${encodeURIComponent(transactionId)}`);
      const txn = res.data.transaction;
      const isDeposit = txn.transactionType === 'deposit';

      document.getElementById('modalTxnId').textContent = txn.transactionId;
      document.getElementById('modalDate').textContent = App.formatDateTime(txn.transactionDate);
      document.getElementById('modalType').innerHTML = `<span class="badge ${
        isDeposit ? 'badge-deposit' : 'badge-withdrawal'
      }">${isDeposit ? 'Deposit' : 'Withdrawal'}</span>`;
      document.getElementById('modalDesc').textContent = txn.description;
      document.getElementById('modalAmount').textContent = `${isDeposit ? '+' : '-'}${App.formatINR(txn.amount)}`;
      document.getElementById('modalAmount').className = `detail-value tabular fw-700 ${
        isDeposit ? 'text-green' : 'text-red'
      }`;
      document.getElementById('modalStatus').textContent = txn.status.toUpperCase();
      document.getElementById('modalBalance').textContent = App.formatINR(txn.balanceAfterTransaction);

      txnModal.classList.remove('hidden');
    } catch (err) {
      App.toast(err.message || 'Could not fetch transaction details.', 'error');
    }
  }

  closeModalBtn.addEventListener('click', () => txnModal.classList.add('hidden'));
  txnModal.addEventListener('click', (e) => {
    if (e.target === txnModal) txnModal.classList.add('hidden');
  });

  filterForm.addEventListener('submit', (e) => {
    e.preventDefault();
    fetchTransactions(1);
  });

  [typeFilter, sortOrder].forEach((el) => {
    el.addEventListener('change', () => fetchTransactions(1));
  });

  resetFiltersBtn.addEventListener('click', () => {
    searchInput.value = '';
    typeFilter.value = 'all';
    fromDate.value = '';
    toDate.value = '';
    sortOrder.value = 'desc';
    fetchTransactions(1);
  });

  prevPageBtn.addEventListener('click', () => {
    if (currentPage > 1) fetchTransactions(currentPage - 1);
  });

  nextPageBtn.addEventListener('click', () => {
    if (currentPage < totalPages) fetchTransactions(currentPage + 1);
  });

  await fetchTransactions(1);
});
