/* ============================================================================
   Digital Bank Passbook - Bank Statements Page Controller
   ============================================================================ */

document.addEventListener('DOMContentLoaded', async () => {
  if (!App.requireAuth()) return;

  const fromInput = document.getElementById('stmtFrom');
  const toInput = document.getElementById('stmtTo');
  const previewBtn = document.getElementById('previewStmtBtn');
  const pdfBtn = document.getElementById('downloadPdfBtn');
  const csvBtn = document.getElementById('downloadCsvBtn');
  const previewSection = document.getElementById('statementPreview');
  const tbody = document.getElementById('stmtTableBody');

  // Default to last 30 days
  const today = new Date();
  const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
  toInput.value = today.toISOString().slice(0, 10);
  fromInput.value = thirtyDaysAgo.toISOString().slice(0, 10);

  function getValidatedRange() {
    const from = fromInput.value;
    const to = toInput.value;
    if (from && to && from > to) {
      App.showAlert('stmtAlert', 'Start date cannot be later than end date.');
      return null;
    }
    return { from, to };
  }

  function buildQueryString({ from, to }) {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const qs = params.toString();
    return qs ? `?${qs}` : '';
  }

  // Preset range chips
  document.querySelectorAll('[data-range-days]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const days = btn.dataset.rangeDays;
      if (days === 'all') {
        fromInput.value = '';
        toInput.value = '';
      } else {
        const now = new Date();
        const start = new Date(now.getTime() - Number(days) * 24 * 60 * 60 * 1000);
        fromInput.value = start.toISOString().slice(0, 10);
        toInput.value = now.toISOString().slice(0, 10);
      }
      loadPreview();
    });
  });

  async function loadPreview() {
    App.hideAlert('stmtAlert');
    const range = getValidatedRange();
    if (!range) return;

    App.setButtonLoading(previewBtn, true, 'Generating...');

    try {
      const res = await App.request('/statements/generate', {
        method: 'POST',
        body: { format: 'preview', from: range.from, to: range.to },
      });

      const data = res.data;
      document.getElementById('stmtHolder').textContent = data.accountHolderName;
      document.getElementById('stmtAcctNo').textContent = data.maskedAccountNumber;
      document.getElementById('stmtPeriod').textContent = `${
        range.from ? App.formatDate(range.from) : 'Beginning'
      } to ${range.to ? App.formatDate(range.to) : 'Today'}`;

      document.getElementById('stmtOpening').textContent = App.formatINR(data.openingBalance);
      document.getElementById('stmtDeposits').textContent = `+${App.formatINR(data.totalDeposits)}`;
      document.getElementById('stmtWithdrawals').textContent = `-${App.formatINR(data.totalWithdrawals)}`;
      document.getElementById('stmtClosing').textContent = App.formatINR(data.closingBalance);

      if (!data.transactions || data.transactions.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="6" class="empty-state">
              No transactions found in this date range. You can still download the summary statement as PDF or CSV.
            </td>
          </tr>
        `;
      } else {
        tbody.innerHTML = data.transactions
          .map((txn) => {
            const isDeposit = txn.transactionType === 'deposit';
            return `
              <tr>
                <td>${App.formatDate(txn.transactionDate)}</td>
                <td><span class="txn-id">${App.escapeHtml(txn.transactionId)}</span></td>
                <td>${App.escapeHtml(txn.description)}</td>
                <td>
                  <span class="badge ${isDeposit ? 'badge-deposit' : 'badge-withdrawal'}">
                    ${isDeposit ? 'Deposit' : 'Withdrawal'}
                  </span>
                </td>
                <td class="text-right tabular fw-700 ${isDeposit ? 'text-green' : 'text-red'}">
                  ${isDeposit ? '+' : '-'}${App.formatINR(txn.amount)}
                </td>
                <td class="text-right tabular fw-600">${App.formatINR(txn.balanceAfterTransaction)}</td>
              </tr>
            `;
          })
          .join('');
      }

      previewSection.classList.remove('hidden');
    } catch (err) {
      App.showAlert('stmtAlert', err.message || 'Unable to generate statement preview.');
    } finally {
      App.setButtonLoading(previewBtn, false);
    }
  }

  previewBtn.addEventListener('click', loadPreview);

  pdfBtn.addEventListener('click', async () => {
    App.hideAlert('stmtAlert');
    const range = getValidatedRange();
    if (!range) return;

    App.setButtonLoading(pdfBtn, true, 'Generating PDF...');
    try {
      const filename = await App.downloadFile(
        `/statements/pdf${buildQueryString(range)}`,
        'Digital-Bank-Statement.pdf'
      );
      App.toast(`Downloaded ${filename}`, 'success');
    } catch (err) {
      App.showAlert('stmtAlert', err.message || 'PDF download failed.');
    } finally {
      App.setButtonLoading(pdfBtn, false);
    }
  });

  csvBtn.addEventListener('click', async () => {
    App.hideAlert('stmtAlert');
    const range = getValidatedRange();
    if (!range) return;

    App.setButtonLoading(csvBtn, true, 'Generating CSV...');
    try {
      const filename = await App.downloadFile(
        `/statements/csv${buildQueryString(range)}`,
        'Digital-Bank-Statement.csv'
      );
      App.toast(`Downloaded ${filename}`, 'success');
    } catch (err) {
      App.showAlert('stmtAlert', err.message || 'CSV download failed.');
    } finally {
      App.setButtonLoading(csvBtn, false);
    }
  });

  await loadPreview();
});
