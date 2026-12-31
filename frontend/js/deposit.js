/* ============================================================================
   Digital Bank Passbook - Deposit Page Controller
   ============================================================================ */

document.addEventListener('DOMContentLoaded', async () => {
  if (!App.requireAuth()) return;

  const balanceEl = document.getElementById('availableBalance');
  const acctEl = document.getElementById('depositAccountNo');
  const form = document.getElementById('depositForm');
  const amountInput = document.getElementById('depositAmount');
  const descInput = document.getElementById('depositDescription');
  const receiptCard = document.getElementById('receiptCard');

  async function refreshBalance() {
    try {
      const res = await App.request('/accounts/balance');
      balanceEl.textContent = App.formatINR(res.data.balance);
      acctEl.textContent = res.data.accountNumberMasked;
    } catch (err) {
      App.showAlert('depositAlert', err.message || 'Unable to fetch current balance.');
    }
  }

  // Quick amount suggestion chips
  document.querySelectorAll('[data-quick-amount]').forEach((btn) => {
    btn.addEventListener('click', () => {
      amountInput.value = btn.dataset.quickAmount;
      amountInput.focus();
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    App.hideAlert('depositAlert');

    const rawAmount = amountInput.value.trim();
    const description = descInput.value.trim();
    const submitBtn = document.getElementById('depositSubmitBtn');

    // Frontend validation
    if (!/^\d+(\.\d{1,2})?$/.test(rawAmount) || Number(rawAmount) <= 0) {
      return App.showAlert(
        'depositAlert',
        'Please enter a valid positive deposit amount (up to 2 decimal places).'
      );
    }
    if (description.length < 3) {
      return App.showAlert('depositAlert', 'Please enter a short description (at least 3 characters).');
    }

    App.setButtonLoading(submitBtn, true, 'Recording deposit...');

    try {
      const res = await App.request('/transactions/deposit', {
        method: 'POST',
        body: { amount: rawAmount, description },
      });

      const { transaction, newBalance } = res.data;
      balanceEl.textContent = App.formatINR(newBalance);

      // Update cached account balance
      const cached = App.getAccount() || {};
      App.setSession({ account: { ...cached, balance: newBalance } });

      App.showAlert('depositAlert', res.message, 'success');
      App.toast(`Deposited ${App.formatINR(transaction.amount)}`, 'success');

      document.getElementById('rcptTxnId').textContent = transaction.transactionId;
      document.getElementById('rcptDate').textContent = App.formatDateTime(transaction.transactionDate);
      document.getElementById('rcptDesc').textContent = transaction.description;
      document.getElementById('rcptAmount').textContent = `+${App.formatINR(transaction.amount)}`;
      document.getElementById('rcptBalance').textContent = App.formatINR(transaction.balanceAfterTransaction);
      receiptCard.classList.remove('hidden');

      form.reset();
    } catch (err) {
      App.showAlert('depositAlert', err.message || 'Deposit failed. Please try again.');
    } finally {
      App.setButtonLoading(submitBtn, false);
    }
  });

  await refreshBalance();
});
