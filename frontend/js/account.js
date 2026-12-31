/* ============================================================================
   Digital Bank Passbook - Account Details & Profile Update Controller
   ============================================================================ */

document.addEventListener('DOMContentLoaded', async () => {
  if (!App.requireAuth()) return;

  const profileForm = document.getElementById('profileForm');
  const avatarPreview = document.getElementById('avatarPreview');
  const avatarFileInput = document.getElementById('avatarFileInput');
  const removeAvatarBtn = document.getElementById('removeAvatarBtn');

  function renderAccount(user, account) {
    App.setSession({ user, account });
    if (window.updateTopbarUser) window.updateTopbarUser(user, account);

    document.getElementById('detailName').textContent = user.name;
    document.getElementById('detailAcctNo').textContent = account.accountNumberMasked;
    document.getElementById('detailAcctType').textContent = account.accountType;
    document.getElementById('detailEmail').textContent = user.email;
    document.getElementById('detailPhone').textContent = user.phone;
    document.getElementById('detailCreated').textContent = App.formatDate(account.createdAt);
    document.getElementById('detailBalance').textContent = App.formatINR(account.balance);

    document.getElementById('editName').value = user.name;
    document.getElementById('editPhone').value = user.phone;
    document.getElementById('editAccountType').value = account.accountType;
    document.getElementById('readonlyEmail').value = user.email;
    document.getElementById('readonlyAcctNo').value = account.accountNumberMasked;

    if (user.avatarUrl) {
      avatarPreview.innerHTML = `<img src="${App.escapeHtml(user.avatarUrl)}" alt="${App.escapeHtml(user.name)}" />`;
      removeAvatarBtn.classList.remove('hidden');
    } else {
      avatarPreview.textContent = App.getInitials(user.name);
      removeAvatarBtn.classList.add('hidden');
    }
  }

  async function loadAccountDetails() {
    try {
      const res = await App.request('/accounts/me');
      renderAccount(res.data.user, res.data.account);
    } catch (err) {
      App.showAlert('accountAlert', err.message || 'Failed to load account details.');
    }
  }

  // Update safe profile fields (name, phone, accountType)
  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    App.hideAlert('accountAlert');

    const name = document.getElementById('editName').value.trim();
    const phone = document.getElementById('editPhone').value.trim();
    const accountType = document.getElementById('editAccountType').value;
    const submitBtn = document.getElementById('saveProfileBtn');

    if (name.length < 2) {
      return App.showAlert('accountAlert', 'Full name must be at least 2 characters long.');
    }
    if (!/^[0-9]{10}$/.test(phone)) {
      return App.showAlert('accountAlert', 'Phone number must be exactly 10 digits.');
    }

    App.setButtonLoading(submitBtn, true, 'Saving...');

    try {
      const res = await App.request('/accounts/profile', {
        method: 'PUT',
        body: { name, phone, accountType },
      });

      renderAccount(res.data.user, res.data.account);
      App.showAlert('accountAlert', res.message || 'Profile updated successfully.', 'success');
      App.toast('Account profile saved.', 'success');
    } catch (err) {
      App.showAlert('accountAlert', err.message || 'Failed to update profile.');
    } finally {
      App.setButtonLoading(submitBtn, false);
    }
  });

  // Upload optional profile photo (Multer endpoint)
  avatarFileInput.addEventListener('change', async () => {
    const file = avatarFileInput.files?.[0];
    if (!file) return;

    App.hideAlert('accountAlert');

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      avatarFileInput.value = '';
      return App.showAlert('accountAlert', 'Please choose a JPG, PNG, or WEBP image.');
    }
    if (file.size > 2 * 1024 * 1024) {
      avatarFileInput.value = '';
      return App.showAlert('accountAlert', 'Image file size must be 2 MB or smaller.');
    }

    const formData = new FormData();
    formData.append('avatar', file);

    try {
      const res = await App.request('/accounts/avatar', {
        method: 'POST',
        body: formData,
      });
      await loadAccountDetails();
      App.toast(res.message || 'Profile photo updated.', 'success');
    } catch (err) {
      App.showAlert('accountAlert', err.message || 'Could not upload profile photo.');
    } finally {
      avatarFileInput.value = '';
    }
  });

  // Delete permitted profile photo (DELETE endpoint)
  removeAvatarBtn.addEventListener('click', async () => {
    App.hideAlert('accountAlert');
    try {
      const res = await App.request('/accounts/avatar', { method: 'DELETE' });
      await loadAccountDetails();
      App.toast(res.message || 'Profile photo removed.', 'success');
    } catch (err) {
      App.showAlert('accountAlert', err.message || 'Could not remove profile photo.');
    }
  });

  await loadAccountDetails();
});
