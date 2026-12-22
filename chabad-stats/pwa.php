<?php

if ( ! defined( 'ABSPATH' ) ) exit;

define( 'CBV_PWA_VER', '1' );

function cbv_pwa_icon( $f ) { return plugins_url( 'icons/' . $f, __FILE__ ); }

function cbv_pwa_manifest() {
	header( 'Content-Type: application/manifest+json; charset=utf-8' );
	header( 'Cache-Control: no-cache, max-age=0' );
	$sc = function ( $name, $view ) { return array( 'name' => $name, 'url' => CBV_PATH . '/?app=1#/' . $view, 'icons' => array( array( 'src' => cbv_pwa_icon( 'icon-96-v2.png' ), 'sizes' => '96x96' ) ) ); };
	echo wp_json_encode( array(
		'id'               => CBV_PATH . '/',
		'name'             => 'Chabad Stats',
		'short_name'       => 'Chabad Stats',
		'description'      => 'Visitor activity for your websites.',
		'start_url'        => CBV_PATH . '/?app=1',
		'scope'            => CBV_PATH . '/',
		'display'          => 'standalone',
		'orientation'      => 'any',
		'background_color' => '#e9eef5',
		'theme_color'      => '#1b4580',
		'categories'       => array( 'productivity', 'business' ),
		'icons'            => array(

			array( 'src' => cbv_pwa_icon( 'icon-192-v3.png' ), 'sizes' => '192x192', 'type' => 'image/png', 'purpose' => 'any' ),
			array( 'src' => cbv_pwa_icon( 'icon-512-v3.png' ), 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'any' ),
			array( 'src' => cbv_pwa_icon( 'icon-1024-v3.png' ), 'sizes' => '1024x1024', 'type' => 'image/png', 'purpose' => 'any' ),

			// so the 1024 one is the screen's own background colour with a small tile in the middle; the 432 one (full tile) is for the home screen.

			array( 'src' => cbv_pwa_icon( 'icon-maskable-432-v4.png' ), 'sizes' => '432x432', 'type' => 'image/png', 'purpose' => 'maskable' ),
			array( 'src' => cbv_pwa_icon( 'icon-maskable-1024-v4.png' ), 'sizes' => '1024x1024', 'type' => 'image/png', 'purpose' => 'maskable' ),
		),
		'shortcuts'        => array( $sc( 'Visitor Activity', 'activity' ), $sc( 'Summary', 'summary' ) ),
	), JSON_UNESCAPED_SLASHES );
	exit;
}

function cbv_pwa_sw() {
	header( 'Content-Type: application/javascript; charset=utf-8' );
	header( 'Cache-Control: no-cache, no-store, max-age=0' );
	header( 'Service-Worker-Allowed: ' . CBV_PATH . '/' );
	$base = CBV_PATH;
	$v = CBV_PWA_VER;
	$off = CBV_PATH . '/offline';
	$icon = cbv_pwa_icon( 'icon-192-v3.png' );
	$badge = cbv_pwa_icon( 'badge-96-v1.png' ); // Android draws only the shape of the badge: must be white on transparent
	echo <<<JS
// Chabad Stats service worker v{$v}. No visitor data is stored here: every page and every request goes to the server.
// Only a small "You're offline" page is kept, for when there is no internet.
const OFF = 'cbv-offline-{$v}';
const PAGE = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Chabad Stats</title><style>body{margin:0;font:16px/1.5 "Open Sans",Roboto,Arial,sans-serif;background:#e9eef5;color:#1d2733;display:grid;place-items:center;min-height:100vh;text-align:center;padding:24px;box-sizing:border-box}b{display:block;font-size:20px;margin-bottom:6px;color:#1b3f7a}button{margin-top:18px;height:44px;padding:0 22px;border:0;border-radius:6px;background:#1b4580;color:#fff;font:inherit}</style></head><body><div><b>You’re offline</b>Chabad Stats needs an internet connection.<br><button onclick="location.reload()">Try again</button></div></body></html>';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(OFF).then(c => c.put('{$off}', new Response(PAGE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })))); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.indexOf('cbv-offline-') === 0 && k !== OFF).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Notifications: the push itself is empty; ask our server what to show (this device's secret is kept in cache 'cbv-push').
const ICON = '{$icon}', BADGE = '{$badge}', LIST = '{$base}/#/activity';
const show = (t, o) => self.registration.showNotification(t, Object.assign({ icon: ICON, badge: BADGE }, o));
// if the kept secret is gone, ask by this
// device's push address instead; the answer brings the secret back ("k") and it is kept again.
const byEp = c => self.registration.pushManager.getSubscription().then(sub => !sub ? { items: [] } :
  fetch('{$base}/n/ep', { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ep: sub.endpoint }) })
    .then(r => r.json()).then(d => (d && d.k ? c.put('/push-secret', new Response(d.k)).then(() => d) : d)));
const ask = () => caches.open('cbv-push').then(c => c.match('/push-secret').then(r => (r ? r.text() : '')).then(s => {
  if (!s) return byEp(c);
  return fetch('{$base}/n/' + s, { cache: 'no-store', credentials: 'omit' }).then(r => r.json()).then(d => (d && d.items && d.items.length ? d : byEp(c)));
}));
// Each visit = its own notification (title = site + page, text = place · device · ISP · where from), and tapping it opens that visitor.
// More than MAX at once: the newest MAX, plus one line for the rest that opens Visitor Activity.
const MAX = 6;
const one = (x, quiet) => show(x.title, { body: x.body, tag: x.tag, renotify: false, silent: !!quiet, data: { url: x.url } });
self.addEventListener('push', e => {
  e.waitUntil(ask()
    .then(d => {
      const it = (d && d.items) || [];
      if (!it.length) return show('Chabad Stats', { body: 'New visitor activity. Tap to see it.', tag: 'cbv', data: { url: LIST } });
      if (d.again) return Promise.all(it.map(x => one(x, true)));
      const more = it.length - MAX;
      return Promise.all(it.slice(-MAX).map(x => one(x))).then(() => (more > 0 ? show('Chabad Stats', { body: more + ' more new visit' + (more === 1 ? '' : 's') + '. Tap to see Visitor Activity.', tag: 'cbv-many', data: { url: LIST } }) : 0));
    })
    .catch(() => show('Chabad Stats', { body: 'New visitor activity.', tag: 'cbv', data: { url: LIST } })));
});
// Tap: the app, if it is open, moves to that screen itself (so its Back button leads back where you were); a page that does not
// answer within a second (older version) is loaded at that address instead; no window open = open one there.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '{$base}/', self.location.origin).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => x.focused && x.url.indexOf(self.registration.scope) === 0) || cs.find(x => x.url.indexOf(self.registration.scope) === 0);
    if (!c) return clients.openWindow(url);
    return c.focus().then(w => new Promise(ok => {
      w = w || c;
      let done = false;
      const ch = new MessageChannel();
      ch.port1.onmessage = () => { done = true; ok(); };
      try { w.postMessage({ cbvGo: url }, [ch.port2]); } catch (x) {}
      setTimeout(() => { if (!done) ok(w.navigate ? w.navigate(url).catch(() => clients.openWindow(url)) : clients.openWindow(url)); }, 1000);
    }));
  }));
});
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return; // everything else goes straight to the network as usual
  e.respondWith(fetch(e.request).catch(() => caches.match('{$off}')));
});
JS;
	exit;
}

/** <head> tags for the app page and the sign-in page. */
function cbv_pwa_head() {
	?>
<link rel="manifest" href="<?php echo esc_attr( CBV_PATH ); ?>/manifest.webmanifest">
<meta name="theme-color" content="#1b4580">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="Chabad Stats">
<link rel="apple-touch-icon" href="<?php echo esc_url( cbv_pwa_icon( 'apple-touch-icon-v2.png' ) ); ?>">
<script>if ('serviceWorker' in navigator) addEventListener('load', function () { navigator.serviceWorker.register('<?php echo esc_js( CBV_PATH ); ?>/sw.js', { scope: '<?php echo esc_js( CBV_PATH ); ?>/' }).catch(function () {}); });
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.cbvInstall = e; });</script>
	<?php
}
