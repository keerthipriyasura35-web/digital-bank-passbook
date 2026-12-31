/* ============================================================================
   Digital Bank Passbook - Registration & Login Page Handlers
   ============================================================================ */

document.addEventListener('DOMContentLoaded', () => {
  const registerForm = document.getElementById('registerForm');
  const loginForm = document.getElementById('loginForm');

  // If already logged in, send user directly to dashboard
  if (App.redirectIfLoggedIn()) return;

  // ---------- Registration Handler ----------
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      App.hideAlert('authAlert');

      const name = document.getElementById('name').value.trim();
      const email = document.getElementById('email').value.trim();
      const phone = document.getElementById('phone').value.trim();
      const accountType = document.getElementById('accountType').value;
      const password = document.getElementById('password').value;
      const confirmPassword = document.getElementById('confirmPassword').value;
      const submitBtn = document.getElementById('registerSubmitBtn');

      // Frontend validation
      if (name.length < 2) {
        return App.showAlert('authAlert', 'Full name must be at least 2 characters long.');
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return App.showAlert('authAlert', 'Please enter a valid email address.');
      }
      if (!/^[0-9]{10}$/.test(phone)) {
        return App.showAlert('authAlert', 'Phone number must be exactly 10 digits.');
      }
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        return App.showAlert(
          'authAlert',
          'Password must be at least 8 characters and include both letters and numbers.'
        );
      }
      if (password !== confirmPassword) {
        return App.showAlert('authAlert', 'Password and confirm password do not match.');
      }

      App.setButtonLoading(submitBtn, true, 'Creating account...');

      try {
        const res = await App.request('/auth/register', {
          method: 'POST',
          skipAuthRedirect: true,
          body: { name, email, phone, accountType, password, confirmPassword },
        });

        App.showAlert('authAlert', res.message || 'Account created! Redirecting to login...', 'success');
        registerForm.reset();

        setTimeout(() => {
          window.location.href = `login.html?registered=1&email=${encodeURIComponent(email)}`;
        }, 1200);
      } catch (err) {
        App.showAlert('authAlert', err.message || 'Registration failed. Please try again.');
        App.setButtonLoading(submitBtn, false);
      }
    });
  }

  // ---------- Login Handler ----------
  if (loginForm) {
    const params = new URLSearchParams(window.location.search);
    if (params.get('registered') === '1') {
      App.showAlert(
        'authAlert',
        'Registration successful! Please log in with your email and password.',
        'success'
      );
    } else if (params.get('expired') === '1') {
      App.showAlert('authAlert', 'Your session expired. Please log in again.', 'warning');
    }

    const prefillEmail = params.get('email');
    if (prefillEmail) {
      document.getElementById('email').value = prefillEmail;
    }

    const fillDemoBtn = document.getElementById('fillDemoBtn');
    if (fillDemoBtn) {
      fillDemoBtn.addEventListener('click', () => {
        document.getElementById('email').value = 'aarav.demo@passbook.edu';
        document.getElementById('password').value = 'Password123';
      });
    }

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      App.hideAlert('authAlert');

      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;
      const submitBtn = document.getElementById('loginSubmitBtn');

      if (!email || !password) {
        return App.showAlert('authAlert', 'Please enter both your email address and password.');
      }

      App.setButtonLoading(submitBtn, true, 'Signing in...');

      try {
        const res = await App.request('/auth/login', {
          method: 'POST',
          skipAuthRedirect: true,
          body: { email, password },
        });

        App.setSession({
          token: res.token,
          user: res.data.user,
          account: res.data.account,
        });

        window.location.href = 'dashboard.html';
      } catch (err) {
        App.showAlert('authAlert', err.message || 'Invalid email or password.');
        App.setButtonLoading(submitBtn, false);
      }
    });
  }
});
