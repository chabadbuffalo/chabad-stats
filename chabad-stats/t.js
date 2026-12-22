/* Chabad Stats tracker. One tag per site (wp-admin → Chabad Stats → Sites & Setup).
   1. Page views and events. Your pages can add their own: window.cbStats.track('name', {details}).
   2. A random visitor id kept in this site's localStorage, so a returning visitor is recognised.
   3. Once per visit: browser version and device model (the server adds the address and provider).
   4. Clicks on links that leave the site and on files; form sends (the form's name only, never what was typed).
   5. Starts recorder.js for replays and heatmaps, if they are switched on.
   No cookies; nothing goes anywhere but the server this file comes from. */
(function (w, d) {
	if (w.cbvT) return;
	w.cbvT = 1;
	try { if (w.localStorage.getItem('cbs_off')) return; } catch (e) {} // "do not record this browser" switch
	if (navigator.webdriver === true) return;
	var tag = d.currentScript && d.currentScript.getAttribute('data-cbs') ? d.currentScript : d.querySelector('script[data-cbs]');
	if (!tag) return;
	if (tag.getAttribute('data-gpc') !== '0' && navigator.globalPrivacyControl === true) return;
	var ID = tag.getAttribute('data-cbs'), API = tag.getAttribute('data-api'), DIR = tag.src.replace(/[^\/]*$/, '');
	var host = location.hostname.replace(/^www\./, '');
	if (!ID || !API || host !== tag.getAttribute('data-host')) return; // a copy of the page somewhere else, or a test address
	var add = function (u, q) { return u + (u.indexOf('?') < 0 ? '?' : '&') + q; };
	/* two doors to the collector: the light one, and the same through WordPress for hosts that block the first (remembered for this tab) */
	var DOORS = [DIR + 'c.php', API + 'c'], door = 0;
	try { door = w.sessionStorage.getItem('cbs_door') === '1' ? 1 : 0; } catch (e) {}
	function ep(a) { return add(DOORS[door], 'a=' + a); }
	function toDoor(body, keep) {
		return fetch(ep('send'), { method: 'POST', mode: 'cors', credentials: 'omit', keepalive: keep, headers: { 'Content-Type': 'text/plain' }, body: body })
			.then(function (r) { return r.json(); }).then(function (j) { if (!j || typeof j.ok === 'undefined' || (!j.ok && !door)) throw 0; return j; });
	}
	function toServer(body, keep) {
		return toDoor(body, keep).catch(function (e) {
			if (door) throw e;
			door = 1;
			return toDoor(body, keep).then(function (j) { if (j.ok) try { w.sessionStorage.setItem('cbs_door', '1'); } catch (x) {} else door = 0; return j; }, function (x) { door = 0; throw x; });
		});
	}
	var ls = null, ss = null;
	try { ls = w.localStorage; } catch (e) {}
	try { ss = w.sessionStorage; } catch (e) {}
	function bytes(n) { var a = new Uint8Array(n); (w.crypto || w.msCrypto).getRandomValues(a); return a; }
	function hex(a) { var s = ''; for (var i = 0; i < a.length; i++) s += ('0' + a[i].toString(16)).slice(-2); return s; }
	function uuid() { var a = bytes(16); a[6] = a[6] & 15 | 64; a[8] = a[8] & 63 | 128; var h = hex(a); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20); }
	var vid = '';
	try {
		vid = ls.getItem('cbv_id') || '';
		if (!/^[A-Za-z0-9_-]{12,40}$/.test(vid)) { vid = hex(bytes(12)); ls.setItem('cbv_id', vid); }
	} catch (e) { vid = ''; }
	var memVisit = null;
	function visitId() { // a visit ends after 30 minutes without activity
		var n = Date.now(), o = null;
		try { o = JSON.parse(ls.getItem('cbs_v') || 'null'); } catch (e) { o = memVisit; }
		if (!o || !o.id || n - o.t > 18e5) o = { id: uuid() };
		o.t = n; memVisit = o;
		try { ls.setItem('cbs_v', JSON.stringify(o)); } catch (e) {}
		return o.id;
	}

	/* ---- page views + events ---- */
	var cur = null, token = '', whoDone = false, lastUrl = '', ref = d.referrer;
	function send(name, data) {
		var body = { type: 'event', payload: { website: ID, vid: vid, visit: visitId(), url: location.pathname + location.search, title: d.title, referrer: ref,
			screen: screen.width + 'x' + screen.height, language: navigator.language, name: name || undefined, data: name && data && typeof data === 'object' ? data : undefined } };
		try {
			return toServer(JSON.stringify(body), true).then(function (j) {
					if (j && j.key) { token = j.key; cur = { s: j.sessionId, v: j.visitId }; if (!whoDone) { whoDone = true; who(cur); } if (j.rec) record(j.rec); }
					return j;
				}).catch(function () {});
		} catch (e) { return Promise.resolve(); }
	}
	var recOn = false;
	function record(set) {
		if (recOn || (!set.replay && !set.heat)) return;
		recOn = true;
		w.cbsConfig = { site: ID, set: set, ep: ep, key: function () { return token; } };
		var s = d.createElement('script'); s.src = DIR + 'recorder.js' + (tag.src.match(/\?.*$/) || [''])[0]; s.async = true;
		s.setAttribute('data-cfasync', 'false'); (d.head || d.documentElement).appendChild(s);
	}
	function view() { var u = location.pathname + location.search; if (u === lastUrl) return; if (lastUrl) ref = location.origin + lastUrl; lastUrl = u; send(); }
	var ours = { track: function (a, b) { if (typeof a === 'string') return send(a.slice(0, 60), b); if (a && typeof a === 'object' && a.name) return send(String(a.name).slice(0, 60), a.data); return view(); },
		identify: function () {}, cbs: 1 };
	w.cbStats = ours;
	w.cbsLive = 1;
	// pages that change their address without loading again
	['pushState', 'replaceState'].forEach(function (k) { var o = history[k]; if (!o) return; history[k] = function () { var r = o.apply(this, arguments); setTimeout(view, 300); return r; }; });
	w.addEventListener('popstate', function () { setTimeout(view, 300); });
	view();

	/* ---- once per visit: IP / ISP / browser version / device model ---- */
	function post(path, o) {
		try { return fetch(API + path, { method: 'POST', mode: 'cors', credentials: 'omit', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(o) }); } catch (e) { return Promise.reject(e); }
	}
	function beacon(path, o) {
		var body = JSON.stringify(o);
		try { if (navigator.sendBeacon && navigator.sendBeacon(API + path, new Blob([body], { type: 'text/plain' }))) return; } catch (e) {}
		post(path, o).catch(function () {});
	}
	function hints() {
		var u = navigator.userAgentData;
		if (!u || !u.getHighEntropyValues) return Promise.resolve({});
		return Promise.race([
			u.getHighEntropyValues(['platformVersion', 'model', 'fullVersionList']).then(function (h) { return { fv: h.fullVersionList || [], pf: h.platform || '', pv: h.platformVersion || '', md: h.model || '', mb: !!h.mobile }; }).catch(function () { return {}; }),
			new Promise(function (r) { setTimeout(function () { r({}); }, 1500); })
		]);
	}
	function who(s) {
		var sent = null;
		try { sent = JSON.parse(ss.getItem('cbv_sent') || 'null'); } catch (e) {}
		if (sent && sent.v === s.v) return; // already told for this visit
		hints().then(function (ch) { return post('who', { s: s.s, v: s.v, vid: vid, ch: ch, p: location.pathname, r: d.referrer.slice(0, 300) }); })
			.then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) try { ss.setItem('cbv_sent', JSON.stringify({ v: s.v })); } catch (e) {} }).catch(function () {});
	}

	/* ---- clicks ---- */
	var FILE = /\.(pdf|docx?|xlsx?|pptx?|zip|rar|7z|csv|rtf|odt|ods|epub|mp3|m4a|wav|mp4|mov|ics|heic|jpe?g|png|gif|webp)$/i;
	function onClick(e) {
		var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
		if (!a) return;
		var href = a.getAttribute('href') || '';
		if (!href || href.charAt(0) === '#' || /^javascript:/i.test(href)) return;
		var u;
		try { u = new URL(a.href, location.href); } catch (x) { return; }
		var type = '';
		if (/^https?:$/.test(u.protocol) && FILE.test(u.pathname)) type = 'download';
		else if (/^(mailto|tel|sms):$/.test(u.protocol)) type = 'outbound';
		else if (/^https?:$/.test(u.protocol) && u.hostname.replace(/^www\./, '') !== host) type = 'outbound';
		if (!type) return;
		var url = u.href.slice(0, 700);
		send(type, type === 'download' ? { file: url } : { url: url });
		var s = cur || {};
		beacon('click', { s: s.s || '', v: s.v || '', vid: vid, ty: type, u: url, pg: location.pathname + location.search });
	}
	d.addEventListener('click', onClick, true);
	d.addEventListener('auxclick', function (e) { if (e.button === 1) onClick(e); }, true);

	/* ---- forms (conversions): only the form's name, never what was typed ---- */
	function formName(f) {
		var nm = f.getAttribute('data-form') || f.getAttribute('name') || f.id || f.getAttribute('aria-label') || '';
		if (!nm) { try { nm = new URL(f.action || location.href).pathname; } catch (x) { nm = 'form'; } }
		return String(nm).slice(0, 80);
	}
	var gfSeen = {};
	function gf(id) { if (gfSeen[id]) return; gfSeen[id] = 1; send('form', { form: 'gf-' + id, page: location.pathname }); }
	function late() {
		if (w.jQuery) { try { w.jQuery(d).on('gform_confirmation_loaded', function (ev, id) { gf(id); }); } catch (x) {} }
		var conf = d.querySelector('[id^="gform_confirmation_message_"]'); // Gravity Forms without AJAX: the confirmation shows on the next page load
		if (conf) gf(conf.id.replace('gform_confirmation_message_', ''));
	}
	if (d.readyState === 'complete') late(); else w.addEventListener('load', late);
	d.addEventListener('submit', function (e) {
		var f = e.target;
		if (!f || f.tagName !== 'FORM') return;
		if (/^gform_\d+$/.test(f.id)) return; // Gravity Forms counted when the confirmation shows
		if (f.getAttribute('role') === 'search' || /search/i.test(f.className + ' ' + f.id + ' ' + (f.getAttribute('action') || ''))) return;
		send('form', { form: formName(f), page: location.pathname });
	}, true);
})(window, document);
