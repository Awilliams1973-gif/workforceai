(function () {
  'use strict';

  const script = document.currentScript;
  const pilotId = script && script.dataset.pilotId;
  const siteKey = script && script.dataset.siteKey;
  const endpoint = script && script.dataset.endpoint;
  if (!pilotId || !siteKey || !endpoint) {
    console.error('Customer inquiry widget requires a pilot ID, site key, and endpoint.');
    return;
  }
  let endpointUrl;
  try {
    endpointUrl = new URL(endpoint);
  } catch {
    console.error('Customer inquiry widget endpoint is invalid.');
    return;
  }
  if (endpointUrl.protocol !== 'https:' || !endpointUrl.hostname.endsWith('.supabase.co') ||
      endpointUrl.pathname !== '/functions/v1/customer-inquiry') {
    console.error('Customer inquiry widget endpoint is not an allowed Supabase endpoint.');
    return;
  }

  const root = document.createElement('div');
  root.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483000;font:14px Arial,sans-serif;color:#142d2b;';
  root.innerHTML = '<button type="button" aria-expanded="false" style="border:0;border-radius:20px;padding:12px 18px;background:#0d9488;color:white;cursor:pointer;font:inherit">Contact us</button>' +
    '<section hidden class="wfa-inquiry-form" aria-label="Contact form" style="box-sizing:border-box;width:min(340px,calc(100vw - 32px));max-height:calc(100vh - 80px);overflow:auto;margin-top:8px;padding:16px;background:white;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 6px 24px #0003">' +
    '<form><h2 style="margin:0 0 8px;font-size:18px">Send an inquiry</h2>' +
    '<p style="font-size:12px">Leave an email address or phone number so the business can respond.</p>' +
    '<label>Name <input name="name" maxlength="100" autocomplete="name"></label>' +
    '<label>Email <input name="email" type="email" maxlength="254" autocomplete="email"></label>' +
    '<label>Phone <input name="phone" type="tel" maxlength="30" autocomplete="tel"></label>' +
    '<label>Message <textarea name="message" maxlength="2000" required></textarea></label>' +
    '<div class="customer-inquiry-challenge"></div><p role="status" aria-live="polite"></p>' +
    '<button type="submit" disabled style="border:0;border-radius:6px;padding:9px 14px;background:#0d9488;color:white;cursor:pointer;font:inherit">Send inquiry</button></form></section>';
  const style = document.createElement('style');
  style.textContent = '.wfa-inquiry-form label{display:block;margin:8px 0;font-size:12px}.wfa-inquiry-form input,.wfa-inquiry-form textarea{box-sizing:border-box;display:block;width:100%;margin-top:3px;padding:7px;border:1px solid #94a3b8;border-radius:5px;font:14px Arial,sans-serif}.wfa-inquiry-form textarea{min-height:70px;resize:vertical}.wfa-inquiry-form[hidden]{display:none!important}';
  const section = root.querySelector('section');
  section.prepend(style);
  const toggle = root.querySelector('button');
  const form = root.querySelector('form');
  const status = root.querySelector('[role=status]');
  const submit = form.querySelector('button');
  const challenge = root.querySelector('.customer-inquiry-challenge');
  let token = '';
  let widgetId = null;
  let started = false;
  let submitted = false;
  let submissionFailed = false;
  let loadedScript = null;
  let loadTimer = null;

  function showError(text) {
    token = '';
    submit.disabled = true;
    status.textContent = text;
  }

  function renderChallenge() {
    if (!window.turnstile) {
      showError('Security verification could not load. Close and reopen this form to retry.');
      started = false;
      return;
    }
    try {
      widgetId = window.turnstile.render(challenge, {
        sitekey: siteKey,
        callback: function (value) {
          token = value;
          submit.disabled = false;
          if (!submissionFailed) status.textContent = 'Security check complete.';
        },
        'expired-callback': function () { showError('Security check expired. Please complete it again.'); },
        'error-callback': function () {
          showError('Security verification failed. Close and reopen this form to retry.');
          if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
          widgetId = null;
          started = false;
        },
      });
    } catch (error) {
      console.error('Customer inquiry security verification failed:', error);
      showError('Security verification could not load. Close and reopen this form to retry.');
      started = false;
    }
  }

  function startChallenge() {
    if (started) return;
    started = true;
    status.textContent = 'Loading security verification...';
    if (window.turnstile) {
      renderChallenge();
      return;
    }
    loadedScript = document.createElement('script');
    loadedScript.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    loadedScript.async = true;
    loadedScript.onload = function () {
      clearTimeout(loadTimer);
      renderChallenge();
    };
    loadedScript.onerror = function () {
      clearTimeout(loadTimer);
      loadedScript.remove();
      loadedScript = null;
      started = false;
      showError('Security verification could not load. Close and reopen this form to retry.');
    };
    loadTimer = setTimeout(function () {
      if (loadedScript) {
        loadedScript.onload = null;
        loadedScript.onerror = null;
        loadedScript.remove();
      }
      loadedScript = null;
      started = false;
      showError('Security verification timed out. Close and reopen this form to retry.');
    }, 15000);
    document.head.appendChild(loadedScript);
  }

  toggle.addEventListener('click', function () {
    section.hidden = !section.hidden;
    toggle.setAttribute('aria-expanded', String(!section.hidden));
    if (!section.hidden) {
      if (submitted) {
        submitted = false;
        if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
        widgetId = null;
        started = false;
      }
      startChallenge();
    }
  });

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!token || submit.disabled) return;
    const data = new FormData(form);
    const email = String(data.get('email') || '').trim();
    const phone = String(data.get('phone') || '').trim();
    if (!email && !phone) {
      status.textContent = 'Please enter an email address or phone number.';
      return;
    }
    submit.disabled = true;
    submissionFailed = false;
    status.textContent = 'Sending...';
    try {
      const response = await fetch(endpointUrl.href, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pilotId: pilotId, token: token, name: String(data.get('name') || ''),
          email: email, phone: phone, message: String(data.get('message') || ''),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Your message could not be sent.');
      form.reset();
      token = '';
      submitted = true;
      status.textContent = result.message;
    } catch (error) {
      console.error('Customer inquiry submission failed:', error);
      submissionFailed = true;
      showError(error instanceof Error ? error.message : 'Your message could not be sent. Please try again.');
      if (widgetId && window.turnstile) window.turnstile.reset(widgetId);
    }
  });
  document.body.appendChild(root);
}());
