window.YM_SITE = true;   // 読み込めた印（読み込めないときは、index.html の小さな script が隠していた部分を見せる）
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

  // ---- アクセス解析（Google アナリティクス 4）。依頼アプリ（yomieru.com）と同じ測定IDを使い、LP からアプリまでを同じ訪問者として数える。
  // QRコードから来た人は、URLの utm_source（card・video・deck）で見分ける（Caddy の /q/… が付ける）。GA_ID が空のあいだ・手元（localhost）で開いたとき・計測から外したブラウザ（ym_notrack）では何も送らない
  // このブラウザを計測から外すスイッチ（運営者のPC用）。cookie「ym_notrack=1」を yomieru.com 全体（LP も）で共有する
  //   入れる：URLに ?notrack=1 を付けて開く（アプリに管理者でログインしても自動で入る）／外す：?notrack=0
  //   cookie の期限は400日（ブラウザの上限）。開くたびに延ばす
  const NT_DOMAIN = /(^|\.)yomieru\.com$/.test(location.hostname) ? '; domain=yomieru.com' : '';
  const setNoTrack = (on) => { document.cookie = 'ym_notrack=' + (on ? '1; max-age=34560000' : '; max-age=0') + '; path=/; SameSite=Lax' + NT_DOMAIN + (location.protocol === 'https:' ? '; Secure' : ''); };
  (() => { const q = new URLSearchParams(location.search), v = q.get('notrack');
    if (v === '1' || v === '0') { setNoTrack(v === '1'); q.delete('notrack'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } })();
  const NOTRACK = /(^|;\s*)ym_notrack=1/.test(document.cookie);
  if (NOTRACK) setNoTrack(true);
  const GA_ID = 'G-JFBNHZ3TMD';
  const GA = !!GA_ID && !LOCAL && !NOTRACK;
  if (GA) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID);
    const s = document.createElement('script'); s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`; document.head.appendChild(s);
  }
  const track = (name, p) => { if (GA) window.gtag('event', name, p); };
  // アプリへ進むボタン・リンク（診断の依頼・新規登録・ログイン・サンプルレポート）を押したとき
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    let u; try { u = new URL(a.href); } catch (err) { return; }
    if (u.origin !== new URL(APP).origin) return;
    const p = u.pathname;
    const cta = p === '/aio' ? 'diagnose_aio' : p === '/uiux' ? 'diagnose_uiux' : p === '/signup' ? 'signup' : p === '/login' ? 'login' : /\/viewer\//.test(p) ? 'sample_report' : '';
    if (!cta) return;
    const sec = a.closest('section[id], header, footer');
    track('lp_cta_click', { cta, plan: u.searchParams.get('plan') || undefined, section: sec ? (sec.id || sec.tagName.toLowerCase()) : undefined, link_text: a.textContent.replace(/\s+/g, ' ').trim().slice(0, 40) });
  });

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
        if (r.ok) { track('generate_lead', { form: 'contact', inquiry_kind: body.kind || undefined }); cf.reset(); msg.textContent = '送信しました。内容を確かめて、メールでご連絡します。'; }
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
