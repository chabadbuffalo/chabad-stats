
window.CBV_SETTINGS = function (s, H) {
	var esc = H.esc;
	var goals = (s.goals || []).slice(), isps = (s.isp_alerts || []).slice();
	function goalRows() {
		return goals.map(function (g, i) {
			return '<tr><td><input class="cbv-in" data-g="n" data-i="' + i + '" value="' + esc(g.n) + '" style="width:100%"></td>' +
				'<td><select class="cbv-sel" data-g="t" data-i="' + i + '"><option value="event"' + (g.t === 'event' ? ' selected' : '') + '>Event name is</option><option value="url"' + (g.t === 'url' ? ' selected' : '') + '>Page address contains</option></select></td>' +
				'<td><input class="cbv-in" data-g="m" data-i="' + i + '" value="' + esc(g.m) + '" style="width:100%" autocapitalize="none"></td><td><button class="cbv-btn" data-gdel="' + i + '">Remove</button></td></tr>';
		}).join('');
	}
	function ispRows() { return isps.map(function (x, i) { return '<div style="margin:4px 0">' + esc(x.name || ('AS' + x.asn)) + (x.asn ? ' <span class="mut">AS' + x.asn + '</span>' : '') + ' <button class="cbv-btn" data-idel="' + i + '">Remove</button></div>'; }).join('') || '<div class="mut">None.</div>'; }
	var sites = Object.keys(s.sites || {});
	H.after(function (m) {
		/* Notifications on this device (our own, like Chabad Mail's; plugin push.php). The device's id is kept in localStorage, its secret in the
		   service worker's cache, so the worker can ask the server what to show. */
		(function () {
			var box = m.querySelector('#st-push'), KEY = 'cbv_push_id';
			var id = ''; try { id = localStorage.getItem(KEY) || ''; } catch (e) {}
			var can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !H.C.inAdmin;
			function b64(k) { var p = (k + '===='.slice((k.length + 3) % 4 + 1)).replace(/-/g, '+').replace(/_/g, '/'), r = atob(p), a = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return a; }
			function prefs() { var f = (box.querySelector('#pn-f') || {}).value || 'now'; return { visits: f !== 'off', freq: f === 'off' ? 'now' : f, alerts: !!(box.querySelector('#pn-a') || {}).checked }; }
			function draw(info) {
				if (!info.ready) { box.innerHTML = '<span class="mut">Notifications are not available on this server.</span>'; return; }
				var p = info.prefs || {};
				box.innerHTML = '<p style="margin-top:0">' + (info.on ? '<b style="color:var(--green)">On</b> for this device.' : 'Off for this device.') + ' <span class="mut">' + (info.devices ? info.devices + ' device' + (info.devices === 1 ? '' : 's') + ' in all.' : '') + '</span></p>' +

					'<label style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:4px 0">New visits: <select class="cbv-sel" id="pn-f">' + [['off', 'Off'], ['now', 'Every visit, right away'], ['15m', 'One summary every 15 minutes'], ['1h', 'One summary every hour'], ['3h', 'One summary every 3 hours'], ['1d', 'One summary a day (8 PM)']].map(function (o) { var cur = p.visits ? (p.freq || 'now') : 'off'; return '<option value="' + o[0] + '"' + (cur === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
					'<label class="chk" style="display:flex;gap:8px;align-items:center;margin:4px 0"><input type="checkbox" id="pn-a"' + (p.alerts ? ' checked' : '') + '> Labelled visitors with “Email me when this visitor comes back” switched on <span class="mut">(always right away)</span></label>' +
					'<p style="margin:10px 0 0">' + (info.on ? '<button class="cbv-btn" id="pn-test">Send a test</button> <button class="cbv-btn" id="pn-off">Turn off</button>' : '<button class="cbv-btn pri" id="pn-on">Turn on notifications</button>') + '</p>' +
					'<p class="mut" style="margin-bottom:0">Visitors you have hidden, and places you left out in Setup, do not notify. Nothing is sent on Shabbat; what waited arrives with the next one. Each phone or computer is switched on separately.</p>';
			}
			function load() { return H.api('push?id=' + encodeURIComponent(id)).then(draw); }
			if (!can) { box.innerHTML = '<span class="mut">' + (H.C.inAdmin ? 'Open ' + esc(H.C.host || 'the app') + ' (or the installed app) on the phone or computer where you want notifications, and switch them on there.' : 'This browser cannot show notifications. On an iPhone or iPad, first add Chabad Stats to the Home Screen (Share → Add to Home Screen) and open it from there.') + '</span>'; return; }
			load().catch(function () { box.innerHTML = '<span class="mut">Could not check notifications.</span>'; });
			box.addEventListener('change', function (e) { if ((e.target.id === 'pn-f' || e.target.id === 'pn-a') && id) H.api('push/prefs', { method: 'POST', body: { id: id, prefs: prefs() } }).then(function () { H.toast('Saved'); }).catch(function () {}); });
			box.addEventListener('click', function (e) {
				var b = e.target.closest('button'); if (!b) return;
				if (b.id === 'pn-on') {
					b.disabled = true;
					var pr = prefs(); if (!pr.visits && !pr.alerts) pr = { visits: true, freq: 'now', alerts: true };
					Notification.requestPermission().then(function (perm) {
						if (perm !== 'granted') throw new Error('Notifications are blocked for this site in the browser’s settings.');
						return Promise.all([navigator.serviceWorker.ready, H.api('push?id=')]);
					}).then(function (r) { return r[0].pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(r[1].key) }); })
						.then(function (sub) { return H.api('push/subscribe', { method: 'POST', body: { sub: sub.toJSON(), prefs: pr } }); })
						.then(function (j) { id = j.id; try { localStorage.setItem(KEY, id); } catch (x) {} return caches.open('cbv-push').then(function (c) { return c.put('/push-secret', new Response(j.secret)); }); })
						.then(function () { H.toast('Notifications are on for this device'); return load(); })
						.catch(function (x) { H.toast(x.message || 'Could not turn notifications on'); b.disabled = false; });
				}
				if (b.id === 'pn-off') {
					H.api('push/unsubscribe', { method: 'POST', body: { id: id } }).then(function () { return navigator.serviceWorker.ready; }).then(function (reg) { return reg.pushManager.getSubscription(); })
						.then(function (sub) { return sub ? sub.unsubscribe() : null; }).then(function () { id = ''; try { localStorage.removeItem(KEY); } catch (x) {} return load(); }).catch(function () { load(); });
				}
				if (b.id === 'pn-test') H.api('push/test', { method: 'POST', body: { id: id } }).then(function () { H.toast('Sent. It should appear in a few seconds.'); }).catch(function (x) { H.toast(x.message || 'Could not send'); });
			});
		})();
		function save(extra) {
			var body = Object.assign({ op: 'save', alert_to: m.querySelector('#st-alert').value, report_to: m.querySelector('#st-rto').value, report_freq: m.querySelector('#st-freq').value, goals: goals, isp_alerts: isps, report_sites: {} }, extra || {});
			sites.forEach(function (k) { body.report_sites[k] = m.querySelector('#st-rs-' + k).checked ? 1 : 0; });
			return H.api('settings', { method: 'POST', body: body }).then(function () { H.toast('Saved'); });
		}
		m.addEventListener('input', function (e) { var t = e.target; if (t.dataset.g) goals[+t.dataset.i][t.dataset.g] = t.value; });
		m.addEventListener('change', function (e) { var t = e.target; if (t.dataset.g) goals[+t.dataset.i][t.dataset.g] = t.value; });
		m.addEventListener('click', function (e) {
			var b = e.target.closest('button'); if (!b) return;
			if (b.id === 'st-save') save();
			if (b.dataset.gdel != null) { goals.splice(+b.dataset.gdel, 1); m.querySelector('#st-goals').innerHTML = goalRows(); }
			if (b.id === 'st-gadd') { goals.push({ id: '', n: '', t: 'url', m: '' }); m.querySelector('#st-goals').innerHTML = goalRows(); }
			if (b.dataset.idel != null) { isps.splice(+b.dataset.idel, 1); m.querySelector('#st-isps').innerHTML = ispRows(); }
			if (b.id === 'st-iadd') { var v = m.querySelector('#st-inew').value.trim(); if (!v) return; var asn = /^(AS)?\d+$/i.test(v) ? +v.replace(/\D/g, '') : 0; isps.push({ asn: asn, name: asn ? '' : v }); m.querySelector('#st-inew').value = ''; m.querySelector('#st-isps').innerHTML = ispRows(); }
			if (b.id === 'st-test') { b.disabled = true; save().then(function () { return H.api('settings', { method: 'POST', body: { op: 'testreport', site: m.querySelector('#st-tsite').value } }); }).then(function (j) { H.toast(j.ok ? 'Test report sent to ' + j.to : 'Could not send (Shabbat or mail error)'); b.disabled = false; }).catch(function (e) { H.toast(e.message); b.disabled = false; }); }
			if (b.id === 'st-newkey') { var n = prompt('Name for this key (who/what uses it)', 'API key'); if (!n) return; H.api('settings', { method: 'POST', body: { op: 'newkey', name: n } }).then(function (j) { prompt('Copy your API key now — it is shown only once:', j.key); H.render(); }); }
			if (b.dataset.hdel) { H.api('settings', { method: 'POST', body: { op: 'unhide_ip', ip: b.dataset.hdel } }).then(function (j) { H.setHide(j.hide_ips); H.toast(b.dataset.hdel + ' is shown again'); H.render(); }); }
			if (b.id === 'st-hadd') { var ip = m.querySelector('#st-hnew').value.trim(); if (!ip) return; H.api('settings', { method: 'POST', body: { op: 'hide_ip', ip: ip } }).then(function (j) { H.setHide(j.hide_ips); H.toast(ip + ' is now hidden'); H.render(); }).catch(function (e) { H.toast(e.message || 'That is not an IP address'); }); }
			if (b.dataset.kdel) { if (!confirm('Delete this API key? Anything using it stops working.')) return; H.api('settings', { method: 'POST', body: { op: 'delkey', id: b.dataset.kdel } }).then(function () { H.render(); }); }
		});
	});
	var base = s.api_base;
	return H.head('Alerts, Reports & API', 'Settings for everyone who uses Chabad Stats') + '<div class="cbv-body-in">' +
		'<section class="cbv-card"><header><h3>Visitor alerts</h3></header><div class="inner">' +
		'<p class="mut" style="margin-top:0">Turn on “Email me when this visitor comes back” in a visitor’s label (tag icon), or alert on everyone from an ISP below. At most one email per visit; nothing is sent from Friday 3 PM until midnight on Saturday night — alerts wait and go out together after Shabbat.' + (s.queued ? ' <b>' + s.queued + ' alert(s) waiting.</b>' : '') + '</p>' +
		'<label class="mut" style="font-size:13px">Send alerts to</label><br><input class="cbv-in" id="st-alert" value="' + esc(s.alert_to) + '" style="width:100%;max-width:420px">' +
		'<p style="margin:14px 0 4px;font-weight:600">Alert me about visitors from these ISPs</p><div id="st-isps">' + ispRows() + '</div>' +
		'<div class="cbv-tools"><input class="cbv-in" id="st-inew" placeholder="ISP name (e.g. State University) or AS number"><button class="cbv-btn" id="st-iadd">Add ISP</button></div></div></section>' +

		'<section class="cbv-card" style="margin-top:16px"><header><h3>Notifications on this device</h3></header><div class="inner" id="st-push"><span class="mut">Checking…</span></div></section>' +

		'<section class="cbv-card" style="margin-top:16px"><header><h3>Email reports</h3></header><div class="inner">' +
		'<p class="mut" style="margin-top:0">One email per site. Weekly reports go out Monday ~8 AM (Monday to Sunday); daily ones skip Shabbat (Sunday’s covers Friday + Saturday).' + (s.last_report ? ' Last sent ' + esc(H.fdm(s.last_report * 1000)) + '.' : '') + '</p>' +
		'<div class="cbv-tools"><label>How often <select class="cbv-sel" id="st-freq">' + ['weekly', 'daily', 'monthly', 'off'].map(function (f) { return '<option value="' + f + '"' + (s.report_freq === f ? ' selected' : '') + '>' + f.charAt(0).toUpperCase() + f.slice(1) + '</option>'; }).join('') + '</select></label></div>' +
		'<p style="margin:12px 0 4px"><label class="mut" style="font-size:13px">Send to (commas between addresses)</label><br><input class="cbv-in" id="st-rto" value="' + esc(s.report_to) + '" style="width:100%;max-width:420px"></p>' +
		'<p style="margin:12px 0 4px;font-weight:600">Sites</p>' + sites.map(function (k) { return '<label style="display:inline-flex;gap:6px;align-items:center;margin:2px 14px 2px 0"><input type="checkbox" id="st-rs-' + k + '"' + (s.report_sites[k] ? ' checked' : '') + '>' + esc(s.sites[k]) + '</label>'; }).join('') +
		'<div class="cbv-tools" style="margin-top:12px"><select class="cbv-sel" id="st-tsite">' + sites.map(function (k) { return '<option value="' + k + '">' + esc(s.sites[k]) + '</option>'; }).join('') + '</select><button class="cbv-btn" id="st-test">Send me a test report now</button></div></div></section>' +

		'<section class="cbv-card" style="margin-top:16px"><header><h3>Goals (conversions)</h3><button class="cbv-btn" id="st-gadd">Add goal</button></header><div class="inner">' +
		'<p class="mut" style="margin-top:0">Events recorded automatically: <b>donation</b> (GiveWP gift completed, sent by our server), <b>form</b> (Gravity Forms confirmation / static-site form send), <b>download</b>, <b>outbound</b>. Or use “Page address contains”, e.g. <code>/thank-you</code>.</p>' +
		'<div class="cbv-scroll"><table class="cbv-tbl"><thead><tr><th>Name</th><th>Type</th><th>Match</th><th></th></tr></thead><tbody id="st-goals">' + goalRows() + '</tbody></table></div></div></section>' +

		'<p style="margin:16px 0"><button class="cbv-btn pri" id="st-save">Save settings</button></p>' +

		'<section class="cbv-card" style="margin-top:16px"><header><h3>API access</h3><button class="cbv-btn" id="st-newkey">New API key</button></header><div class="inner">' +
		'<p class="mut" style="margin-top:0">Read-only JSON for other tools. Send the key in an <code>X-CBV-Key</code> header (or <code>?key=</code>). Keys are stored only as a hash.</p>' +
		((s.api || []).length ? '<table class="cbv-tbl"><thead><tr><th>Name</th><th>Key</th><th>Created</th><th>Last used</th><th></th></tr></thead><tbody>' + s.api.map(function (k) { return '<tr><td>' + esc(k.name) + '</td><td><code>' + esc(k.hint) + '</code></td><td>' + esc(H.fdm(k.at * 1000)) + '</td><td>' + (k.used ? esc(H.fdm(k.used * 1000)) : '–') + '</td><td><button class="cbv-btn" data-kdel="' + esc(k.id) + '">Delete</button></td></tr>'; }).join('') + '</tbody></table>' : '<p class="mut">No keys yet.</p>') +
		'<table class="cbv-tbl" style="margin-top:10px"><thead><tr><th>Endpoint (GET)</th><th>What</th></tr></thead><tbody>' +
		'<tr><td><code>' + esc(base) + 'projects</code></td><td>Page views per site: today, yesterday, this month, total</td></tr>' +
		'<tr><td><code>' + esc(base) + 'report?site=' + esc(sites[0] || '') + '&amp;from=…&amp;to=…</code></td><td>Report numbers (daily traffic, pages, sources, conversions, devices…)</td></tr>' +
		'<tr><td><code>' + esc(base) + 'visits?site=all&amp;from=…&amp;to=…</code> or <code>&amp;last24=1</code></td><td>Every session with pages, referrer, location, device, IP/ISP, label</td></tr>' +
		'<tr><td><code>' + esc(base) + 'bots?site=all&amp;from=…&amp;to=…</code></td><td>Bot hits on this website</td></tr></tbody></table>' +
		'<p class="mut" style="font-size:12.5px">Sites: ' + sites.map(function (k) { return '<code>' + k + '</code> = ' + esc(s.sites[k]); }).join(', ') + ', <code>all</code>.</p></div></section>' +
		'</div>';
};
