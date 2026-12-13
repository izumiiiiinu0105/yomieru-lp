// yomieru LP の動き（依存なし）
(() => {
  // 申し込み・規約・お問い合わせの行き先は依頼アプリ（https://yomieru.com）。
  // このPCで開いたとき（localhost・127.0.0.1・ファイル）だけ、このPCの依頼アプリにつなぐ
  const PROD = 'https://yomieru.com';
  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|)$/.test(location.hostname);
  const APP = LOCAL ? 'http://127.0.0.1:8765' : PROD;
  if (LOCAL) document.querySelectorAll(`a[href^="${PROD}"]`).forEach((a) => { a.href = APP + a.getAttribute('href').slice(PROD.length); });
  const params = new URLSearchParams(location.search);
  const setParam = (k, v) => { const p = new URLSearchParams(location.search); p.set(k, v); history.replaceState(null, '', `${location.pathname}?${p}${location.hash}`); };

  // ---- レポートのタブ（矢印キーでも切り替え）
  const tabs = [...document.querySelectorAll('[role=tab][data-tab]')];
  function selectTab(t, focus) {
    tabs.forEach((b) => {
      const on = b === t;
      b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
      document.getElementById(b.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) t.focus();
  }
  tabs.forEach((b, i) => {
    b.addEventListener('click', () => { selectTab(b); setParam('report', b.dataset.tab); });
    b.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const n = tabs[(i + d + tabs.length) % tabs.length];
      selectTab(n, true); setParam('report', n.dataset.tab);
    });
  });
  const startTab = tabs.find((b) => b.dataset.tab === params.get('report'));
  if (startTab) selectTab(startTab);

  // ---- スクロールで現れる
  const rv = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    rv.forEach((el) => io.observe(el));
  } else rv.forEach((el) => el.classList.add('in'));

  // ---- スマートフォンの固定CTA：ファーストビュー・最後のCTA・お問い合わせが見えている間は隠す
  const fix = document.querySelector('[data-fixcta]');
  const watch = [document.querySelector('.fv'), document.querySelector('[data-last]'), document.querySelector('#contact')];
  if (fix && 'IntersectionObserver' in window) {
    const seen = new Set();
    const io2 = new IntersectionObserver((es) => {
      es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
      fix.classList.toggle('hide', seen.size > 0);
    });
    watch.forEach((el) => el && io2.observe(el));
  }

  // ---- お問い合わせ：依頼アプリに送る（ログイン不要）
  const cf = document.querySelector('[data-contact]');
  if (cf) {
    const msg = cf.querySelector('.cf-msg'), send = cf.querySelector('.cf-send');
    const KEYS = ['company', 'name', 'email', 'tel', 'kind', 'message', 'agree'];
    const showErr = (fields) => {
      let first = null;
      KEYS.forEach((k) => {
        const el = cf.elements[k], box = document.getElementById(`cf-${k}-err`), t = fields[k] || '';
        box.textContent = t; el.setAttribute('aria-invalid', t ? 'true' : 'false');
        if (t) el.setAttribute('aria-describedby', box.id); else el.removeAttribute('aria-describedby');
        if (t && !first) first = el;
      });
      if (first) first.focus();
      return !first;
    };
    const check = () => {
      const v = (k) => cf.elements[k].value.trim(), e = {};
      if (!v('company')) e.company = '会社名を入力してください。';
      if (!v('name')) e.name = 'お名前を入力してください。';
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email'))) e.email = 'メールアドレスを確かめてください（例：taro@example.co.jp）。';
      if (v('tel') && !/^[0-9+\-() ]{6,20}$/.test(v('tel'))) e.tel = '電話番号は数字とハイフンで入力してください。';
      if (!v('kind')) e.kind = 'お問い合わせの種類を選んでください。';
      if (!v('message')) e.message = 'お問い合わせの内容を入力してください。';
      if (!cf.elements.agree.checked) e.agree = '個人情報の取り扱いへの同意が必要です。';
      return e;
    };
    cf.addEventListener('submit', async (ev) => {
      ev.preventDefault(); msg.textContent = ''; msg.classList.remove('ng');
      if (!showErr(check())) return;
      const body = Object.fromEntries(['company', 'name', 'email', 'tel', 'kind', 'message', 'website'].map((k) => [k, cf.elements[k].value.trim()]));
      body.agree = cf.elements.agree.checked;
      send.disabled = true; send.textContent = '送信しています…';
      try {
        const r = await fetch(`${APP}/api/contact`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const j = await r.json().catch(() => ({}));
        if (r.ok) { cf.reset(); msg.textContent = '送信しました。内容を確かめて、メールでご連絡します。'; }
        else { if (j.fields) showErr(j.fields); msg.textContent = j.error || '送信できませんでした。時間をおいてお試しください。'; msg.classList.add('ng'); }
      } catch (e) {
        msg.textContent = '送信できませんでした。通信の状態を確かめて、もう一度お試しください。'; msg.classList.add('ng');
      } finally { send.disabled = false; send.textContent = '送信する'; }
    });
  }

  // ---- フッターの規約などのリンク：ページを作るまでは押しても動かない
  document.querySelectorAll('a[data-todo]').forEach((x) => x.addEventListener('click', (e) => e.preventDefault()));

  const y = document.querySelector('[data-year]');
  if (y) y.textContent = new Intl.DateTimeFormat('ja-JP', { year: 'numeric' }).format(new Date()).replace('年', '');
})();
