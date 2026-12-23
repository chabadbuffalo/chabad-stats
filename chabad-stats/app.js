
(function () {
	'use strict';
	var C = window.CBV || {};
	var APP = document.getElementById('cbv-app');
	if (!APP) return;
	var SITES = {};
	C.sites.forEach(function (s) { SITES[s.k] = s; });
	var TZ = C.tz || 'America/New_York';

	/* ================= helpers ================= */
	function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
	function nf(n) { return (n || 0).toLocaleString('en-US'); }
	function pct(a, b) { return b ? (Math.round(a / b * 1000) / 10) + '%' : '0%'; }
	function $(s, r) { return (r || document).querySelector(s); }
	function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
	var PARTS = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', weekday: 'short' });
	function parts(ms) { var p = {}; PARTS.formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; }); return p; }
	function fdt(ms) { var p = parts(ms); return p.day + ' ' + p.month + ' ' + p.year + ' ' + p.hour + ':' + p.minute + ':' + p.second; }
	function fds(ms) { var p = parts(ms); return p.day + ' ' + p.month + ' ' + p.hour + ':' + p.minute + ':' + p.second; }
	function ftm(ms) { var p = parts(ms); return p.hour + ':' + p.minute + ':' + p.second; }
	function fdm(ms) { var p = parts(ms); return p.day + ' ' + p.month + ' ' + p.hour + ':' + p.minute; }
	var YMD = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
	function ymd(ms) { return YMD.format(new Date(ms)); }
	function hourOf(ms) { return +parts(ms).hour; }
	function ymdAdd(d, n) { var t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
	function dayLabel(d) { var t = new Date(d + 'T12:00:00Z'); return t.getUTCDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][t.getUTCMonth()]; }
	function wdLabel(d) { return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(d + 'T12:00:00Z').getUTCDay()] + ' ' + dayLabel(d); }
	function today() { return ymd(Date.now()); }
	function dur(ms) {
		var s = Math.round(ms / 1000);
		if (s < 60) return s + (s === 1 ? ' second' : ' seconds');
		var m = Math.floor(s / 60), r = s % 60;
		if (m < 60) return m + (m === 1 ? ' min ' : ' mins ') + r + (r === 1 ? ' sec' : ' secs');
		var h = Math.floor(m / 60);
		return h + (h === 1 ? ' hour ' : ' hours ') + (m % 60) + ' mins';
	}
	function sdur(ms) { var s = Math.round(ms / 1000); if (s < 60) return s + 's'; var m = Math.floor(s / 60); if (m < 60) return m + 'm ' + ('0' + s % 60).slice(-2) + 's'; return Math.floor(m / 60) + 'h ' + ('0' + m % 60).slice(-2) + 'm'; }
	var DN = null;
	try { DN = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) {}
	function cname(cc) { if (!cc) return ''; try { return DN ? DN.of(cc) : cc; } catch (e) { return cc; } }
	function flag(cc) { if (!cc || cc.length !== 2) return ''; return String.fromCodePoint(0x1F1E6 + cc.charCodeAt(0) - 65, 0x1F1E6 + cc.charCodeAt(1) - 65); }
	var REG = { 'US-AL': 'Alabama', 'US-AK': 'Alaska', 'US-AZ': 'Arizona', 'US-AR': 'Arkansas', 'US-CA': 'California', 'US-CO': 'Colorado', 'US-CT': 'Connecticut', 'US-DE': 'Delaware', 'US-DC': 'District of Columbia', 'US-FL': 'Florida', 'US-GA': 'Georgia', 'US-HI': 'Hawaii', 'US-ID': 'Idaho', 'US-IL': 'Illinois', 'US-IN': 'Indiana', 'US-IA': 'Iowa', 'US-KS': 'Kansas', 'US-KY': 'Kentucky', 'US-LA': 'Louisiana', 'US-ME': 'Maine', 'US-MD': 'Maryland', 'US-MA': 'Massachusetts', 'US-MI': 'Michigan', 'US-MN': 'Minnesota', 'US-MS': 'Mississippi', 'US-MO': 'Missouri', 'US-MT': 'Montana', 'US-NE': 'Nebraska', 'US-NV': 'Nevada', 'US-NH': 'New Hampshire', 'US-NJ': 'New Jersey', 'US-NM': 'New Mexico', 'US-NY': 'New York', 'US-NC': 'North Carolina', 'US-ND': 'North Dakota', 'US-OH': 'Ohio', 'US-OK': 'Oklahoma', 'US-OR': 'Oregon', 'US-PA': 'Pennsylvania', 'US-RI': 'Rhode Island', 'US-SC': 'South Carolina', 'US-SD': 'South Dakota', 'US-TN': 'Tennessee', 'US-TX': 'Texas', 'US-UT': 'Utah', 'US-VT': 'Vermont', 'US-VA': 'Virginia', 'US-WA': 'Washington', 'US-WV': 'West Virginia', 'US-WI': 'Wisconsin', 'US-WY': 'Wyoming', 'US-PR': 'Puerto Rico',
		'CA-AB': 'Alberta', 'CA-BC': 'British Columbia', 'CA-MB': 'Manitoba', 'CA-NB': 'New Brunswick', 'CA-NL': 'Newfoundland and Labrador', 'CA-NS': 'Nova Scotia', 'CA-ON': 'Ontario', 'CA-PE': 'Prince Edward Island', 'CA-QC': 'Quebec', 'CA-SK': 'Saskatchewan', 'CA-NT': 'Northwest Territories', 'CA-NU': 'Nunavut', 'CA-YT': 'Yukon',
		'IL-JM': 'Jerusalem', 'IL-TA': 'Tel Aviv', 'IL-HA': 'Haifa', 'IL-M': 'Central District', 'IL-D': 'Southern District', 'IL-Z': 'Northern District', 'GB-ENG': 'England', 'GB-SCT': 'Scotland', 'GB-WLS': 'Wales', 'GB-NIR': 'Northern Ireland' };
	function rname(rg) { return rg ? (REG[rg] || rg.replace(/^[A-Z]{2}-/, '')) : ''; }
	function place(v) { return [v.ct, rname(v.rg), cname(v.cc)].filter(Boolean).join(', '); }
	var BR = { chrome: 'Chrome', crios: 'Chrome for iOS', ios: 'Safari (iOS)', safari: 'Safari', firefox: 'Firefox', fxios: 'Firefox for iOS', 'edge-chromium': 'Edge', 'edge-ios': 'Edge for iOS', edge: 'Edge', samsung: 'Samsung Internet', facebook: 'Facebook app', instagram: 'Instagram app', opera: 'Opera', 'opera-mini': 'Opera Mini', 'chromium-webview': 'Android WebView', 'ios-webview': 'iOS WebView', android: 'Android browser', yandexbrowser: 'Yandex', silk: 'Silk', miui: 'MIUI browser', duckduckgo: 'DuckDuckGo', brave: 'Brave' };
	function bname(b) { return BR[b] || (b ? b.charAt(0).toUpperCase() + b.slice(1) : 'Unknown'); }
	function devName(d) { return { mobile: 'Mobile', desktop: 'Desktop', laptop: 'Laptop', tablet: 'Tablet' }[d] || (d || 'Unknown'); }
	function platform(d) { return d === 'mobile' ? 'Mobile' : d === 'tablet' ? 'Tablet' : d ? 'Desktop' : 'Unknown'; }
	function sys1(v) { return v.x && v.x.br ? v.x.br + (v.x.osv ? ' / ' + v.x.osv : '') : bname(v.b) + (v.os ? ' / ' + v.os : ''); }
	function sys2(v) {
		if (v.x && v.x.md) return v.x.md;
		if (v.os === 'iOS') return v.dv === 'tablet' ? 'Apple iPad' : 'Apple iPhone';
		if (v.os === 'Mac OS') return 'Apple Mac';
		return devName(v.dv);
	}
	/* small device / system / browser pictures for the System line (our own simple drawings) */
	var DEV = { mobile: 'M7 1h10a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2zm0 3v14h10V4H7z', tablet: 'M5 1h14a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2zm0 3v15h14V4H5z',
		laptop: 'M4 5h16a1 1 0 0 1 1 1v10H3V6a1 1 0 0 1 1-1zm1 2v7h14V7H5zM1 17h22v1a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1v-1z', desktop: 'M3 3h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-7v2h3v2H7v-2h3v-2H3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm1 2v10h16V5H4z' };
	function disc(c, l, fs) { return '<circle cx="12" cy="12" r="11" fill="' + c + '"/>' + (l ? '<text x="12" y="' + (fs ? 15.5 : 16.6) + '" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="' + (fs || 14) + '" font-weight="700" fill="#fff">' + l + '</text>' : ''); }
	var BRI = {
		chrome: '<circle cx="12" cy="12" r="11" fill="#db4437"/><path fill="#ffcd40" d="M12 12L21.53 6.5A11 11 0 0 1 12 23z"/><path fill="#0f9d58" d="M12 12v11A11 11 0 0 1 2.47 6.5z"/><circle cx="12" cy="12" r="5.2" fill="#fff"/><circle cx="12" cy="12" r="4" fill="#4285f4"/>',
		safari: '<circle cx="12" cy="12" r="11" fill="#1e9bf0"/><circle cx="12" cy="12" r="9" fill="none" stroke="#fff" stroke-width="1"/><path fill="#ff3b30" d="M17 7l-3.6 6.4-2.8-2.8z"/><path fill="#fff" d="M7 17l3.6-6.4 2.8 2.8z"/>',
		firefox: '<circle cx="12" cy="12" r="11" fill="#ff7139"/><circle cx="13" cy="11" r="6" fill="#7542e5"/><path fill="#ffbd4f" d="M3 9c2 0 3 1 4 3s3 4 6 4 5-2 6-4c0 6-3 10-8 10S2 17 3 9z"/>',
		edge: disc('#0f78d4', 'e', 16), samsung: disc('#6a4fd8', 'S'), opera: '<circle cx="12" cy="12" r="11" fill="#ff1b2d"/><ellipse cx="12" cy="12" rx="4" ry="6.6" fill="#fff"/>',
		facebook: disc('#1877f2', 'f', 16), instagram: disc('#d6249f', 'ig', 11), duckduckgo: disc('#de5833', 'D'), brave: disc('#fb542b', 'B'), yandexbrowser: disc('#fc3f1d', 'Y'),
		other: '<circle cx="12" cy="12" r="11" fill="#8a96a6"/><path fill="none" stroke="#fff" stroke-width="1.4" d="M3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18"/>'
	};
	var BRK = { crios: 'chrome', 'chromium-webview': 'chrome', android: 'chrome', ios: 'safari', 'ios-webview': 'safari', fxios: 'firefox', 'edge-chromium': 'edge', 'edge-ios': 'edge', 'opera-mini': 'opera' };
	function sysIcons(v) {
		var dv = DEV[v.dv] ? v.dv : 'desktop', os = String(v.os || ''), osm = '', b = BRK[v.b] || v.b;
		if (/windows/i.test(os)) osm = '<svg viewBox="0 0 24 24" class="os"><path fill="#0a78d4" d="M3 4h8v8H3zM13 4h8v8h-8zM3 14h8v7H3zM13 14h8v7h-8z"/></svg>';
		else if (/android/i.test(os)) osm = '<svg viewBox="0 0 24 24" class="os"><path fill="#3ba55d" d="M6 18a1 1 0 0 0 1 1h1v3a1.5 1.5 0 0 0 3 0v-3h2v3a1.5 1.5 0 0 0 3 0v-3h1a1 1 0 0 0 1-1V8H6v10zM3.5 8A1.5 1.5 0 0 0 2 9.5v7a1.5 1.5 0 0 0 3 0v-7A1.5 1.5 0 0 0 3.5 8zm17 0A1.5 1.5 0 0 0 19 9.5v7a1.5 1.5 0 0 0 3 0v-7A1.5 1.5 0 0 0 20.5 8zM6 7h12a6 6 0 0 0-12 0zm3-2.5h1v1H9zm5 0h1v1h-1z"/></svg>';
		else if (/^ios/i.test(os)) osm = '<small>iOS</small>';
		else if (/mac/i.test(os)) osm = '<small>mac</small>';
		else if (/linux|chrome os/i.test(os)) osm = '<small>' + (/chrome/i.test(os) ? 'cros' : 'lnx') + '</small>';
		return '<span class="cbv-si" title="' + esc(devName(v.dv) + ' · ' + (v.os || 'Unknown system') + ' · ' + bname(v.b)) + '"><svg viewBox="0 0 24 24" class="dv"><path d="' + DEV[dv] + '"/></svg>' + osm + '<svg viewBox="0 0 24 24" class="br">' + (BRI[b] || BRI.other) + '</svg></span>';
	}
	function host(s) { return (SITES[s] || {}).host || ''; }
	function purl(v, p) { return 'https://' + host(p[4] || v.s) + p[1] + (p[2] ? '?' + p[2] : ''); }
	function shortSite(s) { return (SITES[s] || {}).name || s; }
	function qparse(q) { var o = {}; (q || '').split('&').forEach(function (kv) { if (!kv) return; var i = kv.indexOf('='); var k = i < 0 ? kv : kv.slice(0, i); var val = i < 0 ? '' : kv.slice(i + 1); try { k = decodeURIComponent(k.replace(/\+/g, ' ')); val = decodeURIComponent(val.replace(/\+/g, ' ')); } catch (e) {} o[k.toLowerCase()] = val; }); return o; }
	function safeUrl(u) { return /^(https?:|mailto:|tel:|sms:)/i.test(u || '') ? u : ''; }
	function link(u, txt, cls) { var s = safeUrl(u); return s ? '<a href="' + esc(s) + '" target="_blank" rel="noopener noreferrer"' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(txt == null ? u : txt) + '</a>' : esc(txt == null ? u : txt); }
	function toast(msg) { var t = document.createElement('div'); t.className = 'cbv-toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600); }
	function csv(name, rows) {
		var s = rows.map(function (r) { return r.map(function (c) { c = c == null ? '' : String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n');
		var b = new Blob(['﻿' + s], { type: 'text/csv;charset=utf-8' });
		var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name + '.csv'; document.body.appendChild(a); a.click();
		setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
	}
	function loadScript(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
	var leafletP = null, chartP = null;
	function leaflet() {
		if (!leafletP) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = C.leaflet.css; document.head.appendChild(l); leafletP = loadScript(C.leaflet.js); }
		return leafletP;
	}
	function chartjs() { if (!chartP) chartP = loadScript(C.chart); return chartP; }
	var IC = {
		game: 'M21 6H3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-10 7H8v3H6v-3H3v-2h3V8h2v3h3v2zm4.5 2c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm4-3c-.83 0-1.5-.67-1.5-1.5S18.67 9 19.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z',
		home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z', clock: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z', out: 'M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z', sum: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z', page: 'M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z',
		src: 'M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6z', heat: 'M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8C20 8.61 17.41 3.8 13.5.67z',
		act: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
		path: 'M19 15l-6 6-1.42-1.42L15.17 16H4V4h2v10h9.17l-3.59-3.58L13 9l6 6z', pv: 'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z',
		key: 'M12.65 10C11.83 7.67 9.61 6 7 6c-3.31 0-6 2.69-6 6s2.69 6 6 6c2.61 0 4.83-1.67 5.65-4H17v4h4v-4h2v-4H12.65zM7 14c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z', came: 'M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z',
		dl: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z', exit: 'M10.09 15.59L11.5 17l5-5-5-5-1.41 1.41L12.67 11H3v2h9.67l-2.58 2.59zM19 3H5c-1.11 0-2 .9-2 2v4h2V5h14v14H5v-4H3v4c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z',
		map: 'M20.5 3l-.16.03L15 5.1 9 3 3.36 4.9c-.21.07-.36.25-.36.48V20.5c0 .28.22.5.5.5l.16-.03L9 18.9l6 2.1 5.64-1.9c.21-.07.36-.25.36-.48V3.5c0-.28-.22-.5-.5-.5zM15 19l-6-2.11V5l6 2.11V19z', ip: 'M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
		bot: 'M20 9V7c0-1.1-.9-2-2-2h-3c0-1.66-1.34-3-3-3S9 3.34 9 5H6c-1.1 0-2 .9-2 2v2c-1.66 0-3 1.34-3 3s1.34 3 3 3v4c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2v-4c1.66 0 3-1.34 3-3s-1.34-3-3-3zM7.5 11.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5S9.83 13 9 13s-1.5-.67-1.5-1.5zM16 17H8v-2h8v2zm-1-4c-.83 0-1.5-.67-1.5-1.5S14.17 10 15 10s1.5.67 1.5 1.5S15.83 13 15 13z',
		tag: 'M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58.55 0 1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41 0-.55-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z',
		gear: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
		goal: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm0-14c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6zm0 10c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
		x: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z', menu: 'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z', filt: 'M10 18h4v-2h-4v2zM3 6v2h18V6H3zm3 7h12v-2H6v2z', csv: 'M19 12v7H5v-7H3v7c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-7h-2zm-6 .67l2.59-2.58L17 11.5l-5 5-5-5 1.41-1.41L11 12.67V3h2z',
		zoom: 'M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14zm.5-7H9v2H7v1h2v2h1v-2h2V9h-2z',
		play: 'M8 5v14l11-7z', eyeoff: 'M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z', cal: 'M19 4h-1V2h-2v2H8V2H6v2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11zM7 11h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2zm-8 4h2v2H7zm4 0h2v2h-2z', rep: 'M3 5h14v2H3zm0 6h8v2H3zm0 6h6v2H3zm13.5-6a4.5 4.5 0 1 0 2.6 8.2l2.5 2.5 1.4-1.4-2.5-2.5A4.5 4.5 0 0 0 16.5 11zm0 2a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z', help: 'M11 18h2v-2h-2v2zm1-16C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm0-14c-2.21 0-4 1.79-4 4h2c0-1.1.9-2 2-2s2 .9 2 2c0 2-3 1.75-3 5h2c0-2.25 3-2.5 3-5 0-2.21-1.79-4-4-4z'
	};
	IC.live = 'M7 2v11h3v9l7-12h-4l4-8z'; IC.board = 'M4 5h16v4H4zm0 6h7v8H4zm9 0h7v8h-7z'; IC.pixel = 'M3 3h18v18H3V3zm2 2v14h14V5H5zm5 5h4v4h-4z';
	IC.share = 'M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z';
	function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + IC[n] + '"/></svg>'; }

	/* ================= API ================= */
	function api(path, opt) {
		opt = opt || {};
		var h = { Accept: 'application/json' };
		if (C.nonce) h['X-WP-Nonce'] = C.nonce;
		if (C.token) h['X-CBM-Token'] = C.token; if (C.own) h['X-CBV-Token'] = C.own;
		if (opt.body) h['Content-Type'] = 'application/json';
		return fetch(C.root + path, { method: opt.method || 'GET', headers: h, credentials: 'same-origin', cache: 'no-store', body: opt.body ? JSON.stringify(opt.body) : undefined })
			.then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j && j.message || ('Error ' + r.status)); return j; }); });
	}

	/* ================= state + routing ================= */
	var st = {};
	function parseHash() {
		var h = location.hash.replace(/^#\/?/, '');
		var i = h.indexOf('?');
		var view = (i < 0 ? h : h.slice(0, i)) || 'summary';
		var q = {};
		(i < 0 ? '' : h.slice(i + 1)).split('&').forEach(function (kv) { if (!kv) return; var j = kv.indexOf('='); q[decodeURIComponent(kv.slice(0, j < 0 ? kv.length : j))] = j < 0 ? '' : decodeURIComponent(kv.slice(j + 1)); });
		var f = [];
		try { f = q.f ? JSON.parse(q.f) : []; } catch (e) { f = []; }
		var saved = {};
		try { saved = JSON.parse(localStorage.getItem('cbv_prefs') || '{}'); } catch (e) {}
		st = { view: view, q: q, site: q.site || saved.site || 'all', r: q.r || '7d', cr: q.cr || '30d', from: q.from || '', to: q.to || '', day: q.day || 'last24', pp: +(q.pp || saved.pp || 50), pg: +(q.pg || 1), f: Array.isArray(f) ? f : [], tab: q.tab || '' };
		if (!SITES[st.site]) st.site = 'all';
	}
	function href(view, over) {
		var o = { site: st.site, r: st.r, cr: st.cr === '30d' ? '' : st.cr, from: st.from, to: st.to, day: st.day, pp: st.pp, f: st.f.length ? JSON.stringify(st.f) : '' };
		if (view === 'group' && st.q && st.q.gd) { o.gd = st.q.gd; o.gv = st.q.gv; }
		if (view === 'page' && st.q && st.q.pu) o.pu = st.q.pu; // the one-page screen keeps its page through range / filter / paging changes
		for (var k in over) o[k] = over[k];
		if (o.r !== 'custom') { delete o.from; delete o.to; }
		var qs = [];
		for (var k2 in o) if (o[k2] !== '' && o[k2] != null && !(k2 === 'pg' && +o[k2] === 1)) qs.push(encodeURIComponent(k2) + '=' + encodeURIComponent(o[k2]));
		return '#/' + view + (qs.length ? '?' + qs.join('&') : '');
	}
	function go(view, over) { location.hash = href(view, over || {}); }
	function activityHash() { return href('activity', { gd: '', gv: '', pu: '', pg: 1, s: '', sid: '', vid: '', v: '' }); } // Visitor Activity, as the visitor screen's Back button builds it
	function setQ(over) { go(st.view, Object.assign({ tab: st.tab }, over, over.pg ? {} : { pg: 1 })); }

	var NAV = [location.hash], SCR = {}, NAVBACK = false, LASTH = location.hash;
	function onRoute() {
		var h = location.hash;
		if (h === LASTH) return;
		var main = APP && $('.cbv-main', APP);
		if (main && LASTH) SCR[LASTH] = main.scrollTop;
		LASTH = h;
		NAVBACK = NAV.length > 1 && NAV[NAV.length - 2] === h;
		if (NAVBACK) NAV.pop(); else NAV.push(h);
		if (NAV.length > 60) NAV.splice(0, NAV.length - 60);
		render(false);
		syncQuery();
	}
	window.addEventListener('hashchange', onRoute);
	window.addEventListener('popstate', onRoute);

	/* ================= data ================= */
	var cache = {};
	var GOALS = (C.goals && C.goals.length) ? C.goals : [
		{ id: 'donation', n: 'Donation', t: 'event', m: 'donation' }, { id: 'form', n: 'Form sent', t: 'event', m: 'form' },
		{ id: 'download', n: 'Download', t: 'event', m: 'download' }, { id: 'outbound', n: 'Exit link click', t: 'event', m: 'outbound' }
	];
	function rangeDays() {
		var t = today();
		switch (st.r) {
			case 'today': return [t, t];
			case 'yesterday': return [ymdAdd(t, -1), ymdAdd(t, -1)];
			case '30d': return [ymdAdd(t, -29), t];
			case 'month': return [t.slice(0, 8) + '01', t];
			case 'lastmonth': var m = ymdAdd(t.slice(0, 8) + '01', -1); return [m.slice(0, 8) + '01', m];
			case 'custom': return [st.from || ymdAdd(t, -6), st.to || t];
			default: return [ymdAdd(t, -6), t];
		}
	}
	function rangeLabel() { var d = rangeDays(); return d[0] === d[1] ? wdLabel(d[0]) : dayLabel(d[0]) + ' – ' + dayLabel(d[1]) + ' ' + d[1].slice(0, 4); }

	var SD = null, sdP = null, bgN = 0, bgNew = false, bgT = null;
	function sdb() {
		if (!sdP) sdP = new Promise(function (ok) {
			try { var r = indexedDB.open('cbv3', 1); r.onupgradeneeded = function () { r.result.createObjectStore('a'); }; r.onsuccess = function () { SD = r.result; ok(SD); }; r.onerror = r.onblocked = function () { ok(null); }; } catch (e) { ok(null); }
		});
		return sdP;
	}
	function sget(k) { return sdb().then(function (d) { return d ? new Promise(function (ok) { try { var q = d.transaction('a').objectStore('a').get(k); q.onsuccess = function () { var r = q.result, j = null; try { j = r && r.s ? JSON.parse(r.s) : null; } catch (e) {} ok(j ? { at: r.at, j: j } : null); }; q.onerror = function () { ok(null); }; } catch (e) { ok(null); } }) : null; }); }
	function sput(k, j) { if (SD) try { SD.transaction('a', 'readwrite').objectStore('a').put({ at: Date.now(), s: JSON.stringify(j) }, k); } catch (e) {} } // kept as text (quick to read back), written out right now, before the app adds its own fields to j
	function dropSaved() { cache = {}; gmem = {}; sdb().then(function (d) { if (d) try { d.transaction('a', 'readwrite').objectStore('a').clear(); } catch (e) {} }); }
	setTimeout(function () { sdb().then(function (d) { // forget answers older than two weeks
		if (d) try { var cut = Date.now() - 14 * 86400000, q = d.transaction('a', 'readwrite').objectStore('a').openCursor(); q.onsuccess = function () { var c = q.result; if (!c) return; if (!c.value || c.value.at < cut) c.delete(); c.continue(); }; } catch (e) {}
	}); }, 8000);
	if (C.signout) document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a'); if (a && a.getAttribute('href') === C.signout) try { if (SD) SD.close(); SD = null; sdP = Promise.resolve(null); indexedDB.deleteDatabase('cbv2'); indexedDB.deleteDatabase('cbv'); } catch (x) {} }, true);
	function bgDone(isNew) {
		if (isNew) bgNew = true;
		if (--bgN > 0 || !bgNew) return;
		bgNew = false;
		clearTimeout(bgT);
		bgT = setTimeout(function () { if (!bgN && !popEl && !$('.cbv-dlg-bg')) render(true); }, 30); // an open pop-up or dialog is left alone; the new numbers show on the next screen
	}
	/* key: name of the question. get(): asks the server. same(a, b): is the server's answer what we had. maxAge: a saved answer older than this (ms) is not shown. use(j): takes an answer. */
	function saved(key, get, same, maxAge, use) {
		var net = get(); // the server is asked right away, while we look at what was kept
		if (PULLING) return net.then(function (j) { sput(key, j); return use(j); }); // pull to refresh: wait for the server
		return sget(key).then(function (old) {
			if (!old || !old.j || Date.now() - old.at > maxAge) return net.then(function (j) { sput(key, j); return use(j); });
			bgN++;
			net.then(function (j) { var isNew = !same(old.j, j); sput(key, j); if (isNew) use(j); bgDone(isNew); }, function () { bgDone(false); });
			return use(old.j);
		});
	}
	/* small GET answers (Projects, bot totals): same idea */
	var gmem = {};
	function savedGet(path) {
		var m = gmem[path];
		if (m && !PULLING && Date.now() - m.at < 20000) return Promise.resolve(JSON.parse(m.s));
		var strip = function (j) { var o = {}; for (var k in j) if (k !== 'at') o[k] = j[k]; return JSON.stringify(o); };
		return saved('g|' + path, function () { return api(path); }, function (a, b) { return strip(a) === strip(b); }, 12 * 3600000, function (j) { gmem[path] = { at: Date.now(), s: JSON.stringify(j) }; return j; });
	}
	/* visits: questions asked in the same moment for the same site (Summary asks for today, the range and the chart range) go to the server as one request */
	var vq = [], vqT = null;
	function getVisits(site, part) {
		return new Promise(function (ok, no) { vq.push({ site: site, part: part, ok: ok, no: no }); if (!vqT) vqT = setTimeout(flushVisits, 0); });
	}
	function flushVisits() {
		var q = vq, by = {}; vq = []; vqT = null;
		q.forEach(function (x) { (by[x.site] = by[x.site] || []).push(x); });
		Object.keys(by).forEach(function (s) {
			var l = by[s];
			if (l.length === 1) { api('visits?site=' + s + (l[0].part === 'last24' ? '&last24=1' : '&from=' + l[0].part.replace(':', '&to='))).then(l[0].ok, l[0].no); return; }
			api('visits?site=' + s + '&multi=' + l.map(function (x) { return x.part; }).join(',')).then(function (j) { l.forEach(function (x, i) { j && j.multi && j.multi[i] ? x.ok(j.multi[i]) : x.no(new Error('No data')); }); }, function (e) { l.forEach(function (x) { x.no(e); }); });
		});
	}
	var flying = {}, PULLING = false;
	function load(spec) {
		var key = JSON.stringify(spec);
		var c = PULLING ? null : cache[key]; // pull to refresh: always ask the server
		var live = spec.last24 || spec.to === today();
		if (c && (!live || Date.now() - c.at < (spec.force ? 0 : 25000))) return Promise.resolve(c.d);
		if (flying[key] && !PULLING) return c && !spec.force ? Promise.resolve(c.d) : flying[key];
		if (c && !spec.force) {
			var bgp = getVisits(spec.site, spec.last24 ? 'last24' : spec.from + ':' + spec.to).then(function (j) {
				var changed = !c.h || c.h !== j.h; cache[key] = { at: Date.now(), d: prep(j), h: j.h };
				if (changed && !popEl && !$('.cbv-dlg-bg')) render(true);
			});
			flying[key] = bgp;
			bgp.then(function () { delete flying[key]; }, function () { delete flying[key]; });
			return Promise.resolve(c.d);
		}
		var part = spec.last24 ? 'last24' : spec.from + ':' + spec.to;
		var use = function (j) { var h = j.h; var d = prep(j); cache[key] = { at: Date.now(), d: d, h: h }; return d; };
		var get = function () { return getVisits(spec.site, part); };
		// already shown in this sitting (a live refresh): just ask the server. First time: the saved answer first.
		var p = (c || spec.force || PULLING) ? get().then(use) : saved('v|' + spec.site + '|' + part, get, function (a, b) { return !!a.h && a.h === b.h; }, live ? 12 * 3600000 : 14 * 86400000, use);
		flying[key] = p;
		var end = function () { delete flying[key]; };
		p.then(end, end);
		return p;
	}
	function loadRange() { var d = rangeDays(); return load({ site: st.site, from: d[0], to: d[1] }); }
	function loadDay() { return st.day === 'last24' ? load({ site: st.site, last24: 1 }) : load({ site: st.site, from: st.day === 'today' ? today() : st.day, to: st.day === 'today' ? today() : st.day }); }

	/* traffic sources */
	var SE = [[/(^|\.)google\.[a-z.]+$/, 'Google'], [/(^|\.)bing\.com$/, 'Bing'], [/(^|\.)yahoo\.[a-z.]+$/, 'Yahoo'], [/duckduckgo\.com$/, 'DuckDuckGo'], [/ecosia\.org$/, 'Ecosia'], [/search\.brave\.com$/, 'Brave Search'], [/(^|\.)baidu\.com$/, 'Baidu'], [/yandex\.[a-z.]+$/, 'Yandex'], [/(^|\.)aol\.com$/, 'AOL'], [/startpage\.com$/, 'Startpage'], [/qwant\.com$/, 'Qwant'], [/(^|\.)ask\.com$/, 'Ask'], [/kagi\.com$/, 'Kagi']];
	var AI = [[/chatgpt\.com$|chat\.openai\.com$|openai\.com$/, 'ChatGPT'], [/perplexity\.ai$/, 'Perplexity'], [/claude\.ai$/, 'Claude'], [/gemini\.google\.com$|bard\.google\.com$/, 'Gemini'], [/copilot\.microsoft\.com$|copilot\.cloud\.microsoft$/, 'Copilot'], [/(^|\.)meta\.ai$/, 'Meta AI'], [/(^|\.)you\.com$/, 'You.com'], [/phind\.com$/, 'Phind'], [/deepseek\.com$/, 'DeepSeek'], [/grok\.com$/, 'Grok'], [/poe\.com$/, 'Poe'], [/mistral\.ai$/, 'Mistral']];
	var SOC = [[/(^|\.)facebook\.com$|(^|\.)fb\.com$|fb\.me$|messenger\.com$/, 'Facebook'], [/instagram\.com$/, 'Instagram'], [/^t\.co$|twitter\.com$|(^|\.)x\.com$/, 'X (Twitter)'], [/linkedin\.com$|lnkd\.in$/, 'LinkedIn'], [/reddit\.com$/, 'Reddit'], [/pinterest\.[a-z.]+$/, 'Pinterest'], [/youtube\.com$|youtu\.be$/, 'YouTube'], [/tiktok\.com$/, 'TikTok'], [/whatsapp\.com$|wa\.me$/, 'WhatsApp'], [/threads\.(net|com)$/, 'Threads'], [/nextdoor\.com$/, 'Nextdoor'], [/snapchat\.com$/, 'Snapchat'], [/(^|\.)t\.me$|telegram\.org$/, 'Telegram'], [/bsky\.app$/, 'Bluesky']];
	var MAIL = /mail\.google\.com$|outlook\.(live|office|office365)\.com$|mail\.yahoo\.com$|mail\.aol\.com$|^mail\.|webmail|mail\.proton\.me$|icloud\.com$/;
	var CH = { direct: 'Direct', search: 'Organic Search', ai: 'AI Chatbot', referral: 'Website Referrals', social: 'Organic Social', paid: 'Paid Traffic', email: 'Email' };
	function find(list, d) { for (var i = 0; i < list.length; i++) if (list[i][0].test(d)) return list[i][1]; return ''; }
	function classify(v) {
		var q = v.p.length ? qparse(v.p[0][2]) : {};
		var d = v.r ? v.r[0].toLowerCase().replace(/^www\./, '').replace(/^(l|lm|m|mobile)\./, '') : '';
		var rq = v.r ? qparse(v.r[2]) : {};
		var med = (q.utm_medium || '').toLowerCase(), us = (q.utm_source || '').toLowerCase();
		var kw = rq.q || rq.p || rq.query || rq.text || rq.wd || (q.utm_term && !/^[\d_-]+$/.test(q.utm_term) ? q.utm_term : ''); // numeric utm_term = an ad id, not a search word
		var o = { ch: 'direct', name: '', kw: kw, q: q, d: d, ad: !!(q.gclid || q.gad_source || q.gbraid || q.wbraid) };
		var ai = find(AI, d) || find(AI, us), se = find(SE, d), so = find(SOC, d);
		if (q.gclid || q.gad_source || q.gbraid || q.wbraid || q.msclkid || q.dclid || /^(cpc|ppc|paid|paidsocial|paid_social|paid-social|cpm|display|ads?)$/.test(med) || (q.fbclid && (q.utm_id || q.utm_campaign))) {
			o.ch = 'paid'; o.name = q.gclid || q.gad_source || q.gbraid || q.wbraid ? 'Google Ads' : q.msclkid ? 'Microsoft Ads' : q.fbclid || /facebook|instagram|meta|fb|ig/.test(us) ? 'Meta Ads' : (us || d || 'Paid');
		} else if (/^e-?mail$|newsletter/.test(med) || /newsletter|mail/.test(us) || (d && MAIL.test(d))) { o.ch = 'email'; o.name = us || d || 'Email'; }
		else if (ai) { o.ch = 'ai'; o.name = ai; }
		else if (se) { o.ch = 'search'; o.name = se; }
		else if (so || /^social|social$/.test(med) || q.fbclid || q.igshid) { o.ch = 'social'; o.name = so || (q.fbclid ? 'Facebook' : us || 'Social'); }
		else if (d) { o.ch = 'referral'; o.name = d; }
		else if (us) { o.ch = 'referral'; o.name = us; }
		return o;
	}

	/* hidden IP addresses (Project Config → Alerts, Reports & API): their visits are left out of every list and report here */
	var HIDE = {};
	function setHide(list) { HIDE = {}; (list || []).forEach(function (ip) { HIDE[ip] = 1; }); dropSaved(); }
	(C.hide || []).forEach(function (ip) { HIDE[ip] = 1; });
	/* One journey across our own sites: the server marks a visit that continued from another of our sites (v.from). On All sites those
	   are joined into one session: pages of every site in order, one long recording. Returns {joined visit id: id of the first visit}. */
	function joinSites(j) {
		var by = {}, partOf = {}, kids = {};
		j.visits.forEach(function (v) { by[v.id] = v; });
		var root = function (v) { var n = 0; while (v.from && by[v.from] && n++ < 20) v = by[v.from]; return v; };
		j.visits.forEach(function (v) { var r = root(v); if (r !== v) { (kids[r.id] = kids[r.id] || []).push(v); partOf[v.id] = r.id; } });
		if (!Object.keys(partOf).length) return partOf;
		j.visits = j.visits.filter(function (v) { return !partOf[v.id]; });
		j.visits.forEach(function (v) {
			var ks = kids[v.id]; if (!ks) return;
			ks.sort(function (a, b) { return a.t0 - b.t0; });
			v.parts = [{ s: v.s, id: v.id, rp: v.rp }];
			v.p.forEach(function (p) { p[4] = v.s; });
			ks.forEach(function (u) {
				v.parts.push({ s: u.s, id: u.id, rp: u.rp });
				u.p.forEach(function (p) { p[4] = u.s; v.p.push(p); });
				v.e = v.e.concat(u.e); v.n += u.n; v.rp += u.rp;
				v.t0 = Math.min(v.t0, u.t0); v.t1 = Math.max(v.t1, u.t1);
			});
			v.p.sort(function (a, b) { return a[0] - b[0]; });
			v.e.sort(function (a, b) { return a[0] - b[0]; });
			v.sites = [];
			v.p.forEach(function (p) { if (v.sites[v.sites.length - 1] !== p[4]) v.sites.push(p[4]); });
		});
		j.visits.sort(function (a, b) { return b.t1 - a.t1; });
		return partOf;
	}
	/* the sites of a visit: a journey across our own sites lists every one, in order (joined on All sites; v.also when one site is shown) */
	function sitesOf(v) { return v.sites && v.sites.length > 1 ? v.sites : v.also && v.also.length > 1 ? v.also : [v.s]; }
	function siteChip(v) { var l = sitesOf(v); return '<span class="cbv-site' + (l.length > 1 ? ' multi' : '') + '"' + (l.length > 1 ? ' title="This visitor went through ' + l.length + ' of our sites in one journey"' : '') + '>' + l.map(function (k) { return esc(shortSite(k)); }).join(' → ') + '</span>'; }
	function showChip(v) { return st.site === 'all' || sitesOf(v).length > 1; }
	function prep(j) {
		var HL = j.labels || {};
		j.visits = j.visits.filter(function (v) { return !(v.x && v.x.ip && HIDE[v.x.ip]) && !(v.lb && HL[v.lb] && HL[v.lb].h); }); // hidden IP addresses and hidden labels
		var partOf = joinSites(j);
		var byVisit = {};
		(j.clicks || []).forEach(function (c) { if (partOf[c.v]) c.v = partOf[c.v]; (byVisit[c.v] = byVisit[c.v] || []).push(c); });
		j.visits.forEach(function (v) {
			v._entry = v.p[0] || null;
			v._exit = v.p[v.p.length - 1] || null;
			v._len = v.t1 - v.t0;
			v._src = classify(v);
			v._ref = v.r ? 'https://' + v.r[0] + v.r[1] + (v.r[2] ? '?' + v.r[2] : '') : '';
			v._place = place(v);
			v._lbl = v.lb && j.labels[v.lb] ? j.labels[v.lb].n : '';
			v._clicks = (byVisit[v.id] || []).sort(function (a, b) { return a.t - b.t; });
			v._dl = v._clicks.filter(function (c) { return c.ty === 'download'; }).map(function (c) { return c.u; });
			v._ex = v._clicks.filter(function (c) { return c.ty === 'outbound'; }).map(function (c) { return c.u; });
			v._evn = v.e.map(function (e) { return e[1]; });
			if (!v._dl.length && v._evn.indexOf('download') >= 0) v._dl = ['(file)'];
			if (!v._ex.length && v._evn.indexOf('outbound') >= 0) v._ex = ['(link)'];
			v._conv = GOALS.filter(function (g) { return goalHit(g, v); }).map(function (g) { return g.id; });
			v._vkey = v.s + ':' + (v.x && v.x.vid ? v.x.vid : v.sid);
		});
		j.byVisit = byVisit;
		return j;
	}
	function goalHit(g, v) {
		var m = (g.m || '').toLowerCase();
		if (!m) return false;
		if (g.t === 'event') return v._evn.some(function (n) { return (n || '').toLowerCase() === m; });
		return v.p.some(function (p) { return (p[1] + (p[2] ? '?' + p[2] : '')).toLowerCase().indexOf(m) >= 0; });
	}

	/* ================= filters ================= */
	var FD = [
		{ g: 'Engagement', k: 'len', n: 'Session Length (seconds)', t: 'range', get: function (v) { return v._len / 1000; } },
		{ g: 'Engagement', k: 'pv', n: 'Page Views per Session', t: 'range', get: function (v) { return v.n; } },
		{ g: 'Engagement', k: 'spv', n: 'Sessions per Visitor', t: 'range', get: function (v) { return v.tv; } },
		{ g: 'Engagement', k: 'dl', n: 'Downloads (file name contains)', t: 'text', any: 1, get: function (v) { return v._dl; } },
		{ g: 'Engagement', k: 'ex', n: 'Exit Link (URL contains)', t: 'text', any: 1, get: function (v) { return v._ex; } },
		{ g: 'Engagement', k: 'goal', n: 'Conversion (goal)', t: 'sel', opts: function () { return GOALS.map(function (g) { return [g.id, g.n]; }); }, get: function (v) { return v._conv; } },
		{ g: 'Page', k: 'page', n: 'Page URL or Title', t: 'text', get: function (v) { return v.p.map(function (p) { return purl(v, p) + ' ' + p[3]; }); } },
		{ g: 'Page', k: 'entry', n: 'Entry Page', t: 'text', get: function (v) { return v._entry ? [purl(v, v._entry) + ' ' + v._entry[3]] : []; } },
		{ g: 'Page', k: 'exit', n: 'Last Page of Session', t: 'text', get: function (v) { return v._exit ? [purl(v, v._exit) + ' ' + v._exit[3]] : []; } },
		{ g: 'Traffic & Referrers', k: 'src', n: 'Traffic Source', t: 'sel', opts: function () { return Object.keys(CH).map(function (k) { return [k, CH[k]]; }); }, get: function (v) { return [v._src.ch]; } },
		{ g: 'Traffic & Referrers', k: 'ref', n: 'Referring URL', t: 'text', any: 1, get: function (v) { return v._ref ? [v._ref] : []; } },
		{ g: 'Traffic & Referrers', k: 'utmc', n: 'UTM Campaign', t: 'text', any: 1, get: function (v) { var q = v._src.q; return q.utm_campaign || q.gad_campaignid ? [q.utm_campaign || 'Google Ads ' + q.gad_campaignid] : []; } },
		{ g: 'Traffic & Referrers', k: 'utms', n: 'UTM Source', t: 'text', any: 1, get: function (v) { return v._src.q.utm_source ? [v._src.q.utm_source] : []; } },
		{ g: 'Traffic & Referrers', k: 'utmm', n: 'UTM Medium', t: 'text', any: 1, get: function (v) { return v._src.q.utm_medium ? [v._src.q.utm_medium] : []; } },
		{ g: 'Traffic & Referrers', k: 'kw', n: 'Search Keywords', t: 'text', any: 1, get: function (v) { return v._src.kw ? [v._src.kw] : []; } },
		{ g: 'Location', k: 'loc', n: 'Location (country, state or city)', t: 'text', get: function (v) { return [v._place + ' ' + v.cc + ' ' + v.rg]; } },
		{ g: 'Location', k: 'lang', n: 'Language', t: 'text', get: function (v) { return [v.lg]; } },
		{ g: 'Location', k: 'ip', n: 'IP Address', t: 'text', get: function (v) { return v.x && v.x.ip ? [v.x.ip] : []; } },
		{ g: 'Location', k: 'isp', n: 'ISP', t: 'text', get: function (v) { return v.x && v.x.isp ? [v.x.isp] : []; } },
		{ g: 'System', k: 'os', n: 'Platform & OS', t: 'text', get: function (v) { return [v.os + ' ' + (v.x ? v.x.osv : '') + ' ' + platform(v.dv)]; } },
		{ g: 'System', k: 'browser', n: 'Browser', t: 'text', get: function (v) { return [bname(v.b) + ' ' + (v.x ? v.x.br : '')]; } },
		{ g: 'System', k: 'device', n: 'Device', t: 'text', get: function (v) { return [devName(v.dv) + ' ' + sys2(v) + ' ' + v.sc]; } },
		{ g: 'Visitor', k: 'label', n: 'Visitor Label', t: 'sel', opts: function () { var o = [['*', '(any labelled visitor)']]; Object.keys(LABELS).forEach(function (id) { o.push([LABELS[id].n, LABELS[id].n]); }); return o; }, get: function (v) { return v._lbl ? [v._lbl, '*'] : []; } },
		{ g: 'Visitor', k: 'new', n: 'New or Returning', t: 'sel', opts: function () { return [['new', 'New visitor'], ['ret', 'Returning visitor']]; }, get: function (v) { return [v.nw ? 'new' : 'ret']; } },
		{ g: 'Visitor', k: 'site', n: 'Site', t: 'sel', opts: function () { return C.sites.map(function (s) { return [s.k, s.name]; }); }, get: function (v) { return [v.s]; } }
	];
	var FDK = {};
	FD.forEach(function (d) { FDK[d.k] = d; });
	var LABELS = {};
	function fmatch(f, v) {
		var d = FDK[f.k];
		if (!d) return true;
		var vals = d.get(v) || [], hit;
		if (d.t === 'range') {
			var x = +vals, lo = f.min === '' || f.min == null ? -Infinity : +f.min, hi = f.max === '' || f.max == null ? Infinity : +f.max;
			hit = x >= lo && x <= hi;
		} else if (d.t === 'sel') hit = vals.indexOf(f.v) >= 0;
		else {
			var needle = String(f.v || '').toLowerCase();
			hit = needle === '' ? vals.length > 0 : vals.some(function (s) { return String(s || '').toLowerCase().indexOf(needle) >= 0; });
		}
		return f.op === 'not' ? !hit : hit;
	}
	function applyF(visits) { return st.f.length ? visits.filter(function (v) { return st.f.every(function (f) { return fmatch(f, v); }); }) : visits; }
	function fText(f) {
		var d = FDK[f.k]; if (!d) return f.k;
		var val;
		if (d.t === 'range') val = (f.min !== '' && f.min != null ? f.min : '…') + ' – ' + (f.max !== '' && f.max != null ? f.max : '…');
		else if (d.t === 'sel') { var o = d.opts().filter(function (x) { return x[0] === f.v; })[0]; val = o ? o[1] : f.v; }
		else val = f.v === '' ? '(any)' : '“' + f.v + '”';
		return d.n.replace(/ \(.*\)$/, '') + (f.op === 'not' ? ' ≠ ' : ' = ') + val;
	}
	function chipsHtml() {
		if (!st.f.length) return '';
		return '<div class="cbv-chips">' + st.f.map(function (f, i) { return '<span class="cbv-chip' + (f.op === 'not' ? ' not' : '') + '"><span>' + esc(fText(f)) + '</span><button data-unf="' + i + '" aria-label="Remove filter">' + ic('x') + '</button></span>'; }).join('') +
			(st.f.length > 1 ? '<button class="cbv-btn" data-unf="all">Clear all</button>' : '') + '</div>';
	}
	function filterMenu(btn) {
		closePop();
		var groups = {};
		FD.forEach(function (d) { if (d.k === 'site' && st.site !== 'all') return; (groups[d.g] = groups[d.g] || []).push(d); });
		var html = Object.keys(groups).map(function (g) { return '<h4>' + esc(g) + '</h4>' + groups[g].map(function (d) { return '<button class="it" data-fk="' + d.k + '">' + esc(d.n) + '</button>'; }).join(''); }).join('');
		var p = pop(btn, html);
		p.addEventListener('click', function (e) { var b = e.target.closest('[data-fk]'); if (b) { closePop(); filterDialog(FDK[b.dataset.fk]); } });
	}
	function filterDialog(d, cur) {
		var f = cur || { k: d.k, op: 'is', v: '', min: '', max: '' };
		var inp;
		if (d.t === 'range') inp = '<div class="row"><div style="flex:1"><label>At least</label><input class="cbv-in" id="ff-min" inputmode="numeric" value="' + esc(f.min) + '"></div><div style="flex:1"><label>At most</label><input class="cbv-in" id="ff-max" inputmode="numeric" value="' + esc(f.max) + '"></div></div>';
		else if (d.t === 'sel') inp = '<label>Value</label><select class="cbv-sel" id="ff-v" style="width:100%;height:40px">' + d.opts().map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === f.v ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
		else inp = '<label>Contains</label><input class="cbv-in" id="ff-v" value="' + esc(f.v) + '" placeholder="' + (d.any ? 'leave empty = any' : '') + '" autocapitalize="none">';
		dialog('<h3>' + esc(d.n) + '</h3><div class="cbv-seg" id="ff-op"><button data-op="is" class="' + (f.op !== 'not' ? 'on' : '') + '">= Include</button><button data-op="not" class="' + (f.op === 'not' ? 'on' : '') + '">≠ Exclude</button></div>' + inp +
			'<div class="acts"><button class="cbv-btn" data-close>Cancel</button><button class="cbv-btn pri" id="ff-ok">Apply filter</button></div>', function (box, close) {
			var op = f.op || 'is';
			box.querySelector('#ff-op').addEventListener('click', function (e) { var b = e.target.closest('[data-op]'); if (!b) return; op = b.dataset.op; $$('#ff-op button', box).forEach(function (x) { x.classList.toggle('on', x === b); }); });
			var first = box.querySelector('input,select'); if (first) first.focus();
			function ok() {
				var nf2 = { k: d.k, op: op };
				if (d.t === 'range') { nf2.min = box.querySelector('#ff-min').value.trim(); nf2.max = box.querySelector('#ff-max').value.trim(); }
				else nf2.v = box.querySelector('#ff-v').value.trim();
				close();
				setQ({ f: JSON.stringify(st.f.concat([nf2])) });
			}
			box.querySelector('#ff-ok').addEventListener('click', ok);
			box.addEventListener('keydown', function (e) { if (e.key === 'Enter') ok(); });
		});
	}

	/* ================= UI bits ================= */
	var popEl = null;
	function closePop() { if (popEl) { popEl.remove(); popEl = null; } }
	function pop(btn, html) {
		var p = document.createElement('div');
		p.className = 'cbv-pop';
		p.innerHTML = html;
		var main = $('.cbv-main', APP) || APP;
		main.appendChild(p);
		var r = btn.getBoundingClientRect(), m = main.getBoundingClientRect();
		var left = Math.max(8, Math.min(r.left - m.left, m.width - 280));
		p.style.left = left + 'px';
		p.style.top = (r.bottom - m.top + main.scrollTop + 6) + 'px';
		popEl = p;
		setTimeout(function () { document.addEventListener('click', function h(e) { if (popEl && !popEl.contains(e.target)) { closePop(); } document.removeEventListener('click', h, true); }, true); }, 0);
		return p;
	}
	function dialog(html, init) {
		var bg = document.createElement('div');
		bg.className = 'cbv-dlg-bg';
		bg.innerHTML = '<div class="cbv-dlg" role="dialog" aria-modal="true">' + html + '</div>';
		document.body.appendChild(bg);
		function close() { bg.remove(); document.removeEventListener('keydown', esck); }
		function esck(e) { if (e.key === 'Escape') close(); }
		document.addEventListener('keydown', esck);
		bg.addEventListener('click', function (e) { if (e.target === bg || e.target.closest('[data-close]')) close(); });
		if (init) init(bg.querySelector('.cbv-dlg'), close);
	}

	/* ================= frame ================= */
	var MENU = [
		{ v: 'projects', n: 'Projects', i: 'home' },
		{ v: 'summary', n: 'Summary', i: 'sum' },
		{ v: 'activity', n: 'Visitor Activity', i: 'act' },
		{ v: 'realtime', n: 'Realtime', i: 'live' },
		{ v: 'boards', n: 'Boards', i: 'board' },
		{ g: 'Pages', i: 'page', items: [['pages-top', 'Top Pages'], ['pages-entry', 'Entry Pages'], ['pages-exit', 'Exit Pages'], ['pages-titles', 'Page Titles'], ['landing', 'Landing Pages']] },
		{ g: 'Traffic Sources', i: 'src', items: [['tr-sources', 'Sources'], ['tr-referrers', 'Referrers'], ['tr-search', 'Search Engines'], ['tr-keywords', 'Keywords'], ['tr-social', 'Social'], ['tr-ai', 'AI Chatbots'], ['tr-utm', 'UTM Campaigns'], ['paid', 'Paid Traffic']] },
		{ v: 'goals', n: 'Conversions', i: 'goal' },
		{ v: 'heatmaps', n: 'Heatmaps', i: 'heat' },
		{ v: 'links', n: 'Links', i: 'came' },
		{ v: 'pixels', n: 'Pixels', i: 'pixel' },
		{ v: 'shared', n: 'Shared links', i: 'share' },
		{ g: 'Recent Activity', i: 'clock', items: [['replays', 'Session Replays'], ['paths', 'Visitor Paths'], ['pageviews', 'Page View Activity'], ['kwactivity', 'Keyword Activity'], ['camefrom', 'Came From Activity'], ['downloads', 'Download Activity'], ['exits', 'Exit Link Activity'], ['map', 'Visitor Map'], ['ip', 'Lookup IP Address']] },
		{ v: 'bots', n: 'Bots', i: 'bot' },
		{ g: 'Project Config', i: 'gear', items: [['labels', 'Labels & Hidden Visitors'], ['settings', 'Alerts, Reports & API'], ['help', 'Help']] }
	];
	function frame() {
		if ($('.cbv-main', APP)) return;
		var opts = '<option value="all">All sites</option>' + C.sites.map(function (s) { return '<option value="' + s.k + '">' + esc(s.name) + '</option>'; }).join('');
		var nav = MENU.map(function (m) {
			if (!m.g) return '<a class="cbv-nav" data-v="' + m.v + '" href="#/' + m.v + '">' + ic(m.i) + '<span>' + esc(m.n) + '</span></a>';
			return '<div class="cbv-g"><button class="cbv-nav cbv-gh" data-gh aria-expanded="false">' + ic(m.i) + '<span>' + esc(m.g) + '</span><i></i></button><div class="cbv-sub">' +
				m.items.map(function (x) { return '<a class="cbv-nav sub" data-v="' + x[0] + '" href="#/' + x[0] + '"><span>' + esc(x[1]) + '</span></a>'; }).join('') +
				(m.g === 'Project Config' && C.signout ? '<a class="cbv-nav sub cbv-so" href="' + esc(C.signout) + '"><span>Sign out</span></a>' : '') + '</div></div>';
		}).join('');
		APP.innerHTML = '<nav class="cbv-rail"><a class="cbv-logo" href="#/projects"><img src="' + esc((C.asset || '') + 'icon.svg?v=3') + '" alt=""><b>Chabad Stats</b></a>' + nav +
			'<button class="cbv-nav cbv-install" data-install hidden>' + ic('dl') + '<span>Install app</span></button><p class="cbv-note">Recorded on our own server. Times are your website’s time zone.</p></nav>' +
			'<header class="cbv-top"><button class="cbv-menu" aria-label="Menu">' + ic('menu') + '</button>' +
			'<select class="cbv-sitepick" aria-label="Site">' + opts + '</select><div class="cbv-sp"></div><div class="cbv-toplinks"><a class="hide-p" href="#/projects">Projects</a>' +
			(C.admin ? '<a class="hide-p" href="' + esc(C.admin) + '">Dashboard</a>' : '') + (C.signout ? '<a class="so-top" href="' + esc(C.signout) + '">Sign out</a>' : '') + '</div></header>' +
			'<div class="cbv-scrim"></div><main class="cbv-main"></main>';
		var ib = $('[data-install]', APP);
		if (window.cbvInstall) ib.hidden = false;
		window.addEventListener('beforeinstallprompt', function () { setTimeout(function () { ib.hidden = !window.cbvInstall; }, 0); });
		window.addEventListener('appinstalled', function () { ib.hidden = true; });
		$('.cbv-menu', APP).addEventListener('click', function () { APP.classList.toggle('drawer'); });
		$('.cbv-scrim', APP).addEventListener('click', function () { APP.classList.remove('drawer'); });
		$('.cbv-rail', APP).addEventListener('click', function (e) {
			var a = e.target.closest('.cbv-nav');
			if (!a) return;
			e.preventDefault();
			if (a.hasAttribute('data-install')) { var ev = window.cbvInstall; if (ev) { ev.prompt(); ev.userChoice.then(function () { window.cbvInstall = null; a.hidden = true; }); } return; }
			if (a.hasAttribute('data-gh')) { var g = a.parentNode, on = !g.classList.contains('open');
				if (!APP.classList.contains('drawer') && window.matchMedia('(max-width: 900px)').matches) { APP.classList.add('drawer'); on = true; } g.classList.toggle('open', on); a.setAttribute('aria-expanded', on); return; }
			APP.classList.remove('drawer');
			go(a.dataset.v, { tab: '' });
		});
		$('.cbv-sitepick', APP).addEventListener('change', function () {
			try { var p = JSON.parse(localStorage.getItem('cbv_prefs') || '{}'); p.site = this.value; localStorage.setItem('cbv_prefs', JSON.stringify(p)); } catch (e) {}
			var v = st.view === 'projects' ? 'summary' : st.view === 'visitor' ? 'activity' : st.view === 'page' ? 'pages-top' : st.view;
			go(v, { site: this.value, pg: 1, f: '' });
		});
		APP.addEventListener('click', function (e) {
			var t = e.target;
			var u = t.closest('[data-unf]');
			if (u) { var f = u.dataset.unf === 'all' ? [] : st.f.filter(function (x, i) { return i !== +u.dataset.unf; }); setQ({ f: f.length ? JSON.stringify(f) : '' }); return; }
			if (t.closest('[data-addf]')) { filterMenu(t.closest('[data-addf]')); return; }
			var rf = t.closest('[data-rowf]');
			if (rf) { var nfl = rf.dataset.rowf; try { JSON.parse(nfl); } catch (x) { return; }
				if (!st.f.some(function (x) { return JSON.stringify(x) === nfl; })) setQ({ f: JSON.stringify(st.f.concat([JSON.parse(nfl)])) }); return; }
			var tb = t.closest('.cbv-tabs [data-tab]');
			if (tb) {
				var card = tb.closest('.cbv-card');
				$$('.cbv-tabs [data-tab]', card).forEach(function (b) { b.classList.toggle('on', b === tb); });
				$$('[data-pane]', card).forEach(function (p) { p.hidden = p.dataset.pane !== tb.dataset.tab; });
				var full = card.querySelector('[data-full]');
				if (full && tb.dataset.full) full.href = tb.dataset.full;
				if (tb.dataset.tab === 'map' && card.querySelector('[data-mapbox]')) drawMap(card.querySelector('[data-mapbox]'), CURV);
				return;
			}
			if (t.closest('[data-back]')) { e.preventDefault(); if (NAV.length > 1) history.back(); else go(st.view === 'visitor' ? 'activity' : 'summary', { gd: '', gv: '', pg: 1, s: '', sid: '', vid: '', v: '' }); return; }
			var rpb = t.closest('[data-replay]');
			if (rpb) { e.preventDefault(); e.stopPropagation(); openReplay(VIS[rpb.dataset.replay]); return; }
			var lb = t.closest('[data-label]');
			if (lb) { e.preventDefault(); e.stopPropagation(); labelDialog(VIS[lb.dataset.label]); return; }
			var mo = t.closest('[data-more]');
			if (mo) { OPENSTEPS[mo.dataset.more] = 1; mo.previousElementSibling.classList.add('all'); mo.remove(); return; }
			var ad = t.closest('[data-ad]');
			if (ad) { e.preventDefault(); e.stopPropagation(); var box = ad.parentNode.querySelector('.cbv-ad'); if (box) box.classList.toggle('open'); return; }
			var vc = t.closest('[data-mag]');
			if (vc && !t.closest('a,button,select,input')) { var v = VIS[vc.dataset.mag]; if (v) magnify(v); }
		});
	}
	var VIS = {}; // visit id → visit (for clicks)
	var CURV = [];
	function magnify(v, sel) { go('visitor', { s: v.s, sid: v.sid, vid: v.x && v.x.vid ? v.x.vid : '', v: sel || v.id }); }
	function head(title, sub, tools, help) {
		return '<div class="cbv-head">' + (title ? '<h1>' + esc(title) + '</h1>' : '') + '<div class="sub">' + (sub || '') + '</div><div class="cbv-tools">' + (tools || '') +
			(help ? '<details class="cbv-help"><summary title="About this report">' + ic('help') + '<span>About</span></summary><p>' + help + '</p></details>' : '') + '</div>' + chipsHtml() + '</div>';
	}
	var RANGES = [['today', 'Today'], ['yesterday', 'Yesterday'], ['7d', 'Last 7 Days'], ['30d', 'Last 30 Days'], ['month', 'This Month'], ['lastmonth', 'Last Month'], ['custom', 'Custom…']];
	function rangeSel(foot) {
		if (foot) return '<label class="cbv-fsel">' + ic('cal') + '<select data-range aria-label="Date range">' + RANGES.map(function (x) { return '<option value="' + x[0] + '"' + (st.r === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>';
		var o = [['today', 'Today'], ['yesterday', 'Yesterday'], ['7d', 'Last 7 Days'], ['30d', 'Last 30 Days'], ['month', 'This Month'], ['lastmonth', 'Last Month'], ['custom', 'Custom…']];
		var d = rangeDays();
		return '<select class="cbv-sel" data-range>' + o.map(function (x) { return '<option value="' + x[0] + '"' + (st.r === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>' +
			(st.r === 'custom' ? '<input type="date" class="cbv-in" data-from value="' + d[0] + '" min="' + C.first + '" max="' + today() + '"><input type="date" class="cbv-in" data-to value="' + d[1] + '" min="' + C.first + '" max="' + today() + '">' : '');
	}
	function ppSel() { return '<select class="cbv-sel" data-pp>' + [25, 50, 100].map(function (n) { return '<option value="' + n + '"' + (st.pp === n ? ' selected' : '') + '>' + n + ' Per Page</option>'; }).join('') + '</select>'; }
	function liveBtn() { var on = liveOn(); return '<span class="cbv-live' + (on ? ' on' : '') + '" data-live role="switch" aria-checked="' + on + '"><i></i><b>Live</b></span>'; }
	function liveOn() { try { return localStorage.getItem('cbv_live') !== '0'; } catch (e) { return true; } }
	function bindTools(main) {
		$$('[data-crange]', main).forEach(function (r) { r.addEventListener('change', function () { setQ({ cr: this.value }); }); });
		$$('[data-range]', main).forEach(function (r) { r.addEventListener('change', function () { setQ({ r: this.value, from: this.value === 'custom' ? rangeDays()[0] : '', to: this.value === 'custom' ? rangeDays()[1] : '' }); }); });
		$$('[data-from],[data-to]', main).forEach(function (x) { x.addEventListener('change', function () { setQ({ r: 'custom', from: $('[data-from]', main).value, to: $('[data-to]', main).value }); }); });
		$$('[data-day]', main).forEach(function (d) { d.addEventListener('change', function () { if (this.value) setQ({ day: this.value }); }); });
		$$('[data-dayb]', main).forEach(function (b) { b.addEventListener('click', function () { setQ({ day: b.dataset.dayb }); }); });
		var pp = $('[data-pp]', main);
		if (pp) pp.addEventListener('change', function () { try { var p = JSON.parse(localStorage.getItem('cbv_prefs') || '{}'); p.pp = +this.value; localStorage.setItem('cbv_prefs', JSON.stringify(p)); } catch (e) {} setQ({ pp: this.value }); });
		var lv = $('[data-live]', main);
		if (lv) lv.addEventListener('click', function () { var on = !liveOn(); try { localStorage.setItem('cbv_live', on ? '1' : '0'); } catch (e) {} lv.classList.toggle('on', on); lv.setAttribute('aria-checked', on); schedule(); });
		$$('[data-pg]', main).forEach(function (b) { b.addEventListener('click', function () { setQ({ pg: +b.dataset.pg }); }); });
	}
	var PGTOTAL = null; // set by the list views, drawn by actBar()
	function pager(total) { PGTOTAL = total; return ''; }
	function actBar(paged) {
		var t = today(), days = [['last24', 'Last 24 Hours'], ['today', 'Today']], older = [];
		for (var i = 1; i <= 30; i++) { var d = ymdAdd(t, -i); if (d < C.first) break; (i <= 6 ? days : older).push([d, dayLabel(d)]); }
		var h = '<div class="cbv-actbar">';
		if (paged && PGTOTAL != null) {
			var pages = Math.max(1, Math.ceil(PGTOTAL / st.pp)), pg = Math.min(st.pg, pages);
			h += '<span class="pg"><button data-pg="' + (pg - 1) + '"' + (pg <= 1 ? ' disabled' : '') + ' aria-label="Newer">‹</button><i><span class="w">Page </span><b>' + pg + '</b> <span class="w">of</span><span class="s">/</span> <b>' + pages + '</b></i><button data-pg="' + (pg + 1) + '"' + (pg >= pages ? ' disabled' : '') + ' aria-label="Older">›</button></span>';
		}
		h += '<select class="cbv-sel on days-p" data-day aria-label="Day">' + days.concat(older).map(function (o) { return '<option value="' + o[0] + '"' + (st.day === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
		h += days.map(function (d) { return '<button class="d' + (st.day === d[0] ? ' on' : '') + '" data-dayb="' + d[0] + '">' + d[1] + '</button>'; }).join('');
		if (older.length) h += '<select class="cbv-sel days-w' + (older.some(function (o) { return o[0] === st.day; }) ? ' on' : '') + '" data-day aria-label="Older days"><option value="">Older…</option>' + older.map(function (o) { return '<option value="' + o[0] + '"' + (st.day === o[0] ? ' selected' : '') + '>' + wdLabel(o[0]) + '</option>'; }).join('') + '</select>';
		return h + '<span class="sp"></span>' + (paged ? ppSel() : '') + '</div>';
	}
	function pageSlice(list) { var pages = Math.max(1, Math.ceil(list.length / st.pp)); var pg = Math.min(st.pg, pages); return list.slice((pg - 1) * st.pp, pg * st.pp); }

	/* live refresh */
	var timer = null, renderSeq = 0;
	var LIVE_VIEWS = { realtime: 1, activity: 1, paths: 1, pageviews: 1, camefrom: 1, kwactivity: 1, downloads: 1, exits: 1 };
	var seen = null; // visit id → t1 shown last time
	function schedule() {
		clearTimeout(timer);
		if (LIVE_VIEWS[st.view] && liveOn() && (st.day === 'last24' || st.day === 'today') && !document.hidden) timer = setTimeout(function () { render(true); }, st.view === 'realtime' ? 15000 : 30000);
	}
	document.addEventListener('visibilitychange', function () { if (!document.hidden && LIVE_VIEWS[st.view]) render(true); else clearTimeout(timer); });

	/* ================= render ================= */
	function render(isLive) {
		closePop();
		var prevView = st.view, prevKey = JSON.stringify([st.site, st.day, st.f]);
		parseHash();
		frame();
		if (!isLive && (prevView !== st.view || prevKey !== JSON.stringify([st.site, st.day, st.f]))) seen = null;
		$('.cbv-sitepick', APP).value = st.site;
		$$('.cbv-nav[data-v]', APP).forEach(function (a) { a.classList.toggle('on', a.dataset.v === st.view || (st.view === 'visitor' && a.dataset.v === 'activity') || (st.view === 'page' && a.dataset.v === 'pages-top')); });
		$$('.cbv-g', APP).forEach(function (g) { var has = !!g.querySelector('.cbv-nav.on'); g.classList.toggle('has', has); if (has) { g.classList.add('open'); g.firstChild.setAttribute('aria-expanded', 'true'); } });
		var main = $('.cbv-main', APP);
		var fn = VIEWS[st.view] || VIEWS.projects;
		var seq = ++renderSeq;
		clearInterval(kpiTimer);
		if (!isLive) main.innerHTML = '<div class="cbv-head"><h1>Loading…</h1></div><div class="cbv-body-in mut">Loading visitors…</div>';
		var sc = main.scrollTop;
		return Promise.resolve(fn(main, isLive)).then(function (html) {
			if (seq !== renderSeq || html == null) return;
			// a fresh <main> for every drawing: the click handlers of the drawing before go away with the old one (they piled up: two popups per click)
			var next = main.cloneNode(false);
			next.innerHTML = html;
			main.replaceWith(next);
			main = next;
			if (isLive) main.scrollTop = sc; else { main.scrollTop = NAVBACK && SCR[location.hash] != null ? SCR[location.hash] : 0; NAVBACK = false; }
			bindTools(main);
			if (AFTER) { var a = AFTER; AFTER = null; a(main); }
			schedule();
		}).catch(function (e) {
			if (seq !== renderSeq) return;
			main.innerHTML = '<div class="cbv-head"><h1>Something went wrong</h1></div><div class="cbv-body-in"><p>' + esc(e.message || e) + '</p><p><button class="cbv-btn" onclick="location.reload()">Reload</button></p></div>';
		});
	}
	var AFTER = null;
	function after(f) { AFTER = f; }
	function siteName() { return st.site === 'all' ? 'All sites' : SITES[st.site].name; }

	/* ---------- aggregation helpers ---------- */
	function count(list, keyFn, w) {
		var m = {}, out = [];
		list.forEach(function (x) { var ks = keyFn(x); if (ks == null || ks === '') return; (Array.isArray(ks) ? ks : [ks]).forEach(function (k) { if (k == null || k === '') return; m[k] = (m[k] || 0) + (w ? w(x) : 1); }); });
		for (var k in m) out.push([k, m[k]]);
		out.sort(function (a, b) { return b[1] - a[1]; });
		return out;
	}
	function topTable(rows, total, opt) {
		opt = opt || {};
		if (!rows.length) return '<div class="cbv-empty">' + (opt.empty || 'Nothing in this range yet.') + '</div>';
		var lim = opt.limit ? rows.slice(0, opt.limit) : rows;
		var max = Math.max.apply(null, rows.map(function (r) { return r[1]; }).concat([1])); // rows are not always sorted by count (e.g. by day)
		return '<div class="cbv-scroll"><table class="cbv-tbl"><thead><tr><th>' + esc(opt.h || 'Name') + '</th><th class="n">' + esc(opt.c || 'Count') + '</th><th class="n">%</th></tr></thead><tbody>' +
			lim.map(function (r) { var cell = opt.fmt ? opt.fmt(r[0]) : esc(r[0]), f = opt.rf ? opt.rf(r[0]) : null;
				if (f) cell = '<button class="cbv-rowf" data-rowf="' + esc(JSON.stringify(f)) + '" title="Show only these visitors">' + cell + '</button>';
					else if (opt.gd) cell = glink(opt.gd, opt.gk ? opt.gk(r[0]) : r[0], cell) + (opt.out && safeUrl(r[0]) ? ' <a class="cbv-out" target="_blank" rel="noopener noreferrer" href="' + esc(safeUrl(r[0])) + '" title="Open the link itself" aria-label="Open the link itself">' + ic('out') + '</a>' : '');
				return '<tr><td class="cbv-bar" style="--w:' + Math.max(1, r[1] / max * 100).toFixed(1) + '%">' + cell + '</td><td class="n">' + nf(r[1]) + '</td><td class="n">' + pct(r[1], total) + '</td></tr>'; }).join('') + '</tbody></table></div>';
	}

	var RF = {
		src: function (k) { for (var c in CH) if (CH[c] === k) return { k: 'src', op: 'is', v: c }; return null; },
		ref: function (k) { return { k: 'ref', op: 'is', v: k }; },
		cc: function (k) { return { k: 'loc', op: 'is', v: cname(k) }; },
		first: function (k) { return { k: 'loc', op: 'is', v: k.split(', ')[0] }; }
	};

	var DIM = {
		src: { n: 'Traffic source', get: function (v) { return CH[v._src.ch]; } },
		via: { n: 'Came from', get: function (v) { return CH[v._src.ch] + ' · ' + (v._src.name || '(none)'); } },
		dom: { n: 'Referring site', get: function (v) { return v._src.d || null; } },
		ref: { n: 'Referring link', get: function (v) { return v._ref || null; }, fmt: function (k) { return k.replace(/^https?:\/\/(www\.)?/, ''); } },
		kw: { n: 'Search keyword', get: function (v) { return v._src.kw || null; } },
		camp: { n: 'Campaign', get: function (v) { var q = v._src.q; return q.utm_campaign || (q.gad_campaignid ? 'Google Ads #' + q.gad_campaignid : null); } },
		pcamp: { n: 'Paid campaign', get: function (v) { var q = v._src.q; return v._src.ch === 'paid' ? q.utm_campaign || (q.gad_campaignid ? 'Google Ads #' + q.gad_campaignid : v._src.name) : null; } },
		sm: { n: 'UTM source / medium', get: function (v) { var q = v._src.q; return q.utm_source || q.utm_medium ? (q.utm_source || '(none)') + ' / ' + (q.utm_medium || '(none)') : null; } },
		utm3: { n: 'UTM source / medium / campaign', get: function (v) { var q = v._src.q; return q.utm_source || q.utm_campaign ? [q.utm_source || '(none)', q.utm_medium || '(none)', q.utm_campaign || '(none)'].join(' / ') : null; } },
		cont: { n: 'utm_content', get: function (v) { return v._src.q.utm_content || null; } },
		term: { n: 'Ad keyword (utm_term)', get: function (v) { return v._src.q.utm_term || null; } },
		cc: { n: 'Country', get: function (v) { return v.cc || null; }, fmt: function (k) { return cname(k); } },
		rg: { n: 'State / region', get: function (v) { return v.rg ? rname(v.rg) + ', ' + v.cc : null; } },
		ct: { n: 'City', get: function (v) { return v.ct ? v.ct + (v.rg ? ', ' + rname(v.rg) : '') + ', ' + v.cc : null; } },
		place: { n: 'Place', get: function (v) { return v._place || cname(v.cc) || null; } },
		isp: { n: 'ISP', get: function (v) { return v.x && v.x.isp ? v.x.isp : null; } },
		br: { n: 'Browser', get: function (v) { return v.x && v.x.br ? v.x.br.replace(/ [\d.]+$/, '') : bname(v.b); } },
		pf: { n: 'Platform', get: function (v) { return platform(v.dv); } },
		sc: { n: 'Screen', get: function (v) { return v.sc; } },
		os: { n: 'Operating system', get: function (v) { return v.x && v.x.osv ? v.x.osv : v.os; } },
		dv: { n: 'Device', get: function (v) { return sys2(v); } },
		title: { n: 'Page title', get: function (v) { return v.p.map(function (p) { return p[3] || '(no title)'; }); } },
		goal: { n: 'Goal reached', get: function (v) { return v._conv; }, fmt: function (k) { var g = GOALS.filter(function (x) { return x.id === k; })[0]; return g ? g.n : k; } },
		ex: { n: 'Exit link clicked', get: function (v) { return v._ex; }, fmt: function (k) { return k.replace(/^https?:\/\/(www\.)?/, ''); } },
		dl: { n: 'File downloaded', get: function (v) { return v._dl; }, fmt: function (k) { return k.replace(/^https?:\/\/(www\.)?/, ''); } }
	};
	function glink(gd, gv, html) { return '<a class="cbv-rowg" href="' + esc(href('group', { gd: gd, gv: gv, pg: 1, tab: '' })) + '" title="See everyone in this row">' + html + '</a>'; }
	/* a page inside a list: its name opens the page's own screen, the small arrow opens the page itself */
	function pageA(v, p, txt) { return '<a class="url" href="' + esc(href('page', { pu: pkey(v, p), pg: 1, tab: '' })) + '" title="See this page: its numbers and everyone who went on it">' + esc(txt) + '</a> <a class="cbv-out" target="_blank" rel="noopener noreferrer" href="' + esc(purl(v, p)) + '" title="Open the page itself" aria-label="Open the page itself">' + ic('out') + '</a>'; }
	var PT = {}; // page address → its latest title
	function pageFmt(u) {
		var t = PT[u] || '', s = u.replace(/^https:\/\/(www\.)?/, ''), su = safeUrl(u);
		return '<a class="url" href="' + esc(href('page', { pu: u, pg: 1, tab: '' })) + '" title="See this page: its numbers and everyone who went on it">' + esc(s.length > 110 ? s.slice(0, 108) + '…' : s) + '</a>' +
			(su ? ' <a class="cbv-out" target="_blank" rel="noopener noreferrer" href="' + esc(su) + '" title="Open the page itself" aria-label="Open the page itself">' + ic('out') + '</a>' : '') + (t ? ' <span class="pt">' + esc(t) + '</span>' : '');
	}
	/* report rows group by page: ad / campaign tags (fbclid, gclid, utm_…) are dropped from the address so one page is one row */
	var TRK = /^(fbclid|gclid|gad_[a-z_]*|gbraid|wbraid|msclkid|dclid|utm_[a-z_]*|mc_cid|mc_eid|igshid|srsltid)$/i;
	function cleanQ(q) { return q ? q.split('&').filter(function (kv) { return kv && !TRK.test(kv.split('=')[0]); }).join('&') : ''; }
	function pkey(v, p) { var q = cleanQ(p[2]); var u = 'https://' + host(p[4] || v.s) + p[1] + (q ? '?' + q : ''); if (p[3]) PT[u] = p[3]; return u; }
	function tabsCard(title, tabs, opt) {
		opt = opt || {};
		return '<section class="cbv-card"><header><h3>' + esc(title) + '</h3>' + (opt.right || '') + '</header><div class="cbv-tabs">' + tabs.map(function (t, i) { return '<button data-tab="' + t.k + '"' + (t.full ? ' data-full="' + esc(t.full) + '"' : '') + ' class="' + (i ? '' : 'on') + '">' + esc(t.n) + '</button>'; }).join('') + '</div>' +
			tabs.map(function (t, i) { return '<div class="inner" data-pane="' + t.k + '"' + (i ? ' hidden' : '') + '>' + t.html + '</div>'; }).join('') +
			'<footer>' + rangeSel(1) + (tabs[0].full ? '<a data-full href="' + esc(tabs[0].full) + '">' + ic('rep') + 'Full Report</a>' : '') + '</footer></section>';
	}
	function visitorsOf(vs) { var m = {}; vs.forEach(function (v) { m[v._vkey] = 1; }); return Object.keys(m).length; }
	function newOf(vs) { var m = {}; vs.forEach(function (v) { if (v.nw) m[v._vkey] = 1; }); return Object.keys(m).length; }
	function pvOf(vs) { return vs.reduce(function (a, v) { return a + v.n; }, 0); }
	function filtersBtn() { return '<button class="cbv-btn pri" data-addf>' + ic('filt') + 'Add Filter</button>'; }
	function exportBtn(id) { return '<button class="cbv-btn" data-export="' + (id || 'x') + '">' + ic('csv') + 'Export CSV</button>'; }
	function onExport(main, fn) { $$('[data-export]', main).forEach(function (b) { b.addEventListener('click', fn); }); }
	function visitorCell(v) {
		return '<a href="' + esc(href('visitor', { s: v.s, sid: v.sid, vid: v.x && v.x.vid ? v.x.vid : '', v: v.id })) + '">' + (v._lbl ? '<b>' + esc(v._lbl) + '</b> · ' : '') + '<span class="cbv-flag">' + flag(v.cc) + '</span>' + esc(v._place || 'Unknown') + '</a> <span class="mut">· ' + esc(sys2(v)) + (v.x && v.x.isp ? ' · ' + esc(v.x.isp) : '') + '</span>';
	}

	/* ================= views ================= */
	var VIEWS = {};

	VIEWS.projects = function () {
		return savedGet('projects').then(function (j) {
			var t = { today: 0, yest: 0, month: 0, total: 0 };
			var rows = j.rows.map(function (r) {
				['today', 'yest', 'month', 'total'].forEach(function (k) { t[k] += r[k]; });
				var mx = Math.max.apply(null, r.spark.concat([1]));
				var pts = r.spark.map(function (y, i) { return (i * (260 / Math.max(1, r.spark.length - 1))).toFixed(1) + ',' + (40 - y / mx * 36).toFixed(1); }).join(' ');
				return '<tr><td class="pn"><a title="' + esc(r.name) + '" href="' + esc(href('summary', { site: r.k, f: '' })) + '">' + esc(r.name) + '</a></td>' +
					'<td class="sp"><svg class="cbv-spark" viewBox="0 0 260 42" preserveAspectRatio="none"><polygon class="a" points="0,41 ' + pts + ' 260,41"/><polyline points="' + pts + '"/></svg></td>' +
					'<td class="n" data-l="Today">' + nf(r.today) + '</td><td class="n" data-l="Yesterday">' + nf(r.yest) + '</td><td class="n" data-l="This month">' + nf(r.month) + '</td><td class="n" data-l="Total">' + nf(r.total) + '</td>' +
					'<td class="act"><button class="cbv-btn" data-rename="' + esc(r.k) + '" data-n="' + esc(r.name) + '">Rename</button> <a class="cbv-btn open" href="' + esc(href('summary', { site: r.k, f: '' })) + '">Open →</a></td></tr>';
			});
			after(function (main) {
				main.addEventListener('click', function (e) {
					var b = e.target.closest('[data-rename]'); if (!b) return;
					var n = prompt('Name for this site', b.dataset.n); if (!n || n.trim() === b.dataset.n) return;
					api('site', { method: 'POST', body: { site: b.dataset.rename, name: n.trim() } }).then(function () { location.reload(); }).catch(function (x) { toast(x.message || 'Could not rename'); });
				});
			});
			return head('Projects', 'Page views · updated ' + esc(fdm(j.at * 1000))) +
				'<div class="cbv-body-in"><div class="cbv-panel"><div class="cbv-scroll"><table class="cbv-tbl cbv-proj"><thead><tr><th>Project</th><th>Traffic <span class="mut">· ' + (j.rows[0] && j.rows[0].spark.length < 30 ? 'since ' + esc(dayLabel(j.first)) : '30 days') + '</span></th><th class="n">Today</th><th class="n">Yesterday</th><th class="n">This Month</th><th class="n" title="Since ' + esc(dayLabel(j.first)) + '">Total</th><th></th></tr></thead><tbody>' + rows.join('') +
				'<tr class="tot"><td class="pn">All sites</td><td class="sp"></td><td class="n" data-l="Today">' + nf(t.today) + '</td><td class="n" data-l="Yesterday">' + nf(t.yest) + '</td><td class="n" data-l="This month">' + nf(t.month) + '</td><td class="n" data-l="Total">' + nf(t.total) + '</td><td class="act"><a class="cbv-btn open" href="' + esc(href('summary', { site: 'all', f: '' })) + '">All sites →</a></td></tr></tbody></table></div></div>' +
				'<p class="mut cbv-foot">Total = since ' + esc(dayLabel(j.first)) + ', the day Chabad Stats was installed.' + (C.setup ? ' <a href="' + esc(C.setup) + '">Add or remove a site</a>' : '') + '</p></div>';
		});
	};

	function chartData(vs, d0, d1) {
		var hourly = d0 === d1, keys = [], idx = {};
		if (hourly) for (var h = 0; h < 24; h++) { keys.push(h); idx[h] = h; }
		else { for (var d = d0, i = 0; d <= d1 && i < 400; d = ymdAdd(d, 1), i++) { idx[d] = keys.length; keys.push(d); } }
		var pv = keys.map(function () { return 0; }), se = pv.slice(), vi = keys.map(function () { return {}; }), nv = keys.map(function () { return {}; });
		vs.forEach(function (v) {
			v.p.forEach(function (p) { var k = hourly ? hourOf(p[0]) : ymd(p[0]); if (idx[k] != null) pv[idx[k]]++; });
			var k = hourly ? hourOf(v.t0) : ymd(v.t0);
			if (idx[k] != null) { se[idx[k]]++; vi[idx[k]][v._vkey] = 1; if (v.nw) nv[idx[k]][v._vkey] = 1; }
		});
		var n = function (m) { return Object.keys(m).length; };
		return { hourly: hourly, labels: keys.map(function (k) { return hourly ? (k % 12 || 12) + (k < 12 ? 'am' : 'pm') : (keys.length > 10 ? String(+k.slice(8)) : wdLabel(k)); }), keys: keys, pv: pv, se: se, vi: vi.map(n), nv: nv.map(n), open: !hourly && d1 === today() && keys.length > 1 };
	}
	var SERIES = [['pv', 'Page Views', '#bccf35'], ['se', 'Sessions', '#55c0e4'], ['vi', 'Visitors', '#c2569a'], ['nv', 'New Visitors', '#f2b32c']];
	function fmtK(n) { return n >= 10000 ? Math.round(n / 1000) + 'K' : n >= 1000 ? (Math.round(n / 100) / 10) + 'K' : String(n); }
	function drawChart(canvas, cd) {
		chartjs().then(function () {
			if (!window.Chart || !canvas.isConnected) return;
			var dark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches && document.body.classList.contains('cbv-front');
			var grid = dark ? '#3a3b3f' : '#d5dbe3', tick = dark ? '#a8abaf' : '#555', hole = dark ? '#232427' : '#fff';
			var labels = { id: 'cbvLabels', afterDatasetsDraw: function (ch) { // the numbers above the points (page views, and sessions where there is room)
				if (cd.keys.length > 31) return;
				var c = ch.ctx; c.save(); c.font = '11px sans-serif'; c.fillStyle = tick; c.textAlign = 'center';
				[0, 1].forEach(function (di) {
					if (!ch.isDatasetVisible(di)) return;
					ch.getDatasetMeta(di).data.forEach(function (pt, i) {
						var val = ch.data.datasets[di].data[i];
						if (!val || (di === 1 && ch.isDatasetVisible(0) && Math.abs(pt.y - ch.getDatasetMeta(0).data[i].y) < 15)) return;
						c.fillText(val, pt.x, pt.y - 8);
					});
				});
				c.restore();
			} };
			var ch = new window.Chart(canvas, {
				type: 'line',
				data: { labels: cd.labels, datasets: SERIES.map(function (s) { return { label: s[1], data: cd[s[0]], borderColor: s[2], backgroundColor: s[2], pointBackgroundColor: hole, pointBorderColor: s[2], pointBorderWidth: 2, pointRadius: cd.keys.length > 45 ? 0 : 3.5, pointHoverRadius: 5, borderWidth: 2, cubicInterpolationMode: 'monotone',
					segment: { borderDash: function (c) { return cd.open && c.p1DataIndex === cd.keys.length - 1 ? [5, 4] : undefined; } } }; }) },
				options: { maintainAspectRatio: false, layout: { padding: { top: 18, right: 8 } }, interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: false }, tooltip: { backgroundColor: 'rgba(22,40,72,.94)', padding: 10, cornerRadius: 8, boxPadding: 4, usePointStyle: true,
						callbacks: { title: function (it) { var i = it[0].dataIndex; return cd.hourly ? it[0].label : wdLabel(cd.keys[i]) + (cd.open && i === cd.keys.length - 1 ? ' (so far)' : ''); } } } },
					scales: { x: { grid: { display: false }, ticks: { color: tick, maxRotation: 0, autoSkip: true } }, y: { beginAtZero: true, border: { display: false, dash: [4, 4] }, grid: { color: grid }, ticks: { color: tick, precision: 0, maxTicksLimit: 5 } } } },
				plugins: [labels]
			});
			$$('[data-ser]', canvas.closest('.cbv-card')).forEach(function (cb) { cb.addEventListener('change', function () { ch.setDatasetVisibility(+cb.dataset.ser, cb.checked); ch.update(); }); });
		}).catch(function () { canvas.parentNode.innerHTML = '<div class="cbv-empty">Chart could not load.</div>'; });
	}

	function kpiHtml(tv) {
		var now = Date.now(), on = tv.filter(function (v) { return now - v.t1 < 5 * 60000; }).length;
		var multi = tv.filter(function (v) { return v.n > 1; }), avg = multi.length ? multi.reduce(function (a, v) { return a + v._len; }, 0) / multi.length : 0;
		var tile = function (lab, val, sub, tip) { return '<div class="cbv-kpi"' + (tip ? ' title="' + esc(tip) + '"' : '') + '><small>' + lab + '</small><b>' + val + '</b>' + (sub ? '<em class="cbv-dl">' + sub + '</em>' : '') + '</div>'; };
		return '<div class="cbv-kpis"><a class="cbv-kpi now' + (on ? ' live' : '') + '" href="' + esc(href('realtime', {})) + '" title="Sessions active in the last 5 minutes. Click for Realtime."><small><i></i>Online now</small><b>' + nf(on) + '</b><em class="cbv-dl">last 5 min</em></a>' +
			tile('Page views', fmtK(pvOf(tv)), 'today', nf(pvOf(tv)) + ' page views today') + tile('Sessions', fmtK(tv.length), 'today') + tile('Visitors', fmtK(visitorsOf(tv)), nf(newOf(tv)) + ' new') +
			tile('Bounce rate', (tv.length ? Math.round(tv.filter(function (v) { return v.n <= 1; }).length / tv.length * 100) : 0) + '%', '', 'Sessions that saw one page only') +
			tile('Avg. visit', avg ? sdur(avg) : '–', '', 'Average length of sessions with more than one page') + '</div>';
	}
	var kpiTimer = null;
	VIEWS.summary = function () {
		var d = rangeDays();
		var cdays = (function () { var keep = st.r; st.r = st.cr; var x = rangeDays(); st.r = keep; return st.cr === 'custom' ? d : x; })();
		chartjs().catch(function () {}); // fetch the chart library while the numbers load
		if (cdays[0] < C.first && cdays[1] >= C.first) cdays[0] = C.first;
		return Promise.all([loadRange(), load({ site: st.site, from: today(), to: today() }), load({ site: st.site, from: cdays[0], to: cdays[1] }), savedGet('bots?site=' + st.site + '&from=' + d[0] + '&to=' + d[1]).catch(function () { return null; })]).then(function (r) {
			var all = r[0], vs = applyF(all.visits), tv = applyF(r[1].visits), cvs = applyF(r[2].visits), bots = r[3];
			CURV = vs;
			var cd = chartData(cvs, cdays[0], cdays[1]);
			var pv = pvOf(vs), se = vs.length;
			var tot = [pvOf(cvs), cvs.length, visitorsOf(cvs), newOf(cvs)];
			var totals = '<div class="cbv-totals">' + SERIES.map(function (s, i) { return '<label><span><input type="checkbox" data-ser="' + i + '" checked style="--c:' + s[2] + '"> ' + s[1] + '</span><b title="' + nf(tot[i]) + '">' + fmtK(tot[i]) + '</b></label>'; }).join('') + '</div>';
			var todayLine = 'Today so far';
			var pagesCard = tabsCard('Pages', [
				{ k: 'entry', n: 'Entry Pages', full: href('pages-entry'), html: topTable(count(vs, function (v) { return v._entry ? pkey(v, v._entry) : null; }), se, { h: 'Page', c: 'Sessions', limit: 10, fmt: pageFmt }) },
				{ k: 'top', n: 'Top Pages', full: href('pages-top'), html: topTable(count([].concat.apply([], vs.map(function (v) { return v.p.map(function (p) { return pkey(v, p); }); })), function (k) { return k; }), pv, { h: 'Page', c: 'Views', limit: 10, fmt: pageFmt }) },
				{ k: 'exit', n: 'Exit Pages', full: href('pages-exit'), html: topTable(count(vs, function (v) { return v._exit ? pkey(v, v._exit) : null; }), se, { h: 'Page', c: 'Sessions', limit: 10, fmt: pageFmt }) }]);
			var sysCard = tabsCard('System', [
				{ k: 'br', n: 'Browsers', html: topTable(count(vs, function (v) { return v.x && v.x.br ? v.x.br.replace(/ [\d.]+$/, '') : bname(v.b); }), se, { h: 'Browser', c: 'Sessions', limit: 5, gd: 'br' }) },
				{ k: 'pf', n: 'Platforms', html: topTable(count(vs, function (v) { return platform(v.dv); }), se, { h: 'Platform', c: 'Sessions', limit: 5, gd: 'pf' }) },
				{ k: 'sc', n: 'Screens', html: topTable(count(vs, function (v) { return v.sc; }), se, { h: 'Resolution', c: 'Sessions', limit: 5, gd: 'sc' }) },
				{ k: 'os', n: 'OS', html: topTable(count(vs, function (v) { return v.x && v.x.osv ? v.x.osv : v.os; }), se, { h: 'Operating system', c: 'Sessions', limit: 5, gd: 'os' }) },
				{ k: 'dv', n: 'Devices', html: topTable(count(vs, function (v) { return sys2(v); }), se, { h: 'Device', c: 'Sessions', limit: 5, gd: 'dv' }) }]);
			var srcCard = tabsCard('Traffic Sources', [
				{ k: 'src', n: 'Sources', full: href('tr-sources'), html: topTable(count(vs, function (v) { return CH[v._src.ch]; }), se, { h: 'Source', c: 'Sessions', gd: 'src' }) },
				{ k: 'utm', n: 'UTM', full: href('tr-utm'), html: topTable(count(vs, function (v) { var q = v._src.q; return q.utm_source || q.utm_campaign ? [q.utm_source || '(none)', q.utm_medium || '(none)', q.utm_campaign || '(none)'].join(' / ') : null; }), se, { h: 'Source / Medium / Campaign', c: 'Sessions', limit: 10, gd: 'utm3' }) },
				{ k: 'ref', n: 'Referrers', full: href('tr-referrers'), html: topTable(count(vs, function (v) { return v._src.ch !== 'direct' && v._src.d ? v._src.d : null; }), se, { h: 'Referrer', c: 'Sessions', limit: 10, gd: 'dom' }) },
				{ k: 'kw', n: 'Keywords', full: href('tr-keywords'), html: '<div data-gsc><div class="cbv-empty">Loading Google searches…</div></div>' }]);
			var locCard = tabsCard('Locations', [
				{ k: 'map', n: 'Map', html: '<div class="cbv-mapbox" data-mapbox></div>' },
				{ k: 'cc', n: 'Countries', html: topTable(count(vs, function (v) { return v.cc || null; }), se, { h: 'Country', c: 'Sessions', limit: 10, gd: 'cc', fmt: function (k) { return '<span class="cbv-flag">' + flag(k) + '</span>' + esc(cname(k)); } }) },
				{ k: 'rg', n: 'States / Regions', html: topTable(count(vs, function (v) { return v.rg ? rname(v.rg) + ', ' + v.cc : null; }), se, { h: 'Region', c: 'Sessions', limit: 10, gd: 'rg' }) },
				{ k: 'ct', n: 'Cities', html: topTable(count(vs, function (v) { return v.ct ? v.ct + (v.rg ? ', ' + rname(v.rg) : '') + ', ' + v.cc : null; }), se, { h: 'City', c: 'Sessions', limit: 10, gd: 'ct' }) },
				{ k: 'isp', n: 'ISPs', html: topTable(count(vs, function (v) { return v.x && v.x.isp ? v.x.isp : null; }), se, { h: 'ISP', c: 'Sessions', limit: 10, gd: 'isp', empty: 'No providers known for these visits.' }) }]);
			var exits = count(all.clicks.filter(function (c) { return c.ty === 'outbound'; }), function (c) { return c.u; });
			var dls = count(all.clicks.filter(function (c) { return c.ty === 'download'; }), function (c) { return c.u; });
			var ufmt = function (k) { return esc(k.replace(/^https?:\/\/(www\.)?/, '').replace(/^mailto:/, '✉ ').replace(/^tel:/, '☎ ')); };
			var exCard = '<section class="cbv-card"><header><h3>Exit Links</h3><a href="' + esc(href('exits')) + '">Activity ›</a></header><div class="inner">' + topTable(exits, exits.reduce(function (a, x) { return a + x[1]; }, 0), { h: 'Link', c: 'Clicks', limit: 8, fmt: ufmt, gd: 'ex', out: 1, empty: 'Clicks on links to other sites show here.' }) + '</div></section>';
			var dlCard = '<section class="cbv-card"><header><h3>Downloads</h3><a href="' + esc(href('downloads')) + '">Activity ›</a></header><div class="inner">' + topTable(dls, dls.reduce(function (a, x) { return a + x[1]; }, 0), { h: 'File', c: 'Clicks', limit: 8, fmt: ufmt, gd: 'dl', out: 1, empty: 'Clicks on PDFs, images and other files show here.' }) + '</div></section>';
			var conv = GOALS.map(function (g) { var n = vs.filter(function (v) { return v._conv.indexOf(g.id) >= 0; }).length; return [g.n, n]; });
			var gCard = '<section class="cbv-card"><header><h3>Conversions</h3><a href="' + esc(href('goals')) + '">Goals ›</a></header><div class="inner"><table class="cbv-tbl"><thead><tr><th>Goal</th><th class="n">Sessions</th><th class="n">Rate</th></tr></thead><tbody>' + conv.map(function (c) { return '<tr><td>' + esc(c[0]) + '</td><td class="n">' + nf(c[1]) + '</td><td class="n">' + pct(c[1], se) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
			var botLine = bots && bots.total ? '<p class="mut cbv-foot">' + ic('bot') + ' ' + nf(bots.total) + ' bot hits in this range (from our server logs) — about ' + pct(bots.total, bots.total + pv) + ' of all page loads. <a href="' + esc(href('bots')) + '">Bots ›</a></p>' : '';
			after(function (main) {
				drawChart($('#cbv-chart', main), cd);
				onExport(main, function () { csv('summary-' + st.site + '-' + cdays[0] + '-' + cdays[1], [[cd.hourly ? 'Hour' : 'Date', 'Page Views', 'Sessions', 'Visitors']].concat(cd.keys.map(function (k, i) { return [cd.hourly ? k + ':00' : k, cd.pv[i], cd.se[i], cd.vi[i]]; }))); });
				var mb = $('[data-mapbox]', main);
				if (mb && !mb.closest('[hidden]')) drawMap(mb, vs);
				var gb = $('[data-gsc]', main); // Keywords tab: the real Google searches (Search Console)
				if (gb) gscLoad().then(function (g) { if (gb.isConnected) gb.innerHTML = g.ok ? gscTable(g.q, 'Google search', null, 10) : topTable(count(vs, function (v) { return v._src.kw || null; }), se, { h: 'Keyword', c: 'Sessions', limit: 10, empty: esc(g.why || 'No search words in this range.') }); });
				clearInterval(kpiTimer); // the tiles alone refresh every minute; the rest of the page stays still
				kpiTimer = setInterval(function () {
					var box = $('.cbv-kpis', main), site = st.site;
					if (st.view !== 'summary' || !box || !box.isConnected) { clearInterval(kpiTimer); return; }
					if (document.hidden) return;
					load({ site: site, from: today(), to: today() }).then(function (t2) { if (box.isConnected && st.site === site) box.outerHTML = kpiHtml(applyF(t2.visits)); }).catch(function () {});
				}, 60000);
			});
			var crs = '<label class="cbv-fsel">' + ic('cal') + '<select data-crange aria-label="Chart range">' + [['7d', 'Last 7 Days'], ['30d', 'Last 30 Days'], ['month', 'This Month'], ['lastmonth', 'Last Month']].map(function (x) { return '<option value="' + x[0] + '"' + (st.cr === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>';
			return head('', todayLine, filtersBtn() + (st.r === 'custom' ? rangeSel() : '')) +
				'<div class="cbv-body-in">' + kpiHtml(tv) + '<section class="cbv-card cbv-chartcard"><div class="inner"><div class="cbv-chartbox"><canvas id="cbv-chart"></canvas></div>' + totals + '</div><footer>' + crs + '<span class="auto">' + ic('filt') + '<b>Auto</b> (' + (cd.hourly ? 'Hourly' : 'Daily') + ')</span><button class="cbv-flink" data-export="x">' + ic('csv') + 'CSV</button></footer></section>' +
				'<div class="cbv-grid2">' + pagesCard + srcCard + sysCard + locCard + exCard + dlCard + gCard + '</div>' + botLine + '</div>';
		});
	};

	/* ---------- map ---------- */
	var geoCache = {};
	function drawMap(box, vs) {
		if (!box || box.dataset.done) return;
		box.dataset.done = 1;
		var counts = {};
		vs.forEach(function (v) { if (!v.cc) return; var k = v.cc + '|' + (v.rg || '') + '|' + (v.ct || ''); counts[k] = (counts[k] || 0) + 1; });
		var keys = Object.keys(counts);
		var need = keys.filter(function (k) { return !(k in geoCache); });
		var p = need.length ? api('geo', { method: 'POST', body: { places: need } }).then(function (j) { need.forEach(function (k) { geoCache[k] = j.pos[k] || null; }); }) : Promise.resolve();
		Promise.all([p, leaflet()]).then(function () {
			if (!box.isConnected || !window.L) return;
			var L = window.L;
			var map = L.map(box, { scrollWheelZoom: false, worldCopyJump: true }).setView([30, -40], 2);
			L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
			var pts = [];
			keys.forEach(function (k) {
				var pos = geoCache[k];
				if (!pos) return;
				var n = counts[k], s = k.split('|');
				L.circleMarker(pos, { radius: Math.min(26, 5 + Math.sqrt(n) * 3), color: '#2e6fd0', weight: 1.5, fillColor: '#2e6fd0', fillOpacity: .35 }).addTo(map)
					.bindPopup('<b>' + esc([s[2], rname(s[1]), cname(s[0])].filter(Boolean).join(', ')) + '</b><br>' + n + ' session' + (n > 1 ? 's' : ''));
				pts.push(pos);
			});
			if (pts.length === 1) map.setView(pts[0], 9);
			else if (pts.length) map.fitBounds(pts, { padding: [24, 24], maxZoom: 9 });
			setTimeout(function () { map.invalidateSize(); }, 200);
		}).catch(function () { box.innerHTML = '<div class="cbv-empty">The map could not load.</div>'; });
	}

	/* ---------- Pages group ---------- */
	function rangeView(title, help, build) {
		return function () {
			return loadRange().then(function (all) {
				var vs = applyF(all.visits);
				CURV = vs;
				vs.forEach(function (v) { VIS[v.id] = v; });
				var r = build(vs, all);
				after(function (main) { onExport(main, function () { csv(st.view + '-' + st.site + '-' + rangeDays().join('-'), r.csv); }); if (r.after) r.after(main); });
				return head(title, esc(rangeLabel()) + ' · ' + nf(vs.length) + ' sessions', rangeSel() + filtersBtn() + exportBtn(), help) +
					'<div class="cbv-body-in"><div class="cbv-panel pad">' + r.html + '</div></div>';
			});
		};
	}
	function fullTable(heads, rows, opt) {
		opt = opt || {};
		if (!rows.length) return '<div class="cbv-empty">' + (opt.empty || 'Nothing in this range.') + '</div>';
		return '<div class="cbv-scroll"><table class="cbv-tbl' + (opt.resp ? ' resp' : '') + '"><thead><tr>' + heads.map(function (h, i) { return '<th' + (i && opt.num !== false ? ' class="n"' : '') + '>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
			rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td' + (i && opt.num !== false ? ' class="n"' : '') + ' data-l="' + esc(heads[i]) + '">' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
	}
	VIEWS['pages-top'] = rangeView('Top Pages', 'Every page view in the range. Click a page to see its numbers and everyone who went on it. <b>Avg. time</b> = time until the next page in the same session (the last page of a session has no time).', function (vs) {
		var m = {};
		vs.forEach(function (v) { v.p.forEach(function (p, i) { var k = pkey(v, p); var o = m[k] = m[k] || { n: 0, t: 0, tn: 0, vis: {} }; o.n++; o.vis[v._vkey] = 1; if (v.p[i + 1]) { o.t += v.p[i + 1][0] - p[0]; o.tn++; } }); });
		var rows = Object.keys(m).map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1].n - a[1].n; });
		var tot = pvOf(vs);
		return { html: fullTable(['Page', 'Views', '%', 'Visitors', 'Avg. time'], rows.map(function (r) { return [pageFmt(r[0]), nf(r[1].n), pct(r[1].n, tot), nf(Object.keys(r[1].vis).length), r[1].tn ? sdur(r[1].t / r[1].tn) : '–']; })),
			csv: [['Title', 'URL', 'Views', 'Visitors', 'Avg seconds']].concat(rows.map(function (r) { var s = [r[0], PT[r[0]] || '']; return [s[1], s[0], r[1].n, Object.keys(r[1].vis).length, r[1].tn ? Math.round(r[1].t / r[1].tn / 1000) : '']; })) };
	});
	function entryExit(which) {
		return function (vs) {
			var m = {};
			vs.forEach(function (v) { var p = which === 'entry' ? v._entry : v._exit; if (!p) return; var k = pkey(v, p); var o = m[k] = m[k] || { n: 0, b: 0 }; o.n++; if (v.n === 1) o.b++; });
			var rows = Object.keys(m).map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1].n - a[1].n; });
			return { html: fullTable(['Page', 'Sessions', '%', which === 'entry' ? 'Bounce rate' : 'Single-page'], rows.map(function (r) { return [pageFmt(r[0]), nf(r[1].n), pct(r[1].n, vs.length), pct(r[1].b, r[1].n)]; })),
				csv: [['Title', 'URL', 'Sessions', 'Single page sessions']].concat(rows.map(function (r) { var s = [r[0], PT[r[0]] || '']; return [s[1], s[0], r[1].n, r[1].b]; })) };
		};
	}
	VIEWS['pages-entry'] = rangeView('Entry Pages', 'The first page of each session (landing page).', entryExit('entry'));
	VIEWS['pages-exit'] = rangeView('Exit Pages', 'The last page people saw before leaving.', entryExit('exit'));
	VIEWS['pages-titles'] = rangeView('Page Titles', '', function (vs) {
		var rows = count([].concat.apply([], vs.map(function (v) { return v.p.map(function (p) { return p[3] || '(no title)'; }); })), function (k) { return k; });
		return { html: '<div class="cbv-narrow">' + topTable(rows, pvOf(vs), { h: 'Title', c: 'Views', gd: 'title' }) + '</div>', csv: [['Title', 'Views']].concat(rows) };
	});
	VIEWS.landing = rangeView('Landing Page Analysis', 'For each page people arrived on: how many sessions, how many left after that one page (<b>bounce</b>), how long they stayed, and how many converted (see Goals).', function (vs) {
		var m = {};
		vs.forEach(function (v) {
			if (!v._entry) return;
			var k = pkey(v, v._entry); var o = m[k] = m[k] || { n: 0, b: 0, len: 0, pv: 0, src: {}, conv: 0 };
			o.n++; if (v.n === 1) o.b++; o.len += v._len; o.pv += v.n; o.src[CH[v._src.ch]] = (o.src[CH[v._src.ch]] || 0) + 1; if (v._conv.length) o.conv++;
		});
		var rows = Object.keys(m).map(function (k) { var o = m[k]; var top = Object.keys(o.src).sort(function (a, b) { return o.src[b] - o.src[a]; }).slice(0, 2); return [k, o, top]; }).sort(function (a, b) { return b[1].n - a[1].n; });
		return { html: fullTable(['Landing page', 'Sessions', 'Bounce', 'Avg. length', 'Pages / session', 'Top sources', 'Conversions', 'Conv. rate'], rows.map(function (r) { var o = r[1]; return [pageFmt(r[0]), nf(o.n), pct(o.b, o.n), sdur(o.len / o.n), (o.pv / o.n).toFixed(1), esc(r[2].join(', ')), nf(o.conv), pct(o.conv, o.n)]; })),
			csv: [['Title', 'URL', 'Sessions', 'Bounces', 'Avg seconds', 'Pages per session', 'Top sources', 'Conversions']].concat(rows.map(function (r) { var s = [r[0], PT[r[0]] || ''], o = r[1]; return [s[1], s[0], o.n, o.b, Math.round(o.len / o.n / 1000), (o.pv / o.n).toFixed(2), r[2].join('; '), o.conv]; })) };
	});

	function pgBar() {
		var pages = Math.max(1, Math.ceil((PGTOTAL || 0) / st.pp)), pg = Math.min(st.pg, pages);
		return '<div class="cbv-actbar"><span class="pg"><button data-pg="' + (pg - 1) + '"' + (pg <= 1 ? ' disabled' : '') + ' aria-label="Newer">‹</button><i><span class="w">Page </span><b>' + pg + '</b> <span class="w">of</span><span class="s">/</span> <b>' + pages + '</b></i><button data-pg="' + (pg + 1) + '"' + (pg >= pages ? ' disabled' : '') + ' aria-label="Older">›</button></span><span class="sp"></span>' + ppSel() + '</div>';
	}
	function dTile(lab, val, sub, tip) { return '<div class="cbv-kpi"' + (tip ? ' title="' + esc(tip) + '"' : '') + '><small>' + lab + '</small><b>' + val + '</b>' + (sub ? '<em class="cbv-dl">' + sub + '</em>' : '') + '</div>'; }
	function dCard(title, html) { return '<section class="cbv-card"><header><h3>' + esc(title) + '</h3></header><div class="inner">' + html + '</div></section>'; }
	function dFrom(title, hits, more) { // rows here narrow the screen (a filter), they do not leave it
		var se = hits.length;
		return tabsCard(title, [
			{ k: 'src', n: 'Sources', html: topTable(count(hits, function (v) { return CH[v._src.ch]; }), se, { h: 'Source', c: 'Sessions', limit: 10, rf: RF.src }) },
			{ k: 'ref', n: 'Referring sites', html: topTable(count(hits, function (v) { return v._src.d || null; }), se, { h: 'Domain', c: 'Sessions', limit: 10, rf: RF.ref, empty: 'No referring sites in this range.' }) }].concat(more || []));
	}
	function dWho(hits) {
		var se = hits.length;
		return tabsCard('Who', [
			{ k: 'cc', n: 'Countries', html: topTable(count(hits, function (v) { return v.cc || null; }), se, { h: 'Country', c: 'Sessions', limit: 10, rf: RF.cc, fmt: function (k) { return '<span class="cbv-flag">' + flag(k) + '</span>' + esc(cname(k)); } }) },
			{ k: 'ct', n: 'Cities', html: topTable(count(hits, function (v) { return v.ct ? v.ct + (v.rg ? ', ' + rname(v.rg) : '') + ', ' + v.cc : null; }), se, { h: 'City', c: 'Sessions', limit: 10, rf: RF.first }) },
			{ k: 'dv', n: 'Devices', html: topTable(count(hits, function (v) { return platform(v.dv); }), se, { h: 'Device', c: 'Sessions', limit: 5 }) },
			{ k: 'nw', n: 'New / Returning', html: topTable(count(hits, function (v) { return v.nw ? 'New visitor' : 'Returning visitor'; }), se, { h: 'Visitor', c: 'Sessions' }) }]);
	}
	function dDays(title, days, total, c) { return dCard(title, topTable(Object.keys(days).sort().reverse().map(function (d) { return [d, days[d]]; }), total, { h: 'Day', c: c, limit: 31, fmt: function (d) { return esc(wdLabel(d)); } })); }
	function dList(title, hits, extra) {
		PGTOTAL = hits.length;
		return '<div class="cbv-panel cbv-pgwho"><h3 class="cbv-h">' + title + ' <span class="mut">· ' + nf(hits.length) + ' session' + (hits.length === 1 ? '' : 's') + ' · newest first · click one for all of that visitor’s visits</span></h3>' +
			'<div class="cbv-vlist">' + pageSlice(hits).map(function (v) { return vcard(v, extra ? extra(v) : ''); }).join('') + '</div></div>';
	}
	var DCSV = ['Site', 'Label', 'Pages in session', 'Exit Time', 'Session Length (s)', 'Browser / OS', 'Device', 'Total Sessions', 'Location', 'ISP', 'IP', 'Referrer', 'Source', 'Entry Page', 'Exit Page', 'New'];
	function dCsv(v) { return [v.s, v._lbl, v.n, fdt(v.t1), v.n > 1 ? Math.round(v._len / 1000) : '', sys1(v), sys2(v), v.tv, v._place, v.x ? v.x.isp : '', v.x ? v.x.ip : '', v._ref, CH[v._src.ch], v._entry ? purl(v, v._entry) : '', v._exit ? purl(v, v._exit) : '', v.nw ? 'yes' : '']; }
	function dHead(title, sub, tools) { return head(title, sub, tools).replace('<h1>', '<h1 class="cbv-pgt">'); }
	function dOut(u, short) { return link(u, short.length > 90 ? short.slice(0, 88) + '…' : short); }
	function sesN(n) { return nf(n) + ' session' + (n === 1 ? '' : 's'); }

	VIEWS.page = function () {
		var pu = st.q.pu || '';
		return loadRange().then(function (all) {
			LABELS = all.labels || {};
			var vs = applyF(all.visits), hits = [], m = { n: 0, t: 0, tn: 0, ent: 0, ex: 0 }, before = {}, next = {}, days = {};
			vs.forEach(function (v) {
				var mine = null;
				v.p.forEach(function (p, i) {
					if (pkey(v, p) !== pu) return;
					mine = mine || { n: 0, t: 0, tn: 0, at: p[0] };
					mine.n++; m.n++;
					var nx = v.p[i + 1], pv = v.p[i - 1], nk = nx ? pkey(v, nx) : '-', pk = pv ? pkey(v, pv) : '-';
					if (nx) { mine.t += nx[0] - p[0]; mine.tn++; m.t += nx[0] - p[0]; m.tn++; }
					if (nk !== pu) next[nk] = (next[nk] || 0) + 1; // the same page again (a reload) is not "next"
					if (pk !== pu) before[pk] = (before[pk] || 0) + 1;
					var d = ymd(p[0]); days[d] = (days[d] || 0) + 1;
				});
				if (!mine) return;
				v._pg = mine; hits.push(v); VIS[v.id] = v;
				if (v._entry && pkey(v, v._entry) === pu) m.ent++;
				if (v._exit && pkey(v, v._exit) === pu) m.ex++;
			});
			CURV = hits;
			var short = pu.replace(/^https:\/\/(www\.)?/, ''), title = PT[pu] || short || 'Page';
			var back = '<a href="' + esc(href('pages-top', { pu: '', pg: 1 })) + '">‹ Top Pages</a>';
			var sk = '', path = '';
			try { var U = new URL(pu); path = U.pathname; C.sites.forEach(function (x) { if (x.host === U.host) sk = x.k; }); } catch (e) {}
			var heat = sk ? '<a class="cbv-btn" href="' + esc(href('heatmaps', { site: sk, hp: path, pg: 1, f: '' })) + '">' + ic('heat') + 'Heatmap</a>' : '';
			var hd = function (sub, tools) { return dHead(title, back + ' · ' + dOut(pu, short) + ' · ' + sub, tools); };
			if (!pu || !hits.length) return hd(esc(rangeLabel()), rangeSel() + filtersBtn()) + '<div class="cbv-body-in"><div class="cbv-empty">' + (pu ? 'Nobody went on this page in this range' + (st.f.length ? ' with these filters' : '') + '. Try a longer range.' : 'Pick a page from Top Pages.') + '</div></div>';
			var tiles = '<div class="cbv-kpis">' + dTile('Views', fmtK(m.n), '', nf(m.n) + ' views of this page') + dTile('Visitors', fmtK(visitorsOf(hits)), nf(newOf(hits)) + ' new') + dTile('Sessions', fmtK(hits.length)) +
				dTile('Started here', fmtK(m.ent), pct(m.ent, hits.length), 'Sessions whose first page was this one') + dTile('Left from here', fmtK(m.ex), pct(m.ex, hits.length), 'Sessions whose last page was this one') +
				dTile('Avg. time on it', m.tn ? sdur(m.t / m.tn) : '–', '', 'Time until the next page in the same session (the last page of a session has no time)') + '</div>';
			var rowsOf = function (o) { return Object.keys(o).map(function (k) { return [k, o[k]]; }).sort(function (a, b) { return b[1] - a[1]; }); };
			var pf = function (none) { return function (k) { return k === '-' ? '<span class="mut">' + none + '</span>' : pageFmt(k); }; };
			var fromCard = dFrom('How they got to it', hits, [{ k: 'bef', n: 'Page before', html: topTable(rowsOf(before), m.n, { h: 'Page before this one', c: 'Views', limit: 10, fmt: pf('(none – the visit started here)') }) }]);
			var nextCard = dCard('Where they went next', topTable(rowsOf(next), m.n, { h: 'Next page', c: 'Views', limit: 10, fmt: pf('(none – the visit ended here)') }));
			var extra = function (v) { var g = v._pg; return '<dt>This page:</dt><dd><b>' + esc(fds(g.at)) + '</b>' + (g.n > 1 ? ' · ' + g.n + ' views' : '') + (g.tn ? ' · ' + esc(sdur(g.t / g.tn)) + ' on it' : '') + '</dd>'; };
			after(function (main) {
				onExport(main, function () {
					csv('page-' + st.site + '-' + rangeDays().join('-'), [['Page', pu], [], ['Saw this page at', 'Views of this page', 'Avg seconds on this page'].concat(DCSV)].concat(hits.map(function (v) { var g = v._pg; return [fdt(g.at), g.n, g.tn ? Math.round(g.t / g.tn / 1000) : ''].concat(dCsv(v)); })));
				});
			});
			return hd(esc(rangeLabel()) + ' · ' + sesN(hits.length), rangeSel() + filtersBtn() + heat + exportBtn()) +
				'<div class="cbv-body-in">' + tiles + '<div class="cbv-grid2 cbv-pgcards">' + fromCard + nextCard + dWho(hits) + dDays('Views by day', days, m.n, 'Views') + '</div>' +
				dList('Everyone who went on this page', hits, extra) + '</div>' + pgBar();
		});
	};

	/* one row of a report (a source, a referring site, a country, a campaign, a browser…): everyone in it */
	VIEWS.group = function () {
		var gd = st.q.gd || '', gv = st.q.gv || '', D = DIM[gd];
		return loadRange().then(function (all) {
			LABELS = all.labels || {};
			var vs = applyF(all.visits);
			var hits = D ? vs.filter(function (v) { var x = D.get(v); return Array.isArray(x) ? x.indexOf(gv) >= 0 : x === gv; }) : [];
			hits.forEach(function (v) { VIS[v.id] = v; });
			CURV = hits;
			var title = D ? (D.fmt ? D.fmt(gv) : gv) : 'Visitors', se = hits.length;
			var sub = '<a href="#" data-back>‹ Back</a> · ' + (D ? esc(D.n) : '') + (safeUrl(gv) ? ' · ' + dOut(gv, 'open the link') : '') + ' · ' + esc(rangeLabel());
			if (!se) return dHead(title, sub, rangeSel() + filtersBtn()) + '<div class="cbv-body-in"><div class="cbv-empty">' + (D ? 'Nobody here in this range' + (st.f.length ? ' with these filters' : '') + '. Try a longer range.' : 'Pick a row from one of the reports.') + '</div></div>';
			var pv = pvOf(hits), multi = hits.filter(function (v) { return v.n > 1; }), avg = multi.length ? multi.reduce(function (a, v) { return a + v._len; }, 0) / multi.length : 0, days = {};
			hits.forEach(function (v) { var d = ymd(v.t0); days[d] = (days[d] || 0) + 1; });
			var tiles = '<div class="cbv-kpis">' + dTile('Sessions', fmtK(se)) + dTile('Visitors', fmtK(visitorsOf(hits)), nf(newOf(hits)) + ' new') + dTile('Page views', fmtK(pv), '', nf(pv) + ' page views') +
				dTile('Pages / session', (pv / se).toFixed(1)) + dTile('Bounce rate', Math.round(hits.filter(function (v) { return v.n <= 1; }).length / se * 100) + '%', '', 'Sessions that saw one page only') +
				dTile('Avg. visit', avg ? sdur(avg) : '–', '', 'Average length of sessions with more than one page') + '</div>';
			var pagesCard = tabsCard('Pages they saw', [
				{ k: 'top', n: 'All pages', html: topTable(count([].concat.apply([], hits.map(function (v) { return v.p.map(function (p) { return pkey(v, p); }); })), function (k) { return k; }), pv, { h: 'Page', c: 'Views', limit: 10, fmt: pageFmt }) },
				{ k: 'entry', n: 'Entry pages', html: topTable(count(hits, function (v) { return v._entry ? pkey(v, v._entry) : null; }), se, { h: 'Page', c: 'Sessions', limit: 10, fmt: pageFmt }) },
				{ k: 'exit', n: 'Exit pages', html: topTable(count(hits, function (v) { return v._exit ? pkey(v, v._exit) : null; }), se, { h: 'Page', c: 'Sessions', limit: 10, fmt: pageFmt }) }]);
			// a row that is itself a source: "how they came" would be one line, so show what they used instead
			var sysCard = tabsCard('What they used', [
				{ k: 'br', n: 'Browsers', html: topTable(count(hits, DIM.br.get), se, { h: 'Browser', c: 'Sessions', limit: 10 }) },
				{ k: 'os', n: 'OS', html: topTable(count(hits, DIM.os.get), se, { h: 'Operating system', c: 'Sessions', limit: 10 }) },
				{ k: 'sc', n: 'Screens', html: topTable(count(hits, DIM.sc.get), se, { h: 'Resolution', c: 'Sessions', limit: 10 }) },
				{ k: 'isp', n: 'ISPs', html: topTable(count(hits, DIM.isp.get), se, { h: 'ISP', c: 'Sessions', limit: 10, empty: 'No providers known for these visits.' }) }]);
			after(function (main) { onExport(main, function () { csv('visitors-' + st.site + '-' + rangeDays().join('-'), [[D.n, gv], [], DCSV].concat(hits.map(dCsv))); }); });
			return dHead(title, sub + ' · ' + sesN(se), rangeSel() + filtersBtn() + exportBtn()) +
				'<div class="cbv-body-in">' + tiles + '<div class="cbv-grid2 cbv-pgcards">' + pagesCard + (/^(src|via|dom|ref)$/.test(gd) ? sysCard : dFrom('How they came', hits)) + dWho(hits) + dDays('Sessions by day', days, se, 'Sessions') + '</div>' +
				dList('Everyone in it', hits) + '</div>' + pgBar();
		});
	};

	/* ---------- Traffic Sources ---------- */
	function srcView(title, help, keyFn, h, empty, gd, gk) {
		return rangeView(title, help, function (vs) {
			var rows = count(vs, keyFn);
			return { html: '<div class="cbv-narrow">' + topTable(rows, vs.length, { h: h, c: 'Sessions', empty: empty, gd: gd, gk: gk }) + '</div>', csv: [[h, 'Sessions']].concat(rows) };
		});
	}
	VIEWS['tr-sources'] = rangeView('Traffic Sources', '<b>Direct</b> = typed in / bookmark / app with no referrer. <b>Organic Search</b> = Google, Bing… <b>AI Chatbot</b> = ChatGPT, Perplexity, Claude, Gemini, Copilot. <b>Organic Social</b> = Facebook, Instagram… (incl. Facebook links with fbclid but no ad tags). <b>Paid</b> = Google Ads (gclid / gad_source), Microsoft Ads, utm_medium cpc/paid, Meta ads with UTM tags. <b>Email</b> = utm_medium=email or a webmail referrer (Chabad Mail links pass no marker, so they count as Direct).', function (vs) {
		var rows = count(vs, function (v) { return CH[v._src.ch]; });
		var by = {};
		vs.forEach(function (v) { var k = CH[v._src.ch]; by[k] = by[k] || {}; var n = v._src.name || '(none)'; by[k][n] = (by[k][n] || 0) + 1; });
		var html = '<div class="cbv-cols"><section>' + topTable(rows, vs.length, { h: 'Source', c: 'Sessions', gd: 'src' }) + '</section>' + rows.map(function (r) {
			var sub = Object.keys(by[r[0]]).map(function (k) { return [k, by[r[0]][k]]; }).sort(function (a, b) { return b[1] - a[1]; });
			return r[0] === 'Direct' ? '' : '<section><h3 class="cbv-h">' + esc(r[0]) + '</h3>' + topTable(sub, r[1], { h: 'Name', c: 'Sessions', limit: 15, gd: 'via', gk: function (k) { return r[0] + ' · ' + k; } }) + '</section>';
		}).join('') + '</div>';
		return { html: html, csv: [['Source', 'Name', 'Sessions']].concat([].concat.apply([], rows.map(function (r) { return Object.keys(by[r[0]]).map(function (k) { return [r[0], k, by[r[0]][k]]; }); }))) };
	});
	VIEWS['tr-referrers'] = rangeView('Referrers', 'Websites that sent visitors (first referrer of each session).', function (vs) {
		var rows = count(vs, function (v) { return v._ref || null; });
		var doms = count(vs, function (v) { return v._src.d || null; });
		return { html: '<div class="cbv-cols"><section><h3 class="cbv-h">By site</h3>' + topTable(doms, vs.length, { h: 'Domain', c: 'Sessions', gd: 'dom' }) + '</section><section><h3 class="cbv-h">Full referring URLs</h3>' + topTable(rows, vs.length, { h: 'Referring URL', c: 'Sessions', gd: 'ref', out: 1, fmt: function (k) { return esc(k.replace(/^https?:\/\/(www\.)?/, '')); } }) + '</section></div>',
			csv: [['Referring URL', 'Sessions']].concat(rows) };
	});
	VIEWS['tr-search'] = srcView('Search Engines', '', function (v) { return v._src.ch === 'search' ? v._src.name : null; }, 'Search engine', 'No search-engine visits in this range.', 'via', function (k) { return CH.search + ' · ' + k; });
	VIEWS['tr-social'] = srcView('Social', '', function (v) { return v._src.ch === 'social' ? v._src.name : null; }, 'Network', 'No social visits in this range.', 'via', function (k) { return CH.social + ' · ' + k; });
	VIEWS['tr-ai'] = srcView('AI Chatbots', 'Visits that came from an AI assistant’s answer.', function (v) { return v._src.ch === 'ai' ? v._src.name : null; }, 'Assistant', 'No AI chatbot visits in this range.', 'via', function (k) { return CH.ai + ' · ' + k; });
	VIEWS['tr-keywords'] = srcView('Keywords', 'Google and most engines no longer pass search words. What shows here comes from Bing/DuckDuckGo/Yahoo referrers that still pass them, or utm_term on ad links.', function (v) { return v._src.kw || null; }, 'Keyword', 'No search words in this range — that is normal (Google hides them).', 'kw');
	VIEWS['tr-utm'] = rangeView('UTM Campaigns', 'Links tagged with utm_source / utm_medium / utm_campaign, and Google Ads campaigns (gad_campaignid).', function (vs) {
		var camp = count(vs, function (v) { var q = v._src.q; return q.utm_campaign || (q.gad_campaignid ? 'Google Ads #' + q.gad_campaignid : null); });
		var srcm = count(vs, function (v) { var q = v._src.q; return q.utm_source || q.utm_medium ? (q.utm_source || '(none)') + ' / ' + (q.utm_medium || '(none)') : null; });
		var cont = count(vs, function (v) { return v._src.q.utm_content || null; });
		return { html: '<div class="cbv-cols"><section><h3 class="cbv-h">Campaigns</h3>' + topTable(camp, vs.length, { h: 'Campaign', c: 'Sessions', gd: 'camp' }) + '</section><section><h3 class="cbv-h">Source / Medium</h3>' + topTable(srcm, vs.length, { h: 'Source / Medium', c: 'Sessions', gd: 'sm' }) + '</section><section><h3 class="cbv-h">Content</h3>' + topTable(cont, vs.length, { h: 'utm_content', c: 'Sessions', gd: 'cont' }) + '</section></div>',
			csv: [['Campaign', 'Sessions']].concat(camp) };
	});
	VIEWS.paid = rangeView('Paid Traffic', 'Sessions from ads: Google Ads (gclid / gad_source / gbraid / wbraid), Microsoft Ads (msclkid), utm_medium cpc/ppc/paid, and Meta ads with UTM tags.', function (vs) {
		var paid = vs.filter(function (v) { return v._src.ch === 'paid'; });
		var conv = paid.filter(function (v) { return v._conv.length; }).length;
		var camp = function (v) { var q = v._src.q; return q.utm_campaign || (q.gad_campaignid ? 'Google Ads #' + q.gad_campaignid : v._src.name); };
		var sec = function (t, rows) { return '<section><h3 class="cbv-h">' + t + '</h3>' + rows + '</section>'; };
		var byC = {};
		paid.forEach(function (v) { var k = camp(v); var o = byC[k] = byC[k] || { n: 0, c: 0, b: 0 }; o.n++; if (v._conv.length) o.c++; if (v.n === 1) o.b++; });
		var crow = Object.keys(byC).map(function (k) { return [k, byC[k]]; }).sort(function (a, b) { return b[1].n - a[1].n; });
		return { html: '<div class="cbv-tiles">' + [['Paid sessions', nf(paid.length)], ['Share of all', pct(paid.length, vs.length)], ['Conversions', nf(conv)], ['Conv. rate', pct(conv, paid.length)]].map(function (x) { return '<div class="cbv-tile"><small>' + x[0] + '</small><b>' + x[1] + '</b></div>'; }).join('') + '</div><div class="cbv-cols" style="margin-top:12px">' +
			sec('By campaign', fullTable(['Campaign', 'Sessions', 'Bounce', 'Conversions'], crow.map(function (r) { return [glink('pcamp', r[0], esc(r[0])), nf(r[1].n), pct(r[1].b, r[1].n), nf(r[1].c)]; }), { empty: 'No ad clicks in this range.' })) +
			sec('By network', topTable(count(paid, function (v) { return v._src.name; }), paid.length, { h: 'Network', c: 'Sessions', gd: 'via', gk: function (k) { return CH.paid + ' · ' + k; } })) +
			sec('By keyword (utm_term)', topTable(count(paid, function (v) { return v._src.q.utm_term || null; }), paid.length, { h: 'Keyword', c: 'Sessions', gd: 'term', empty: 'Google Ads does not pass the keyword unless the ad link has utm_term={keyword}.' })) +
			sec('By landing page', topTable(count(paid, function (v) { return v._entry ? pkey(v, v._entry) : null; }), paid.length, { h: 'Page', c: 'Sessions', fmt: pageFmt })) +
			sec('By device', topTable(count(paid, function (v) { return platform(v.dv); }), paid.length, { h: 'Device', c: 'Sessions' })) + '</div>',
			csv: [['Campaign', 'Sessions', 'Bounces', 'Conversions']].concat(crow.map(function (r) { return [r[0], r[1].n, r[1].b, r[1].c]; })) };
	});

	/* ---------- Goals ---------- */
	VIEWS.goals = rangeView('Goals & Conversions', 'A session “converts” when it reaches a goal: a page whose address contains a text, or an event (donation, form, download, outbound). Edit goals under Alerts, Reports & API. Donations are recorded by our server when GiveWP completes a gift.', function (vs) {
		var rows = GOALS.map(function (g) { var hit = vs.filter(function (v) { return v._conv.indexOf(g.id) >= 0; }); return [g, hit]; });
		var html = fullTable(['Goal', 'Matches', 'Conversions', 'Rate'], rows.map(function (r) { return [r[1].length ? glink('goal', r[0].id, esc(r[0].n)) : esc(r[0].n), esc((r[0].t === 'event' ? 'event = ' : 'page contains ') + r[0].m), nf(r[1].length), pct(r[1].length, vs.length)]; }), { num: true });
		rows.forEach(function (r) {
			if (!r[1].length) return;
			var src = {}, lp = {}, day = {};
			r[1].forEach(function (v) { var s = CH[v._src.ch]; src[s] = (src[s] || 0) + 1; var k = v._entry ? pkey(v, v._entry) : ''; if (k) lp[k] = (lp[k] || 0) + 1; var d = ymd(v.t0); day[d] = (day[d] || 0) + 1; });
			var allBy = count(vs, function (v) { return CH[v._src.ch]; }), allM = {};
			allBy.forEach(function (x) { allM[x[0]] = x[1]; });
			html += '<h3 class="cbv-h">' + esc(r[0].n) + '</h3><div class="cbv-grid2" style="margin-top:0">' +
				'<div>' + fullTable(['Source', 'Conversions', 'Rate'], Object.keys(src).sort(function (a, b) { return src[b] - src[a]; }).map(function (k) { return [esc(k), nf(src[k]), pct(src[k], allM[k])]; })) + '</div>' +
				'<div>' + fullTable(['Landing page', 'Conversions'], Object.keys(lp).sort(function (a, b) { return lp[b] - lp[a]; }).slice(0, 10).map(function (k) { return [pageFmt(k), nf(lp[k])]; })) + '</div></div>' +
				fullTable(['Day', 'Conversions'], Object.keys(day).sort().map(function (k) { return [esc(wdLabel(k)), nf(day[k])]; }));
		});
		return { html: html, csv: [['Goal', 'Conversions', 'Sessions']].concat(rows.map(function (r) { return [r[0].n, r[1].length, vs.length]; })) };
	});

	/* ---------- Heatmaps ---------- */
	/* ---------- heatmaps, drawn here (the page itself in a frame, clicks or scroll depth painted over it) ---------- */
	function med(a) { if (!a.length) return 0; a = a.slice().sort(function (x, y) { return x - y; }); return a[Math.floor(a.length / 2)]; }
	VIEWS.heatmaps = function () {
		if (st.site === 'all') {
			return Promise.resolve(head('Heatmaps', 'Pick a site') + '<div class="cbv-body-in"><div class="cbv-panel pad">' + C.sites.map(function (x) { return '<a class="cbv-btn open" style="margin:4px 6px 4px 0" href="' + esc(href('heatmaps', { site: x.k })) + '">' + esc(x.name) + ' →</a>'; }).join('') + '</div></div>');
		}
		var d = rangeDays(), mode = st.q.hm === 'scroll' ? 'scroll' : 'click', dev = st.q.hd === 'mobile' ? 'mobile' : 'desktop', want = st.q.hp || '';
		var keep = function (o) { return Object.assign({ hp: want, hm: mode, hd: dev }, o); };
		return api('heatmap?site=' + st.site + '&from=' + d[0] + '&to=' + d[1] + '&mode=' + mode + '&path=' + encodeURIComponent(want)).then(function (j) {
			var isM = function (p) { return (p.viewportW || 0) < 768; }, mine = function (p) { return dev === 'mobile' ? isM(p) : !isM(p); };
			var pts = (j.points || []).filter(mine), bk = ((j.scroll && j.scroll.buckets) || []).filter(mine), src = mode === 'click' ? pts : bk;
			var W = Math.round(med(src.map(function (p) { return p.viewportW; }))) || (dev === 'mobile' ? 400 : 1440);
			W = dev === 'mobile' ? Math.max(340, Math.min(480, W)) : Math.max(1100, Math.min(1700, W));
			var H = Math.max(600, Math.min(16000, Math.round(med(src.map(function (p) { return p.pageH; }))) || (dev === 'mobile' ? 5000 : 3500)));
			var clicks = pts.reduce(function (a, p) { return a + (p.count || 1); }, 0), sess = bk.reduce(function (a, b) { return a + (b.sessions || 0); }, 0);
			var url = 'https://' + j.host + j.path;
			after(function (main) {
				main.addEventListener('click', function (e) {
					var a = e.target.closest('[data-hp],[data-hm],[data-hd]'); if (!a) return;
					e.preventDefault();
					setQ(keep(a.dataset.hp != null ? { hp: a.dataset.hp } : a.dataset.hm ? { hm: a.dataset.hm } : { hd: a.dataset.hd }));
				});
				var box = $('.cbv-hstage', main); if (!box) return;
				var sc = Math.min(1, (box.clientWidth || W) / W), inner = $('.cbv-hpage', box), cv = $('canvas', box);
				box.style.height = Math.round(H * sc) + 'px';
				inner.style.cssText = 'width:' + W + 'px;height:' + H + 'px;transform:scale(' + sc + ')';
				var k = Math.min(sc, Math.sqrt(12e6 / (W * H))), cw = Math.max(1, Math.round(W * k)), ch = Math.max(1, Math.round(H * k));
				cv.width = cw; cv.height = ch;
				var c = cv.getContext('2d');
				c.fillStyle = 'rgba(16,28,56,.30)'; c.fillRect(0, 0, cw, ch);
				if (mode === 'click') {
					var R = Math.max(10, (dev === 'mobile' ? 26 : 34) * k);
					pts.forEach(function (p) {
						if (!p.pageW || !p.pageH) return;
						var x = p.pageX / p.pageW * cw, y = p.pageY / p.pageH * ch, a = Math.min(.85, .38 + .16 * (p.count || 1));
						var g = c.createRadialGradient(x, y, 0, x, y, R);
						g.addColorStop(0, 'rgba(255,40,0,' + a + ')'); g.addColorStop(.45, 'rgba(255,170,0,' + (a * .55) + ')'); g.addColorStop(1, 'rgba(255,230,0,0)');
						c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, 6.2832); c.fill();
					});
				} else if (sess) {
					c.clearRect(0, 0, cw, ch);
					c.font = '700 ' + Math.max(6, Math.round(13 * k / sc)) + 'px sans-serif'; c.textBaseline = 'top';
					for (var i = 0; i < 10; i++) {
						var reach = bk.reduce(function (a, b) { return a + (b.depth >= i * 10 ? b.sessions : 0); }, 0) / sess; // sessions that scrolled at least this far
						c.fillStyle = 'hsla(' + Math.round(reach * 120) + ',85%,45%,.36)'; c.fillRect(0, ch * i / 10, cw, ch / 10 + 1);
						c.fillStyle = 'rgba(16,28,56,.88)'; c.fillRect(0, ch * i / 10, 150 * k / sc, 22 * k / sc);
						c.fillStyle = '#fff'; c.fillText(Math.round(reach * 100) + '% got this far', 6 * k / sc, ch * i / 10 + 4 * k / sc);
					}
				}
			});
			var seg = function (attr, cur, opts) { return '<span class="cbv-seg">' + opts.map(function (o) { return '<button data-' + attr + '="' + o[0] + '"' + (cur === o[0] ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</span>'; };
			var pages = (j.pages || []);
			return head('Heatmaps', esc(rangeLabel()), rangeSel() + seg('hm', mode, [['click', 'Clicks'], ['scroll', 'Scroll depth']]) + seg('hd', dev, [['desktop', 'Computers'], ['mobile', 'Phones']]),
				'Where people click, and how far down they scroll, on one page. The page is drawn as it is today, without its scripts, so pop-ups and things that load late may be missing. Positions are approximate when a page looked different on the visitor’s screen.') +
				'<div class="cbv-body-in"><div class="cbv-heat"><div class="cbv-panel cbv-hlist">' +
				(pages.length ? '<table class="cbv-tbl"><thead><tr><th>Page</th><th class="n">' + (mode === 'click' ? 'Clicks' : 'Scrolls') + '</th><th class="n">Sessions</th></tr></thead><tbody>' + pages.map(function (p) {
					return '<tr class="' + (p.urlPath === j.path ? 'on' : '') + '"><td><a href="#" data-hp="' + esc(p.urlPath) + '">' + esc(p.urlPath) + '</a></td><td class="n">' + nf(p.count) + '</td><td class="n">' + nf(p.sessions) + '</td></tr>'; }).join('') + '</tbody></table>' : '<div class="cbv-empty">Nothing recorded in this range.</div>') + '</div>' +
				'<div><div class="cbv-panel pad cbv-hinfo"><b>' + esc(j.path || '–') + '</b> <span class="mut">· ' + (mode === 'click' ? nf(clicks) + ' clicks from ' + (dev === 'mobile' ? 'phones' : 'computers') : nf(sess) + ' sessions from ' + (dev === 'mobile' ? 'phones' : 'computers')) + '</span> ' + (j.path ? link(url, 'Open page ↗') : '') + '</div>' +
				(j.path ? '<div class="cbv-hstage' + (dev === 'mobile' ? ' m' : '') + '"' + (dev === 'mobile' ? ' style="max-width:' + W + 'px"' : '') + '><div class="cbv-hpage"><iframe src="' + esc(url) + '" sandbox="allow-same-origin" credentialless loading="eager" referrerpolicy="no-referrer" tabindex="-1" title="Page preview" scrolling="no"></iframe></div><canvas></canvas></div>' : '') +
				'</div></div></div>';
		});
	};

	function skipLoc(v) { var l = C.skip || []; return l.length > 0 && ((v.cc && l.indexOf(v.cc.toLowerCase()) >= 0) || (v.ct && l.indexOf(v.ct.toLowerCase()) >= 0)); }
	var SKIPNOTE = (C.skip || []).length ? ' Left out (Setup): ' + C.skip.join(', ') + '.' : '';
	VIEWS.replays = activityView('Session Replays', 'Sessions that have a recording. Press the round play button to watch it here.' + SKIPNOTE, function (vs0) {
		var vs = vs0.filter(function (v) { return v.rp > 0 && !skipLoc(v); }), list = pageSlice(vs);
		return { sub: nf(vs.length) + ' recorded sessions · newest first' + (st.day === 'last24' ? ' · last 24 hours' : ''),
			html: (list.length ? '<div class="cbv-vlist">' + list.map(vcard).join('') + '</div>' : '<div class="cbv-empty">No recorded sessions for this day.</div>') + pager(vs.length),
			csv: function () { return [['Time', 'Site', 'Location', 'Pages', 'Replay seconds']].concat(vs.map(function (v) { return [fdt(v.t0), v.s, v._place, v.n, Math.round(v.rp / 1000)]; })); } };
	});
	/* ---------- our own replay player (rrweb-player 2.1.7) ---------- */
	var RRP = { js: 'https://unpkg.com/rrweb-player@2.1.7/dist/rrweb-player.umd.min.cjs', css: 'https://unpkg.com/rrweb-player@2.1.7/dist/style.min.css' }, rrP = null;
	function rrweb() {
		if (!rrP) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = RRP.css; document.head.appendChild(l); rrP = loadScript(RRP.js); }
		return rrP;
	}
	/* the recorder splits a very large event into "cbs:part" pieces; put them back together */
	function unfrag(ev) {
		var parts = {}, out = [], any = false;
		ev.forEach(function (e) {
			if (e && e.type === 'cbs:part' && e.data) {
				any = true;
				var d = e.data, p = parts[d.id] = parts[d.id] || { n: 0, a: [] };
				if (p.a[d.index] == null) { p.a[d.index] = d.value; p.n++; }
				if (p.n === d.total) { try { out.push(JSON.parse(p.a.join(''))); } catch (x) {} delete parts[d.id]; }
			} else if (e) out.push(e);
		});
		if (any) out.sort(function (x, y) { return x.timestamp - y.timestamp; });
		return out;
	}

	/* a shared link's count: "Opened 3 times · last 21 Dec 14:02 · who opened it" (Shared links screen) */
	function opensLine(o, dark) {
		if (!o) return '';
		return ' <span class="cbv-opens">' + (o.n ? 'Opened ' + nf(o.n) + ' time' + (o.n === 1 ? '' : 's') + ' · last ' + esc(fdm(o.last)) : 'Not opened yet') + ' · <a href="' + esc(href('shared', { l: o.id })) + '" data-opens' + (dark ? ' style="color:#8ab4f8"' : '') + '>who opened it</a></span>';
	}
	function shareBox(bg, v, recs, isGone) {
		var box = bg.querySelector('.rpshare'), btn = bg.querySelector('.rpsh'), S = { tok: '', url: '', vid: '', pct: 0, msg: '', blob: null, busy: '' }, timer = null;
		var body = { recs: recs.map(function (p) { return { s: p.s, id: p.id }; }), t0: v.t0, n: v.n, len: v._len || 0, pages: v.p.slice(0, 80).map(function (p) { return [p[0], (v.parts ? host(p[4]).replace(/^www\./, '') : '') + p[1]]; }) };
		var fname = 'replay-' + sitesOf(v).join('-') + '-' + new Date(v.t0).toISOString().slice(0, 10) + '.mp4';
		var canFiles = false; try { canFiles = !!(navigator.canShare && navigator.canShare({ files: [new File([''], 'a.mp4', { type: 'video/mp4' })] })); } catch (e) {}
		function b(k, t) { return '<button class="rpb" data-sh="' + k + '"' + (S.busy ? ' disabled' : '') + '>' + t + '</button>'; }
		function draw() {
			var h = '<div class="row"><b>Link</b>' + (S.url
				? '<input readonly value="' + esc(S.url) + '" aria-label="Link to this replay">' + b('copy', 'Copy link') + (navigator.share ? b('send', 'Share…') : '') + b('stop', 'Stop sharing') + '<small>Anyone with this link can watch this recording without signing in. It works while the recording is kept (30 days from the visit).' + opensLine(S.op, 1) + '</small>'
				: b('link', 'Make a link') + '<small>Makes a private link that plays this recording for anyone you send it to. The page does not show the visitor’s place, IP address or device.</small>') + '</div>';
			if (C.video) h += '<div class="row"><b>Video</b>' + (
				S.vid === 'done' ? (S.blob ? b('save', 'Save video') + (canFiles ? b('sendv', 'Send video…') : '') + '<small>MP4, ' + (S.blob.size / 1048576).toFixed(1) + ' MB' + (S.msg ? ' · ' + esc(S.msg) : '') + '</small>' : '<small>Getting the video…</small>')
				: S.vid === 'queued' || S.vid === 'making' ? '<span class="rpbar"><i style="width:' + (S.vid === 'queued' ? 0 : S.pct) + '%"></i></span><small>' + (S.vid === 'queued' ? 'Waiting for its turn…' : 'Making the video… ' + S.pct + '%') + ' It takes about as long as the recording; you can keep watching.</small>'
				: b('video', S.vid === 'failed' ? 'Try again' : 'Make a video file') + '<small>' + (S.vid === 'failed' ? esc(S.msg || 'The video could not be made.') : 'An MP4 of this recording to download and send (WhatsApp, email…).') + '</small>') + '</div>';
			box.innerHTML = h;
		}
		function take(r) {
			S.tok = r.token || S.tok; S.url = r.url || ''; S.op = r.opens || null;
			var vd = r.video || {}; S.vid = vd.state || ''; S.pct = vd.pct || 0; S.msg = vd.msg || '';
			watch();
		}
		function watch() {
			clearTimeout(timer);
			if (isGone()) return;
			if (S.vid === 'done' && !S.blob) return getFile();
			if (S.vid !== 'queued' && S.vid !== 'making') return;
			timer = setTimeout(function () {
				if (isGone()) return;
				api('video?t=' + S.tok).then(function (vd) { S.vid = vd.state || ''; S.pct = vd.pct || 0; S.msg = vd.msg || ''; draw(); watch(); }).catch(function () { watch(); });
			}, 3000);
		}
		function getFile() {
			var h = {}; if (C.nonce) h['X-WP-Nonce'] = C.nonce; if (C.token) h['X-CBM-Token'] = C.token; if (C.own) h['X-CBV-Token'] = C.own;
			fetch(C.root + 'video-file?t=' + S.tok, { headers: h, credentials: 'same-origin', cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('Error ' + r.status); return r.blob(); })
				.then(function (bl) { S.blob = bl; if (!isGone()) draw(); })
				.catch(function (e) { S.vid = 'failed'; S.msg = 'The video could not be fetched (' + (e.message || e) + ').'; if (!isGone()) draw(); });
		}
		function ask(want) {
			S.busy = want; draw();
			return api('share', { method: 'POST', body: Object.assign({ want: want }, body) }).then(function (r) { S.busy = ''; take(r); draw(); return r; })
				.catch(function (e) { S.busy = ''; draw(); toast(e.message || 'That did not work.'); });
		}
		function copy() { try { navigator.clipboard.writeText(S.url).then(function () { toast('Link copied'); }, sel); } catch (e) { sel(); } }
		function sel() { var i = box.querySelector('input'); if (i) { i.focus(); i.select(); } toast('Press and hold the link to copy it'); }
		btn.addEventListener('click', function () {
			box.hidden = !box.hidden; btn.classList.toggle('on', !box.hidden);
			if (!box.hidden && !S.tok) { draw(); ask('peek'); }
		});
		box.addEventListener('click', function (e) {
			var t = e.target.closest('[data-sh]'), k = t && t.dataset.sh;
			if (!k) { if (e.target.tagName === 'INPUT') e.target.select(); if (e.target.closest('[data-opens]')) bg.querySelector('.rpx').click(); return; }
			if (k === 'link') ask('link').then(function (r) { if (r && r.url) copy(); });
			else if (k === 'video') ask('video');
			else if (k === 'copy') copy();
			else if (k === 'send') navigator.share({ title: 'Session replay', url: S.url }).catch(function () {});
			else if (k === 'stop') { S.busy = 'stop'; draw(); api('unshare', { method: 'POST', body: { token: S.tok } }).then(function () { S.busy = ''; S.url = ''; if (!S.vid) S.tok = ''; draw(); toast('The link no longer works'); }).catch(function (e) { S.busy = ''; draw(); toast(e.message); }); }
			else if (k === 'save' && S.blob) { var a = document.createElement('a'), u = URL.createObjectURL(S.blob); a.href = u; a.download = fname; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); }
			else if (k === 'sendv' && S.blob) navigator.share({ files: [new File([S.blob], fname, { type: 'video/mp4' })], title: 'Session replay' }).catch(function (e) { if (e && e.name !== 'AbortError') toast('This device could not share the file. Use Save video.'); });
		});
	}
	function openReplay(v) {
		if (!v || !v.rp) return;
		var bg = document.createElement('div');
		bg.className = 'cbv-rp-bg';
		bg.innerHTML = '<div class="cbv-rp" role="dialog" aria-modal="true" aria-label="Session replay"><header><div class="rpinfo"><b>' + esc(v._lbl ? v._lbl + ' · ' : '') + esc(fds(v.t0)) + '</b><span>' + sitesOf(v).map(function (k) { return esc(shortSite(k)); }).join(' → ') + ' · ' + nf(v.n) + ' page' + (v.n === 1 ? '' : 's') + (v.n > 1 ? ' · ' + esc(dur(v._len)) : '') + '</span><span><span class="cbv-flag">' + flag(v.cc) + '</span>' + esc(v._place || '') + ' · ' + esc(sys1(v)) + ' · ' + esc(sys2(v)) + '</span></div>' +
			'<button class="rpsh" aria-label="Share this replay" title="Share this replay">' + ic('share') + '</button><button class="rpx" aria-label="Close">' + ic('x') + '</button></header><div class="rpshare" hidden></div>' +
			'<div class="rpstage"><div class="rpmsg">Loading the recording…</div></div><div class="rppages">' + v.p.map(function (p) { return '<span>' + esc(ftm(p[0])) + ' ' + esc((v.parts ? host(p[4]).replace(/^www\./, '') : '') + p[1]) + '</span>'; }).join('') + '</div></div>';
		document.body.appendChild(bg);
		document.documentElement.style.overflow = 'hidden';
		var player = null, gone = false;
		function close() {
			gone = true;
			try { if (player) { player.pause && player.pause(); var r = player.getReplayer && player.getReplayer(); if (r && r.destroy) r.destroy(); if (player.$destroy) player.$destroy(); } } catch (e) {}
			bg.remove(); document.documentElement.style.overflow = ''; document.removeEventListener('keydown', esck);
		}
		function esck(e) { if (e.key === 'Escape') close(); }
		document.addEventListener('keydown', esck);
		bg.addEventListener('click', function (e) { if (e.target === bg || e.target.closest('.rpx')) close(); });
		var stage = bg.querySelector('.rpstage'), msg = bg.querySelector('.rpmsg');
		function fail(t) { if (gone) return; stage.innerHTML = '<div class="rpmsg">' + esc(t) + '</div>'; }
		var recs = (v.parts || [{ s: v.s, id: v.id, rp: v.rp }]).filter(function (p) { return p.rp > 0; }); // a journey across our sites: its recordings play one after the other
		shareBox(bg, v, recs, function () { return gone; });
		Promise.all([Promise.all(recs.map(function (p) { return api('replay?site=' + p.s + '&id=' + encodeURIComponent(p.id)).catch(function (e) { if (recs.length === 1) throw e; return { events: [] }; }); })).then(function (a) {
			var ev = [].concat.apply([], a.map(function (x) { return (x && x.events) || []; }));
			if (a.length > 1) ev.sort(function (x, y) { return x.timestamp - y.timestamp; });
			return { events: ev };
		}), rrweb()]).then(function (r) {
			if (gone) return;
			var ev = unfrag((r[0] && r[0].events) || []);
			if (ev.length < 2) return fail('This recording is empty.');
			var P = window.rrwebPlayer, Cls = P && (P.default || P.Player || P);
			if (typeof Cls !== 'function') return fail('The replay player could not load.');
			var meta = ev.filter(function (e) { return e.type === 4 && e.data && e.data.width; })[0], rw = meta ? meta.data.width : 1280, rh = meta ? meta.data.height : 800;
			var W = Math.min(stage.clientWidth || window.innerWidth - 24, 1280), maxH = Math.max(220, window.innerHeight - (window.innerWidth < 700 ? 230 : 250));
			var H = Math.min(maxH, Math.round(W * rh / rw));
			stage.innerHTML = '';
			player = new Cls({ target: stage, props: { events: ev, width: W, height: H, autoPlay: true, skipInactive: true, speedOption: [1, 2, 4, 8], showController: true, mouseTail: false, UNSAFE_replayCanvas: false } });
		}).catch(function (e) { fail('Could not load the recording (' + (e.message || e) + ').'); });
	}

	/* ---------- Recent Activity ---------- */
	function activityView(title, help, build) {
		return function (main, isLive) {
			return loadDay().then(function (all) {
				LABELS = all.labels || {};
				var vs = applyF(all.visits);
				CURV = vs;
				vs.forEach(function (v) { VIS[v.id] = v; });
				PGTOTAL = null;
				var r = build(vs, all);
				var fresh = {};
				if (seen) vs.forEach(function (v) { if (seen[v.id] !== v.t1) fresh[v.id] = 1; });
				seen = {};
				vs.forEach(function (v) { seen[v.id] = v.t1; });
				after(function (m) {
					onExport(m, function () { csv(st.view + '-' + st.site + '-' + st.day, r.csv()); });
					$$('[data-vid]', m).forEach(function (el) { if (fresh[el.dataset.vid]) { el.classList.add('fresh'); setTimeout(function () { el.classList.remove('fresh'); }, 3500); } });
					if (r.after) r.after(m);
				});
				var live = (st.day === 'last24' || st.day === 'today') ? liveBtn() : '';
				return head(title, r.sub, filtersBtn() + exportBtn() + live, help) +
					'<div class="cbv-body-in"><div class="cbv-panel">' + r.html + '</div></div>' + actBar(r.paged !== false);
			});
		};
	}
	function adHtml(s) {
		return s.ad ? ' <a href="#" data-ad>Ad Details</a><div class="cbv-ad">' + Object.keys(s.q).filter(function (k) { return /^(gclid|gad_|gbraid|wbraid|utm_|msclkid|fbclid)/.test(k); }).map(function (k) { return esc(k) + ' = ' + esc(s.q[k]); }).join('<br>') + '</div>' : '';
	}
	function refHtml(v) {
		var s = v._src;
		if (!v.r) return s.ch === 'direct' ? '(No referring link)' : esc(CH[s.ch]) + (s.name ? ' · ' + esc(s.name) : '') + ' (no referring link)' + adHtml(s);
		return link(v._ref) + adHtml(s);
	}
	function lblBtn(v) { return '<button class="cbv-lbl' + (v._lbl ? ' has' : '') + '" data-label="' + esc(v.id) + '" title="' + (v._lbl ? 'Label: ' + esc(v._lbl) + ' (click to change or hide)' : 'Label or hide this visitor') + '" aria-label="Label or hide this visitor">' + ic('tag') + '</button>'; }
	function convBadges(v) { return v._conv.map(function (id) { var g = GOALS.filter(function (x) { return x.id === id; })[0]; return g ? '<span class="cbv-badge conv">' + esc(g.n) + '</span>' : ''; }).join(''); }
	function xlink(v, p) { return p ? pageA(v, p, purl(v, p)) : '–'; }
	function vcard(v, extra) {
		var s = v._src, t = fdt(v.t1);
		var tags = (showChip(v) ? siteChip(v) : '') + (v._lbl ? '<span class="cbv-badge lb">' + esc(v._lbl) + '</span>' : '') + (v.nw ? '<span class="cbv-badge new">New</span>' : '') + convBadges(v);
		return '<article class="cbv-v" data-mag="' + esc(v.id) + '" data-vid="' + esc(v.id) + '">' +
			'<div class="play">' + (v.rp ? '<button class="cbv-play" data-replay="' + esc(v.id) + '" title="Watch the replay" aria-label="Watch the replay">' + ic('play') + '</button>' : '') + '</div>' +
			'<dl><dt>Page Views:</dt><dd>' + (v.tp > v.n ? nf(v.tp) + ' (' + v.n + ' this session)' : nf(v.n)) + '</dd>' +
			'<dt>Exit Time:</dt><dd>' + esc(t.slice(0, -2)) + '<small>' + esc(t.slice(-2)) + '</small></dd>' +
			(v.n >= 2 ? '<dt>Session Length:</dt><dd>' + esc(dur(v._len)) + '</dd>' : '') +
			'<dt>Resolution:</dt><dd>' + esc(v.sc || '–') + '</dd><dt class="sysdt">System:' + sysIcons(v) + '</dt><dd>' + esc(sys1(v)) + '<br>' + esc(sys2(v)) + '</dd></dl>' +
			'<dl><dt>Total Sessions:</dt><dd>' + nf(v.tv) + ' <a class="cbv-zoom" title="Magnify: all of this visitor’s sessions" aria-label="Magnify" href="' + esc(href('visitor', { s: v.s, sid: v.sid, vid: v.x && v.x.vid ? v.x.vid : '', v: v.id })) + '">' + ic('ip') + '</a></dd>' +
			'<dt>Location:</dt><dd><span class="cbv-flag">' + flag(v.cc) + '</span>' + esc(v._place || 'Unknown') + '</dd>' +
			'<dt>ISP / IP Address:</dt><dd>' + (v.x && v.x.ip ? '<span class="isp">' + esc(v.x.isp || 'Unknown ISP') + '</span> (' + esc(v.x.ip) + ')' : '<span class="mut">not recorded</span>') + lblBtn(v) + '</dd>' +
			'<dt>' + (v.r && (s.ch === 'search' || (s.ch === 'paid' && /google|bing/.test(s.d))) ? 'Search Referral:' : 'Referring URL:') + '</dt><dd class="ref">' + refHtml(v) + '</dd>' +
			(v.n <= 1 ? '<dt>Visit Page:</dt><dd>' + xlink(v, v._entry) + '</dd>' : '<dt>Entry Page:</dt><dd>' + xlink(v, v._entry) + '</dd><dt>Exit Page:</dt><dd>' + xlink(v, v._exit) + '</dd>') + (typeof extra === 'string' ? extra : '') + '</dl>' +
			(tags ? '<div class="tags">' + tags + '</div>' : '') + '</article>';
	}
	VIEWS.activity = activityView('Visitor Activity', SKIPNOTE.trim(), function (vs0) {
		var vs = vs0.filter(function (v) { return !skipLoc(v); }), list = pageSlice(vs);
		return { sub: nf(vs.length) + ' sessions · newest first' + (st.day === 'last24' ? ' · last 24 hours' : ''),
			html: (list.length ? '<div class="cbv-vlist">' + list.map(vcard).join('') + '</div>' : '<div class="cbv-empty">No visitors match.</div>') + pager(vs.length),
			csv: function () { return [['Site', 'Label', 'Page Views (visitor)', 'Page Views (session)', 'Exit Time', 'Session Length (s)', 'Resolution', 'Browser / OS', 'Device', 'Total Sessions', 'Location', 'ISP', 'IP', 'Referrer', 'Source', 'Entry Page', 'Exit Page', 'New']].concat(vs.map(function (v) {
				return [v.s, v._lbl, v.tp, v.n, fdt(v.t1), v.n > 1 ? Math.round(v._len / 1000) : '', v.sc, sys1(v), sys2(v), v.tv, v._place, v.x ? v.x.isp : '', v.x ? v.x.ip : '', v._ref, CH[v._src.ch], v._entry ? purl(v, v._entry) : '', v._exit ? purl(v, v._exit) : '', v.nw ? 'yes' : ''];
			})); } };
	});
	var OPENSTEPS = {};
	function steps(v, all) {
		var items = [];
		if (v.r) items.push({ t: v.t0 - 1, cls: 'ref', html: '<span class="tm"></span>' + (v._src.ch === 'search' ? 'Search: ' : 'From: ') + link(v._ref) });
		v.p.forEach(function (p, i) {
			var next = v.p[i + 1];
			items.push({ t: p[0], cls: '', html: '<span class="tm">' + ftm(p[0]) + '</span>' + link(purl(v, p), (v.parts ? host(p[4]).replace(/^www\./, '') : '') + p[1] + (p[2] ? '?' + p[2] : '')) + (next ? '<span class="dur">' + sdur(next[0] - p[0]) + '</span>' : '') + (p[3] ? '<span class="ttl">' + esc(p[3]) + '</span>' : '') });
		});
		v._clicks.forEach(function (c) { items.push({ t: c.t, cls: c.ty === 'download' ? 'dl' : 'ex', html: '<span class="tm">' + ftm(c.t) + '</span>' + (c.ty === 'download' ? 'Download: ' : 'Exit link: ') + link(c.u) }); });
		v.e.forEach(function (e) { if (e[1] === 'outbound' && v._clicks.some(function (c) { return c.ty === 'outbound'; })) return; if (e[1] === 'download' && v._clicks.some(function (c) { return c.ty === 'download'; })) return; items.push({ t: e[0], cls: 'ev', html: '<span class="tm">' + ftm(e[0]) + '</span>Event: ' + esc(e[1]) }); });
		items.sort(function (a, b) { return a.t - b.t; });
		var fold = !all && !OPENSTEPS[v.id] && items.length > 12;
		return '<ol class="cbv-steps">' + items.map(function (i, n) { return '<li class="' + i.cls + (fold && n >= 10 ? ' more' : '') + '">' + i.html + '</li>'; }).join('') + '</ol>' +
			(fold ? '<button class="cbv-more" data-more="' + esc(v.id) + '">Show all ' + items.length + ' steps ▾</button>' : '');
	}
	VIEWS.paths = activityView('Visitor Paths', 'Each session’s pages in order, with the time spent on each. <span style="color:var(--green)">Green</span> = where they came from, <span style="color:var(--brown)">brown</span> = downloads, <span style="color:var(--purple)">purple</span> = exit links.', function (vs) {
		var list = pageSlice(vs);
		return { sub: nf(vs.length) + ' sessions',
			html: list.map(function (v) {
				return '<div class="cbv-path" data-vid="' + esc(v.id) + '"><div class="ph">' + (showChip(v) ? siteChip(v) : '') + '<b>' + esc(fds(v.t0)) + '</b><span>' + visitorCell(v) + '</span><span>' + nf(v.n) + ' page' + (v.n === 1 ? '' : 's') + (v.n > 1 ? ' · ' + esc(sdur(v._len)) : '') + '</span>' + convBadges(v) + (v.rp ? '<button class="cbv-badge rp" data-replay="' + esc(v.id) + '">▶ Replay</button>' : '') + '</div>' + steps(v) + '</div>';
			}).join('') + (list.length ? '' : '<div class="cbv-empty">No visitors match.</div>') + pager(vs.length),
			csv: function () { var rows = [['Session start', 'Site', 'Location', 'Step time', 'Type', 'URL', 'Title']]; vs.forEach(function (v) { if (v.r) rows.push([fdt(v.t0), v.s, v._place, '', 'referrer', v._ref, '']); v.p.forEach(function (p) { rows.push([fdt(v.t0), v.s, v._place, fdt(p[0]), 'page', purl(v, p), p[3]]); }); v._clicks.forEach(function (c) { rows.push([fdt(v.t0), v.s, v._place, fdt(c.t), c.ty, c.u, '']); }); }); return rows; } };
	});
	VIEWS.pageviews = activityView('Page View Activity', '', function (vs) {
		var flat = [];
		vs.forEach(function (v) { v.p.forEach(function (p, i) { flat.push([p, v, i]); }); });
		flat.sort(function (a, b) { return b[0][0] - a[0][0]; });
		var list = pageSlice(flat);
		return { sub: nf(flat.length) + ' page views · newest first',
			html: fullTable(['Time', 'Page', 'Visitor', 'Referrer'], list.map(function (x) { var p = x[0], v = x[1]; return [esc(fds(p[0])) + (st.site === 'all' ? ' <span class="cbv-site">' + esc(shortSite(v.s)) + '</span>' : ''), (p[3] ? '<span class="pt">' + esc(p[3]) + '</span> ' : '') + pageA(v, p, p[1] + (p[2] ? '?' + p[2] : '')), visitorCell(v), x[2] === 0 && v.r ? link(v._ref, v._src.name || v._ref) : '<span class="mut nw">' + (x[2] === 0 ? '(No referring link)' : 'next page') + '</span>']; }), { num: false, resp: true, empty: 'No page views match.' }) + pager(flat.length),
			csv: function () { return [['Time', 'Site', 'URL', 'Title', 'Location', 'Device', 'Referrer']].concat(flat.map(function (x) { return [fdt(x[0][0]), x[1].s, purl(x[1], x[0]), x[0][3], x[1]._place, sys2(x[1]), x[2] === 0 ? x[1]._ref : '']; })); } };
	});
	VIEWS.kwactivity = activityView('Keyword Activity', 'Search words people used to find us — only when the search engine passes them (Google hides almost all; Bing/DuckDuckGo/Yahoo and tagged ads sometimes pass them).', function (vs) {
		var list0 = vs.filter(function (v) { return v._src.kw; }), list = pageSlice(list0);
		return { sub: nf(list0.length) + ' sessions with search words',
			html: fullTable(['Time', 'Keyword', 'Engine', 'Landing page', 'Visitor'], list.map(function (v) { return [esc(fds(v.t0)), '<b>' + esc(v._src.kw) + '</b>', esc(v._src.name), v._entry ? pageA(v, v._entry, v._entry[1]) : '', visitorCell(v)]; }), { num: false, resp: true, empty: 'No search words on this day — normal: Google hides them. The real Google searches are under Traffic Sources → Keywords.' }) + pager(list0.length),
			csv: function () { return [['Time', 'Keyword', 'Engine', 'Landing page', 'Location']].concat(list0.map(function (v) { return [fdt(v.t0), v._src.kw, v._src.name, v._entry ? purl(v, v._entry) : '', v._place]; })); } };
	});
	VIEWS.camefrom = activityView('Came From Activity', 'Sessions that arrived from another website, a search engine, social media or an AI chatbot.', function (vs) {
		var list0 = vs.filter(function (v) { return v.r; }), list = pageSlice(list0);
		return { sub: nf(list0.length) + ' sessions from other sites',
			html: fullTable(['Time', 'Came from', 'Landing page', 'Visitor'], list.map(function (v) { return [esc(fds(v.t0)) + (st.site === 'all' ? ' <span class="cbv-site">' + esc(shortSite(v.s)) + '</span>' : ''), '<b>' + esc(CH[v._src.ch]) + '</b> · ' + esc(v._src.name) + ' ' + link(v._ref, v._ref.replace(/^https?:\/\/(www\.)?/, ''), 'url'), v._entry ? pageA(v, v._entry, v._entry[1]) : '', visitorCell(v)]; }), { num: false, resp: true, empty: 'Nobody came from another site on this day.' }) + pager(list0.length),
			csv: function () { return [['Time', 'Site', 'Source', 'Name', 'Referring URL', 'Landing page', 'Location']].concat(list0.map(function (v) { return [fdt(v.t0), v.s, CH[v._src.ch], v._src.name, v._ref, v._entry ? purl(v, v._entry) : '', v._place]; })); } };
	});
	function clickView(ty, title, help, empty) {
		return activityView(title, help, function (vs, all) {
			var ok = {};
			vs.forEach(function (v) { ok[v.id] = v; });
			var list0 = all.clicks.filter(function (c) { return c.ty === ty && (!st.f.length || ok[c.v]); }), list = pageSlice(list0);
			return { sub: nf(list0.length) + ' clicks',
				html: fullTable(['Time', ty === 'download' ? 'File' : 'Link', 'Clicked on page', 'Visitor'], list.map(function (c) { var v = all.visits.filter(function (x) { return x.id === c.v; })[0]; return [esc(fds(c.t)) + (st.site === 'all' ? ' <span class="cbv-site">' + esc(shortSite(c.s)) + '</span>' : ''), link(c.u, c.u.replace(/^https?:\/\/(www\.)?/, '')), esc(c.pg), v ? visitorCell(v) : '<span class="mut">–</span>']; }), { num: false, resp: true, empty: empty }) + pager(list0.length),
				csv: function () { return [['Time', 'Site', 'URL', 'Page']].concat(list0.map(function (c) { return [fdt(c.t), c.s, c.u, c.pg]; })); } };
		});
	}
	VIEWS.downloads = clickView('download', 'Download Activity', 'Clicks on files (PDF, Word, images, zip…).', 'No downloads on this day.');
	VIEWS.exits = clickView('outbound', 'Exit Link Activity', 'Clicks on links that leave the site (incl. our other sites, email and phone links).', 'No exit-link clicks on this day.');
	VIEWS.map = activityView('Visitor Map', 'Circles are sized by sessions. Positions are city centres from our own GeoNames table.', function (vs) {
		var rows = count(vs, function (v) { return v._place || cname(v.cc) || null; });
		return { paged: false, sub: nf(vs.length) + ' sessions', html: '<div class="cbv-bigmap" data-mapbox></div><div style="margin-top:14px">' + topTable(rows, vs.length, { h: 'Place', c: 'Sessions' }) + '</div>',
			after: function (m) { drawMap($('[data-mapbox]', m), vs); }, csv: function () { return [['Place', 'Sessions']].concat(rows); } };
	});
	VIEWS.ip = function () {
		var ip = st.q.ip || '';
		var form = '<form class="cbv-tools" id="cbv-ipf"><input class="cbv-in" name="ip" value="' + esc(ip) + '" placeholder="IP address, e.g. 203.0.113.25" style="min-width:240px" autocapitalize="none" spellcheck="false"><button class="cbv-btn pri">Look up</button></form>';
		after(function (m) { $('#cbv-ipf', m).addEventListener('submit', function (e) { e.preventDefault(); go('ip', { ip: this.ip.value.trim() }); }); });
		if (!ip) return head('Lookup IP Address', 'ISP from our own IP database (iptoasn.com, refreshed weekly) and every visit we recorded from that address.') + '<div class="cbv-body-in">' + form + '</div>';
		return api('ip?ip=' + encodeURIComponent(ip)).then(function (j) {
			return head('Lookup IP Address', '') + '<div class="cbv-body-in">' + form +
				'<dl class="cbv-kv" style="margin:16px 0"><dt>IP</dt><dd>' + esc(j.ip) + '</dd><dt>ISP</dt><dd>' + esc(j.isp || 'Unknown') + (j.asn ? ' <span class="mut">(AS' + j.asn + ')</span>' : '') + '</dd><dt>Registered in</dt><dd>' + (j.cc ? '<span class="cbv-flag">' + flag(j.cc) + '</span>' + esc(cname(j.cc)) : '–') + '</dd></dl>' +
				'<h3 class="cbv-h">Visits from this IP (' + j.rows.length + ')</h3>' +
				fullTable(['Last seen', 'Site', 'Device', 'Pages loaded', ''], j.rows.map(function (r) { return [esc(fds(r.updated)), esc(shortSite(r.site)), esc([r.browser, r.os, r.model].filter(Boolean).join(' · ')), nf(r.hits), '<a href="' + esc(href('visitor', { s: r.site, sid: r.sess, vid: r.vid, v: r.visit })) + '">Magnify ›</a>']; }), { num: false, resp: true, empty: 'No visits recorded from this IP.' }) + '</div>';
		});
	};

	/* ---------- Bots ---------- */
	VIEWS.bots = function () {
		var d = rangeDays();
		return Promise.all([api('bots?site=' + st.site + '&from=' + d[0] + '&to=' + d[1]), loadRange()]).then(function (r) {
			var b = r[0], pv = pvOf(r[1].visits);
			var bl = Object.keys(b.bots).map(function (k) { return [k, b.bots[k]]; });
			var sl = Object.keys(b.sites).map(function (k) { return [shortSite(k), b.sites[k]]; }).sort(function (x, y) { return y[1] - x[1]; });
			var dl = Object.keys(b.days).map(function (k) { return [wdLabel(k), b.days[k]]; });
			var pl = Object.keys(b.pages).map(function (k) { return [k, b.pages[k]]; });
			after(function (m) { onExport(m, function () { csv('bots-' + st.site + '-' + d.join('-'), [['Bot', 'Hits']].concat(bl)); }); });
			return head('Bots · ' + siteName(), esc(rangeLabel()) + '', rangeSel() + exportBtn(), 'The recorder ignores crawlers, so WordPress counts them when they ask for a page of this website. Pages answered by a cache (a caching plugin or Cloudflare) are not counted, so the real number can be higher.') +
				'<div class="cbv-body-in">' +
				'<div class="cbv-tiles">' + [['Bot hits', nf(b.total)], ['Human page views', nf(pv)], ['Share that is bots', pct(b.total, b.total + pv)], ['Different bots', nf(bl.length)]].map(function (x) { return '<div class="cbv-tile"><small>' + x[0] + '</small><b>' + x[1] + '</b></div>'; }).join('') + '</div>' +
				'<div class="cbv-grid2"><section class="cbv-card"><header><h3>By bot</h3></header><div class="inner">' + topTable(bl, b.total, { h: 'Bot', c: 'Hits', limit: 40 }) + '</div></section>' +
				'<div><section class="cbv-card"><header><h3>By site</h3></header><div class="inner">' + topTable(sl, b.total, { h: 'Site', c: 'Hits' }) + '</div></section>' +
				'<section class="cbv-card" style="margin-top:10px"><header><h3>By day</h3></header><div class="inner">' + topTable(dl, b.total, { h: 'Day', c: 'Hits' }) + '</div></section></div></div>' +
				'<section class="cbv-card" style="margin-top:10px"><header><h3>Pages crawled most</h3></header><div class="inner">' + topTable(pl, b.total, { h: 'Site + page', c: 'Hits', limit: 50 }) + '</div></section></div>';
		});
	};

	/* ---------- Labels ---------- */
	function labelDialog(v, after2) {
		if (!v) return;
		var cur = v._lbl || '', curId = v.lb && LABELS[v.lb] ? v.lb : '';
		var alertOn = curId && LABELS[curId].a, hideOn = curId && LABELS[curId].h;
		dialog('<h3>Label or hide this visitor</h3><p class="mut" style="margin:0 0 6px;font-size:13px">' + esc(v._place || '') + ' · ' + esc(sys2(v)) + (v.x && v.x.ip ? ' · ' + esc(v.x.ip) : '') + '</p>' +
			'<label for="lb-n">Label</label><input class="cbv-in" id="lb-n" maxlength="60" value="' + esc(cur) + '" placeholder="e.g. Sarah" list="lb-list"><datalist id="lb-list">' + Object.keys(LABELS).map(function (id) { return '<option value="' + esc(LABELS[id].n) + '">'; }).join('') + '</datalist>' +
			'<label class="chk"><input type="checkbox" id="lb-a"' + (alertOn ? ' checked' : '') + '> Email me when this visitor comes back</label>' +
			'<label class="chk"><input type="checkbox" id="lb-h"' + (hideOn ? ' checked' : '') + '> Hide this visitor from the lists and reports</label>' +
			(v.x && v.x.vid ? '' : '<p class="mut" style="font-size:12.5px">This visit has no visitor id yet (older visit or storage blocked), so the label follows ' + (v.x && v.x.ip ? 'the IP + device' : 'this session (this month only)') + '.</p>') +
			'<div class="acts">' + (curId ? '<button class="cbv-btn" id="lb-del" style="margin-right:auto">Delete label</button>' : '') + '<button class="cbv-btn" data-close>Cancel</button><button class="cbv-btn pri" id="lb-ok">Save</button></div>', function (box, close) {
			var inp = box.querySelector('#lb-n'); inp.focus(); inp.select();
			function save() {
				var n = inp.value.trim(); if (!n) { inp.focus(); return; }
				api('label', { method: 'POST', body: { op: 'save', id: curId && n.toLowerCase() === cur.toLowerCase() ? curId : '', name: n, alert: box.querySelector('#lb-a').checked, hide: box.querySelector('#lb-h').checked, visit: { s: v.s, sid: v.sid, vid: v.x ? v.x.vid : '', ip: v.x ? v.x.ip : '', md: v.x ? v.x.md : '', br: v.x ? v.x.br : '' } } })
					.then(function () { var h = box.querySelector('#lb-h').checked; close(); dropSaved(); toast(h ? '“' + n + '” is hidden. Bring it back under Project Config → Labels & Hidden Visitors.' : 'Label saved'); after2 ? after2() : render(); }).catch(function (e) { toast(e.message); });
			}
			box.querySelector('#lb-ok').addEventListener('click', save);
			inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') save(); });
			var del = box.querySelector('#lb-del');
			if (del) del.addEventListener('click', function () { if (!confirm('Delete the label “' + cur + '”? (It is removed from every visit.)')) return; api('label', { method: 'POST', body: { op: 'delete', id: curId } }).then(function () { close(); dropSaved(); after2 ? after2() : render(); }); });
		});
	}
	VIEWS.labels = function () {
		return api('visits?site=all&last24=1').then(function (j) {
			LABELS = j.labels || {};
			return Promise.all([api('labels').catch(function () { return { labels: [] }; }), api('settings').catch(function () { return {}; })]);
		}).then(function (r) {
			var j = r[0], S = r[1], ips = S.hide_ips || [], mine = S.my_ip || '', mineHidden = mine && ips.indexOf(mine) >= 0;
			var rows = (j.labels || []);
			var ipPost = function (op, ip) { api('settings', { method: 'POST', body: { op: op, ip: ip } }).then(function (x) { setHide(x.hide_ips); toast(op === 'hide_ip' ? ip + ' is now hidden' : ip + ' is shown again'); render(); }).catch(function (e) { toast(e.message || 'That is not an IP address'); }); };
			after(function (m) {
				m.addEventListener('click', function (e) {
					var ib = e.target.closest('[data-hip],[data-uip],#hip-add');
					if (ib) { if (ib.dataset.hip) ipPost('hide_ip', ib.dataset.hip); else if (ib.dataset.uip) ipPost('unhide_ip', ib.dataset.uip); else { var nv = $('#hip-new', m).value.trim(); if (nv) ipPost('hide_ip', nv); } return; }
					var b = e.target.closest('[data-lop]'); if (!b) return;
					var id = b.dataset.id, op = b.dataset.lop;
					if (op === 'rename') { var n = prompt('New name', b.dataset.n); if (!n) return; api('label', { method: 'POST', body: { op: 'rename', id: id, name: n } }).then(function () { dropSaved(); render(); }); }
					if (op === 'delete') { if (!confirm('Delete this label?')) return; api('label', { method: 'POST', body: { op: 'delete', id: id } }).then(function () { dropSaved(); render(); }); }
					if (op === 'hide') api('label', { method: 'POST', body: { op: 'hide', id: id, on: b.dataset.on !== '1' } }).then(function () { dropSaved(); toast(b.dataset.on === '1' ? 'Shown again' : 'Hidden from the lists and reports'); render(); });
					if (op === 'alert') api('label', { method: 'POST', body: { op: 'alert', id: id, on: b.dataset.on !== '1' } }).then(function () { render(); });
				});
			});
			return head('Labels & Hidden Visitors', 'Click the tag icon next to an IP on Visitor Activity to name a visitor, hide them, or both. A label follows the visitor on later visits (by our visitor id, or the same IP + device).') +
				'<div class="cbv-body-in"><div class="cbv-panel">' + fullTable(['Label', 'Last seen', 'Alert when back', 'Hidden', ''], rows.map(function (l) {
					return ['<b>' + esc(l.n) + '</b>', l.ref && l.ref.site ? '<a href="' + esc(href('visitor', { s: l.ref.site, sid: l.ref.sid, vid: l.ref.vid })) + '">' + esc(shortSite(l.ref.site)) + ' ›</a>' : '<span class="mut">–</span>',
						'<button class="cbv-btn" data-lop="alert" data-id="' + esc(l.id) + '" data-on="' + (l.a ? 1 : 0) + '">' + (l.a ? 'On' : 'Off') + '</button>',
						'<button class="cbv-btn' + (l.h ? ' pri' : '') + '" data-lop="hide" data-id="' + esc(l.id) + '" data-on="' + (l.h ? 1 : 0) + '" title="' + (l.h ? 'Hidden from the lists and reports. Click to show again.' : 'Click to hide this visitor from the lists and reports.') + '">' + (l.h ? ic('eyeoff') + 'Hidden' : 'Hide') + '</button>',
						'<button class="cbv-btn" data-lop="rename" data-id="' + esc(l.id) + '" data-n="' + esc(l.n) + '">Rename</button> <button class="cbv-btn" data-lop="delete" data-id="' + esc(l.id) + '">Delete</button> <a class="cbv-btn" href="' + esc(href('activity', { site: 'all', day: 'last24', f: JSON.stringify([{ k: 'label', op: 'is', v: l.n }]) })) + '">Show visits</a>'];
				}), { num: false, resp: true, empty: 'No labels yet. Open Visitor Activity and click the tag icon next to an IP address.' }) + '</div>' +
				'<p class="mut cbv-foot">Hidden visitors are left out of every list and report here, for everyone who signs in. The Projects page totals still count them. “Last seen” still opens a hidden visitor’s visits.</p></div>';
		});
	};

	/* ---------- Magnify ---------- */

	function logShare(vs, selId, lbl, q) {
		var sel = selId ? vs.filter(function (v) { return v.id === selId; })[0] : null, last = vs[vs.length - 1], S = { tok: '', url: '', busy: false };
		function key(one) { return [q.s || '', q.sid || '', q.vid || '', one ? sel.id : 'all'].join('|'); }
		function build(one, withIp, withLbl) {
			var list = one ? [sel] : vs;
			return { site: shortSite(last.s), label: withLbl ? lbl : '', total: vs.length,
				who: one ? [] : [['First seen', fds(vs[0].t0)], ['Last seen', fds(last.t1)], ['Sessions', nf(vs.length) + ' (' + nf(vs.reduce(function (a, v) { return a + v.n; }, 0)) + ' page views)']],
				ses: list.map(function (v) {
					var st2 = [];
					if (v.r) st2.push({ k: 'ref', t: v.t0 - 1, x: v._ref, u: v._ref });
					v.p.forEach(function (p, i) { var nx = v.p[i + 1]; st2.push({ k: '', t: p[0], x: (v.parts ? host(p[4]).replace(/^www\./, '') : '') + p[1] + (p[2] ? '?' + p[2] : ''), u: purl(v, p), d: nx ? sdur(nx[0] - p[0]) : '', tt: p[3] || '' }); });
					v._clicks.forEach(function (c) { st2.push({ k: c.ty === 'download' ? 'dl' : 'ex', t: c.t, x: c.u, u: c.u }); });
					v.e.forEach(function (e) { if ((e[1] === 'outbound' || e[1] === 'download') && v._clicks.some(function (c) { return c.ty === e[1]; })) return; st2.push({ k: 'ev', t: e[0], x: e[1] }); });
					st2.sort(function (a, b) { return a.t - b.t; });
					return { no: v._no, t0: v.t0, t1: v.t1, n: v.n, len: v.n > 1 ? dur(v._len) : '', src: CH[v._src.ch] + (v._src.name ? ' · ' + v._src.name : ''), place: v._place || '', cc: v.cc || '', sys: sys1(v) + ' · ' + sys2(v) + (v.sc ? ' · ' + v.sc : ''),
						ip: withIp && v.x && v.x.ip ? (v.x.isp ? v.x.isp + ' ' : '') + '(' + v.x.ip + ')' : '', st: st2 };
				}) };
		}
		dialog('<h3>Share this visitor’s log</h3><div data-body></div>', function (box, close) {
			var body = box.querySelector('[data-body]'), one = !!sel;
			function draw() {
				body.innerHTML = S.url
					? '<p class="mut" style="margin:0 0 8px;font-size:13px">Anyone with this link can read this log without signing in. It is a copy made when the link was created and stays until you stop sharing.' + opensLine(S.op) + '</p>' +
						'<input class="cbv-in" readonly value="' + esc(S.url) + '" aria-label="Link to this log">' +
						'<div class="acts"><button class="cbv-btn" data-ls="stop" style="margin-right:auto">Stop sharing</button>' + (navigator.share ? '<button class="cbv-btn" data-ls="send">Share…</button>' : '') + '<button class="cbv-btn pri" data-ls="copy">Copy link</button></div>'
					: (sel && vs.length > 1 ? '<label class="chk"><input type="radio" name="ls-w" value="one"' + (one ? ' checked' : '') + '> Session #' + sel._no + ' only (' + esc(fdm(sel.t0)) + ')</label><label class="chk"><input type="radio" name="ls-w" value="all"' + (one ? '' : ' checked') + '> All ' + vs.length + ' sessions</label>' : '<p class="mut" style="margin:0;font-size:13px">' + (vs.length > 1 ? 'All ' + vs.length + ' sessions of this visitor.' : 'This visitor’s session.') + '</p>') +
						'<label class="chk" style="margin-top:14px"><input type="checkbox" id="ls-ip"> Show the IP address and provider</label>' +
						(lbl ? '<label class="chk"><input type="checkbox" id="ls-lb"> Show the label “' + esc(lbl) + '”</label>' : '') +
						'<p class="mut" style="font-size:12.5px;margin:12px 0 0">The link shows the pages seen with their times, where the visitor came from, the place and the device.</p>' +
						'<div class="acts"><button class="cbv-btn" data-close>Cancel</button><button class="cbv-btn pri" data-ls="link"' + (S.busy ? ' disabled' : '') + '>Make a link</button></div>';
			}
			function copy() { try { navigator.clipboard.writeText(S.url).then(function () { toast('Link copied'); }, pick); } catch (e) { pick(); } }
			function pick() { var i = body.querySelector('input.cbv-in'); if (i) { i.focus(); i.select(); } }
			function peek() { api('logshare', { method: 'POST', body: { want: 'peek', key: key(one) } }).then(function (r) { if (!document.body.contains(box)) return; S.tok = r.token || ''; S.url = r.url || ''; S.op = r.opens || null; if (S.url) draw(); }).catch(function () {}); }
			box.addEventListener('change', function (e) { if (e.target.name === 'ls-w') { one = e.target.value === 'one'; peek(); } });
			box.addEventListener('click', function (e) {
				var t = e.target.closest('[data-ls]'), k = t && t.dataset.ls;
				if (!k) { if (e.target.tagName === 'INPUT' && e.target.readOnly) e.target.select(); if (e.target.closest('[data-opens]')) close(); return; }
				if (k === 'link' && !S.busy) {
					var ip = box.querySelector('#ls-ip').checked, lb = box.querySelector('#ls-lb'); S.busy = true;
					api('logshare', { method: 'POST', body: { want: 'link', key: key(one), log: build(one, ip, !!(lb && lb.checked)) } }).then(function (r) { S.busy = false; S.tok = r.token; S.url = r.url; S.op = r.opens || null; draw(); copy(); }).catch(function (e2) { S.busy = false; toast(e2.message || 'That did not work.'); });
				} else if (k === 'copy') copy();
				else if (k === 'send') navigator.share({ title: 'Visitor log', url: S.url }).catch(function () {});
				else if (k === 'stop') api('logunshare', { method: 'POST', body: { token: S.tok } }).then(function () { S.tok = ''; S.url = ''; draw(); toast('The link no longer works'); }).catch(function (e2) { toast(e2.message); });
			});
			draw(); peek();
		});
	}
	VIEWS.visitor = function () {
		var q = st.q;
		return api('visitor?site=' + encodeURIComponent(q.s || '') + '&sid=' + encodeURIComponent(q.sid || '') + '&vid=' + encodeURIComponent(q.vid || '')).then(function (j) {
			LABELS = j.labels || {};
			var d = prep({ visits: j.visits, clicks: j.clicks, labels: j.labels });
			var vs = d.visits.slice().sort(function (a, b) { return a.t0 - b.t0; });
			vs.forEach(function (v, i) { v._no = i + 1; VIS[v.id] = v; });
			if (!vs.length) return head('Magnify Visitor', '') + '<div class="cbv-body-in"><div class="cbv-empty">No visits found for this visitor in the last 92 days.</div></div>';
			var last = vs[vs.length - 1], first = vs[0];
			var selId = q.v && vs.some(function (v) { return v.id === q.v; }) ? q.v : last.id;
			var lbl = vs.filter(function (v) { return v._lbl; }).map(function (v) { return v._lbl; })[0] || '';
			var x = vs.filter(function (v) { return v.x; }).map(function (v) { return v.x; }).pop() || null;
			var tot = vs.reduce(function (a, v) { return a + v.n; }, 0);
			var selOld = vs.length > 9 && vs.slice(0, vs.length - 8).some(function (v) { return v.id === selId; });
			var tabs = '<div class="cbv-sesstabs' + (selOld ? ' all' : '') + '">' + vs.slice().reverse().map(function (v, i) { return '<button data-ses="' + esc(v.id) + '" class="' + (v.id === selId ? 'on' : '') + (vs.length > 9 && i >= 8 ? ' more' : '') + '">#' + v._no + ' · ' + esc(fdm(v.t0)) + '</button>'; }).join('') +
				(vs.length > 9 ? '<button data-sesmore class="lnk">+ ' + (vs.length - 8) + ' older</button>' : '') + (vs.length > 1 ? '<button data-ses="all">All sessions</button>' : '') + '</div>';
			var ses = function (v) {
				return '<section class="cbv-card" data-sesbox="' + esc(v.id) + '"' + (v.id === selId ? '' : ' hidden') + ' style="margin-bottom:8px"><header><h3>Session #' + v._no + '</h3>' + convBadges(v) + (v.rp ? '<button class="cbv-btn pri" data-replay="' + esc(v.id) + '">' + ic('play') + 'Watch replay</button>' : '') + '</header><div class="inner">' +
					'<dl class="cbv-kv" style="margin-bottom:10px"><dt>When</dt><dd>' + esc(fds(v.t0)) + ' → ' + esc(ftm(v.t1)) + '</dd><dt>Length</dt><dd>' + (v.n > 1 ? esc(dur(v._len)) : 'one page') + ' · ' + nf(v.n) + ' page' + (v.n === 1 ? '' : 's') + '</dd>' +
					'<dt>ISP / IP</dt><dd>' + (v.x && v.x.ip ? esc(v.x.isp || '') + ' (' + esc(v.x.ip) + ')' : '<span class="mut">not recorded</span>') + '</dd><dt>Location</dt><dd><span class="cbv-flag">' + flag(v.cc) + '</span>' + esc(v._place) + '</dd>' +
					'<dt>Source</dt><dd>' + esc(CH[v._src.ch]) + (v._src.name ? ' · ' + esc(v._src.name) : '') + '</dd><dt>Referrer</dt><dd>' + refHtml(v) + '</dd></dl>' +
					steps(v, 1) + '</div></section>';
			};
			after(function (m) {
				m.querySelector('.cbv-sesstabs').addEventListener('click', function (e) {
					if (e.target.closest('[data-sesmore]')) { this.classList.add('all'); return; }
					var b = e.target.closest('[data-ses]'); if (!b) return;
					$$('.cbv-sesstabs button', m).forEach(function (x) { x.classList.toggle('on', x === b); });
					$$('[data-sesbox]', m).forEach(function (s) { s.hidden = b.dataset.ses !== 'all' && s.dataset.sesbox !== b.dataset.ses; });
				});
				var lb = m.querySelector('[data-mlabel]');
				if (lb) lb.addEventListener('click', function () { labelDialog(last, function () { render(); }); });
				var shb = m.querySelector('[data-logshare]');
				if (shb) shb.addEventListener('click', function () { var on = m.querySelector('.cbv-sesstabs button.on'); logShare(vs, on && on.dataset.ses !== 'all' ? on.dataset.ses : (vs.length === 1 ? vs[0].id : ''), lbl, q); });
				drawMap(m.querySelector('[data-mapbox]'), [last]);
				onExport(m, function () { var rows = [['Session', 'Time', 'Type', 'URL', 'Title']]; vs.forEach(function (v) { if (v.r) rows.push([v._no, fdt(v.t0), 'referrer', v._ref, '']); v.p.forEach(function (p) { rows.push([v._no, fdt(p[0]), 'page', purl(v, p), p[3]]); }); v._clicks.forEach(function (c) { rows.push([v._no, fdt(c.t), c.ty, c.u, '']); }); }); csv('visitor-' + (lbl || last.sid.slice(0, 8)), rows); });
			});
			var ips = (j.ips || []).map(function (i) { return '<div>' + esc(i.ip) + ' <span class="mut">· ' + esc(i.isp || '') + ' · ' + esc(fdm(i.last)) + '</span> <a href="' + esc(href('ip', { ip: i.ip })) + '">lookup</a></div>'; }).join('') || '<span class="mut">not recorded</span>';
			return head('Magnify Visitor' + (lbl ? ' · ' + lbl : ''), esc(shortSite(last.s)) + ' · ' + nf(vs.length) + ' session' + (vs.length === 1 ? '' : 's') + ' in the last 92 days', '<a class="cbv-btn" href="' + esc(href('activity')) + '" data-back>‹ Back</a><button class="cbv-btn" data-logshare title="Share this visitor’s log with a link">' + ic('share') + 'Share</button><button class="cbv-btn pri" data-mlabel>' + ic('tag') + (lbl ? 'Edit label' : 'Label this visitor') + '</button>' + exportBtn()) +
				'<div class="cbv-body-in"><div class="cbv-mag"><div>' + tabs + vs.slice().reverse().map(ses).join('') + '</div><aside>' +
				'<div class="cbv-mapbox" data-mapbox></div><section class="cbv-card" style="margin-top:12px"><div class="inner"><dl class="cbv-kv">' +
				(lbl ? '<dt>Label</dt><dd><b>' + esc(lbl) + '</b></dd>' : '') +
				'<dt>Total sessions</dt><dd>' + nf(vs.length) + ' <span class="mut">(' + nf(tot) + ' page views)</span></dd><dt>First seen</dt><dd>' + esc(fds(first.t0)) + '</dd><dt>Last seen</dt><dd>' + esc(fds(last.t1)) + '</dd>' +
				'<dt>Initial referrer</dt><dd>' + (first.r ? link(first._ref) : '<span class="mut">(No referring link)</span>') + '</dd>' +
				'<dt>ISP</dt><dd>' + esc(x && x.isp || '–') + '</dd><dt>IP addresses</dt><dd>' + ips + '</dd>' +
				'<dt>Location</dt><dd><span class="cbv-flag">' + flag(last.cc) + '</span>' + esc(last._place) + '</dd>' +
				'<dt>Browser</dt><dd>' + esc(x && x.br || bname(last.b)) + '</dd><dt>OS</dt><dd>' + esc(x && x.osv || last.os) + '</dd><dt>Device</dt><dd>' + esc(sys2(last)) + ' · ' + esc(platform(last.dv)) + '</dd>' +
				'<dt>Resolution</dt><dd>' + esc(last.sc) + '</dd><dt>Language</dt><dd>' + esc(last.lg) + '</dd>' +
				(x && x.vid ? '<dt>Visitor id</dt><dd class="mut" style="font-size:12px">' + esc(x.vid) + '</dd>' : '') + '</dl></div></section></aside></div></div>';
		});
	};

	function tiles(list) { return '<div class="cbv-tiles">' + list.map(function (x) { return '<div class="cbv-tile"' + (x[2] ? ' title="' + esc(x[2]) + '"' : '') + '><small>' + x[0] + '</small><b>' + x[1] + '</b></div>'; }).join('') + '</div>'; }
	function card(title, inner, right, wide) { return '<section class="cbv-card' + (wide ? ' wide' : '') + '"><header><h3>' + esc(title) + '</h3>' + (right || '') + '</header><div class="inner">' + inner + '</div></section>'; }
	function allPages(vs) { return [].concat.apply([], vs.map(function (v) { return v.p.map(function (p) { return pkey(v, p); }); })); }

	/* ---------- Realtime: the last 30 minutes, refreshed every 15 seconds ---------- */
	VIEWS.realtime = function () {
		return api('visits?site=' + st.site + '&mins=30').then(function (j) {
			var d = prep(j), now = j.now || Date.now(), vs = applyF(d.visits), mins = [], feed = [];
			LABELS = j.labels || {};
			for (var i = 0; i < 30; i++) mins.push(0);
			vs.forEach(function (v) {
				VIS[v.id] = v;
				v.p.forEach(function (p, n) { var ago = Math.floor((now - p[0]) / 60000); if (ago >= 0 && ago < 30) { mins[29 - ago]++; feed.push([p, v, n]); } });
			});
			feed.sort(function (a, b) { return b[0][0] - a[0][0]; });
			var live = vs.filter(function (v) { return now - v.t1 < 5 * 60000; });
			var mx = Math.max.apply(null, mins.concat([1])), pvs = feed.length;
			var bars = '<div class="cbv-bars" role="img" aria-label="Page views per minute, last 30 minutes">' + mins.map(function (n, i) { var ago = 29 - i; return '<i title="' + (ago ? ago + ' min ago' : 'this minute') + ': ' + n + ' page view' + (n === 1 ? '' : 's') + '"><b style="height:' + (n ? Math.max(4, n / mx * 100) : 0).toFixed(0) + '%"></b></i>'; }).join('') + '</div><div class="cbv-barx"><span>30 min ago</span><span>now</span></div>';
			var nowPages = count(live, function (v) { return v._exit ? pkey(v, v._exit) : null; });
			return head('Realtime', 'The last 30 minutes · updates every 15 seconds', filtersBtn() + liveBtn()) + '<div class="cbv-body-in">' +
				tiles([['Online now', nf(live.length), 'Sessions active in the last 5 minutes'], ['Visitors · 30 min', nf(visitorsOf(vs))], ['Page views · 30 min', nf(pvs)], ['Countries', nf(count(vs, function (v) { return v.cc || null; }).length)]]) +
				'<div class="cbv-grid2">' + card('Page views per minute', bars, '', 1) +
				card('On these pages now', topTable(nowPages, live.length, { h: 'Page', c: 'Visitors', limit: 10, fmt: pageFmt, empty: 'Nobody is on the site this minute.' })) +
				card('Where they came from', topTable(count(vs, function (v) { return v._src.ch === 'direct' ? 'Direct' : (v._src.name || CH[v._src.ch]); }), vs.length, { h: 'Source', c: 'Sessions', limit: 10, empty: 'No visits in the last 30 minutes.' })) +
				card('Where they are', topTable(count(vs, function (v) { return v._place || null; }), vs.length, { h: 'Place', c: 'Sessions', limit: 10, empty: 'No visits in the last 30 minutes.' })) +
				card('Devices', topTable(count(vs, function (v) { return sys2(v); }), vs.length, { h: 'Device', c: 'Sessions', limit: 10, empty: 'No visits in the last 30 minutes.' })) +
				card('Page views as they happen', fullTable(['Time', 'Page', 'Visitor', 'From'], feed.slice(0, 60).map(function (x) { var p = x[0], v = x[1]; return [esc(ftm(p[0])) + (st.site === 'all' ? ' <span class="cbv-site">' + esc(shortSite(p[4] || v.s)) + '</span>' : ''), (p[3] ? '<span class="pt">' + esc(p[3]) + '</span> ' : '') + link(purl(v, p), p[1], 'url'), visitorCell(v), x[2] === 0 && v.r ? esc(v._src.name || v._src.d) : '<span class="mut nw">' + (x[2] === 0 ? 'direct' : 'next page') + '</span>']; }), { num: false, resp: true, empty: 'No page views in the last 30 minutes.' }), '', 1) +
				'</div></div>';
		});
	};

	/* ---------- Boards: saved pages of panels ---------- */
	var BOARDS = null;
	function loadBoards() { return BOARDS ? Promise.resolve(BOARDS) : api('boards').then(function (j) { BOARDS = j.boards || []; return BOARDS; }); }
	function saveBoards() { return api('boards', { method: 'POST', body: { boards: BOARDS } }).then(function (j) { BOARDS = j.boards; }).catch(function (e) { toast(e.message || 'Could not save'); }); }
	var PANELS = {
		tiles: ['Totals', function (vs) { return tiles([['Page views', nf(pvOf(vs))], ['Sessions', nf(vs.length)], ['Visitors', nf(visitorsOf(vs))], ['New visitors', nf(newOf(vs))]]); }],
		chart: ['Chart', function (vs, all, i) { return '<div class="cbv-chartbox" style="height:210px"><canvas data-bchart="' + i + '"></canvas></div>'; }],
		pages: ['Top pages', function (vs) { return topTable(count(allPages(vs), function (k) { return k; }), pvOf(vs), { h: 'Page', c: 'Views', limit: 10, fmt: pageFmt }); }],
		entry: ['Entry pages', function (vs) { return topTable(count(vs, function (v) { return v._entry ? pkey(v, v._entry) : null; }), vs.length, { h: 'Page', c: 'Sessions', limit: 10, fmt: pageFmt }); }],
		sources: ['Traffic sources', function (vs) { return topTable(count(vs, function (v) { return CH[v._src.ch]; }), vs.length, { h: 'Source', c: 'Sessions' }); }],
		referrers: ['Referrers', function (vs) { return topTable(count(vs, function (v) { return v._src.ch !== 'direct' && v._src.d ? v._src.d : null; }), vs.length, { h: 'Referrer', c: 'Sessions', limit: 10 }); }],
		utm: ['Ad source (utm_source / medium)', function (vs) { return topTable(count(vs, function (v) { var q = v._src.q; return q.utm_source || q.utm_medium ? (q.utm_source || '(none)') + ' / ' + (q.utm_medium || '(none)') : null; }), vs.length, { h: 'Source / Medium', c: 'Sessions', limit: 10, empty: 'No tagged links in this range.' }); }],
		campaigns: ['Campaigns', function (vs) { return topTable(count(vs, function (v) { var q = v._src.q; return q.utm_campaign || (q.gad_campaignid ? 'Google Ads #' + q.gad_campaignid : null); }), vs.length, { h: 'Campaign', c: 'Sessions', limit: 10, empty: 'No campaigns in this range.' }); }],
		countries: ['Countries', function (vs) { return topTable(count(vs, function (v) { return v.cc || null; }), vs.length, { h: 'Country', c: 'Sessions', limit: 10, fmt: function (k) { return '<span class="cbv-flag">' + flag(k) + '</span>' + esc(cname(k)); } }); }],
		cities: ['Cities', function (vs) { return topTable(count(vs, function (v) { return v.ct ? v.ct + (v.rg ? ', ' + rname(v.rg) : '') : null; }), vs.length, { h: 'City', c: 'Sessions', limit: 10 }); }],
		devices: ['Devices', function (vs) { return topTable(count(vs, function (v) { return platform(v.dv); }), vs.length, { h: 'Device', c: 'Sessions' }); }],
		browsers: ['Browsers', function (vs) { return topTable(count(vs, function (v) { return bname(v.b); }), vs.length, { h: 'Browser', c: 'Sessions', limit: 8 }); }],
		goals: ['Conversions', function (vs) { return '<table class="cbv-tbl"><thead><tr><th>Goal</th><th class="n">Sessions</th><th class="n">Rate</th></tr></thead><tbody>' + GOALS.map(function (g) { var n = vs.filter(function (v) { return v._conv.indexOf(g.id) >= 0; }).length; return '<tr><td>' + esc(g.n) + '</td><td class="n">' + nf(n) + '</td><td class="n">' + pct(n, vs.length) + '</td></tr>'; }).join('') + '</tbody></table>'; }],
		events: ['Events', function (vs) { var ev = [].concat.apply([], vs.map(function (v) { return v._evn; })); return topTable(count(ev, function (k) { return k; }), ev.length, { h: 'Event', c: 'Times', limit: 15, empty: 'No events in this range.' }); }],
		exits: ['Exit links', function (vs, all) { var c = count(all.clicks.filter(function (c) { return c.ty === 'outbound'; }), function (c) { return c.u; }); return topTable(c, c.reduce(function (a, x) { return a + x[1]; }, 0), { h: 'Link', c: 'Clicks', limit: 10, fmt: function (k) { return link(k, k.replace(/^https?:\/\/(www\.)?/, '')); }, empty: 'No exit-link clicks in this range.' }); }],
		downloads: ['Downloads', function (vs, all) { var c = count(all.clicks.filter(function (c) { return c.ty === 'download'; }), function (c) { return c.u; }); return topTable(c, c.reduce(function (a, x) { return a + x[1]; }, 0), { h: 'File', c: 'Clicks', limit: 10, fmt: function (k) { return link(k, k.replace(/^https?:\/\/(www\.)?/, '')); }, empty: 'No downloads in this range.' }); }]
	};
	function daysOf(r) { var keep = st.r; st.r = r === 'custom' ? '7d' : r; var d = rangeDays(); st.r = keep; return d; }
	VIEWS.boards = function () {
		return loadBoards().then(function (bs) {
			var b = bs.filter(function (x) { return x.id === st.q.b; })[0] || bs[0], edit = st.q.edit === '1';
			var pick = '<select class="cbv-sel" data-bpick aria-label="Board">' + bs.map(function (x) { return '<option value="' + esc(x.id) + '"' + (b && x.id === b.id ? ' selected' : '') + '>' + esc(x.n) + '</option>'; }).join('') + '</select>';
			var bind = function (cds) {
				after(function (main) {
					(cds || []).forEach(function (cd, i) { var c = $('[data-bchart="' + i + '"]', main); if (c && cd) drawChart(c, cd); });
					var sel = $('[data-bpick]', main); if (sel) sel.addEventListener('change', function () { go('boards', { b: this.value, f: '' }); });
					var br = $('[data-brange]', main); if (br) br.addEventListener('change', function () { b.r = this.value; saveBoards().then(function () { render(); }); });
					main.addEventListener('click', function (e) {
						var x = e.target.closest('[data-bop]'); if (!x) return;
						var op = x.dataset.bop, i = +x.dataset.i;
						if (op === 'edit') return go('boards', { b: b.id, edit: edit ? '' : '1' });
						if (op === 'new') { var n = prompt('Name for the new board', 'New board'); if (!n) return; var nb = { id: 'b' + Date.now().toString(36), n: n.trim().slice(0, 60), r: '7d', p: [{ t: 'tiles', s: 'all', w: 2 }, { t: 'chart', s: 'all', w: 2 }] }; BOARDS.push(nb); return saveBoards().then(function () { go('boards', { b: nb.id, edit: '1' }); }); }
						if (!b) return;
						if (op === 'rename') { var n2 = prompt('Board name', b.n); if (!n2) return; b.n = n2.trim().slice(0, 60); }
						else if (op === 'delete') { if (!confirm('Delete the board “' + b.n + '”?')) return; BOARDS = BOARDS.filter(function (y) { return y !== b; }); return saveBoards().then(function () { go('boards', { b: '', edit: '' }); }); }
						else if (op === 'add') return panelDialog(b);
						else if (op === 'del') b.p.splice(i, 1);
						else if (op === 'up' && i > 0) b.p.splice(i - 1, 0, b.p.splice(i, 1)[0]);
						else if (op === 'down' && i < b.p.length - 1) b.p.splice(i + 1, 0, b.p.splice(i, 1)[0]);
						else if (op === 'wide') b.p[i].w = b.p[i].w === 2 ? 1 : 2;
						else return;
						saveBoards().then(function () { render(); });
					});
				});
			};
			if (!b) { bind(); return head('Boards', 'A board is a page of panels you choose.', '<button class="cbv-btn pri" data-bop="new">New board</button>') + '<div class="cbv-body-in"><div class="cbv-empty">No boards yet.</div></div>'; }
			var d = daysOf(b.r), sites = {};
			b.p.forEach(function (p) { sites[SITES[p.s] ? p.s : 'all'] = 1; });
			var keys = Object.keys(sites);
			return Promise.all(keys.map(function (k) { return load({ site: k, from: d[0], to: d[1] }); })).then(function (res) {
				var data = {}; keys.forEach(function (k, i) { data[k] = res[i]; });
				var cds = [];
				var cards = b.p.map(function (p, i) {
					var P = PANELS[p.t]; if (!P) return '';
					var sk = SITES[p.s] ? p.s : 'all', all = data[sk], vs = all.visits;
					if (p.t === 'chart') cds[i] = chartData(vs, d[0], d[1]);
					var ctl = edit ? '<span class="cbv-bctl"><button data-bop="up" data-i="' + i + '" title="Move up" aria-label="Move up">↑</button><button data-bop="down" data-i="' + i + '" title="Move down" aria-label="Move down">↓</button><button data-bop="wide" data-i="' + i + '" title="Full width or half">⇔</button><button data-bop="del" data-i="' + i + '" title="Remove this panel" aria-label="Remove">✕</button></span>' : '<a href="' + esc(href('summary', { site: sk, f: '' })) + '">' + esc(sk === 'all' ? 'All sites' : SITES[sk].name) + ' ›</a>';
					return card(P[0] + (edit ? ' · ' + (sk === 'all' ? 'All sites' : SITES[sk].name) : ''), P[1](vs, all, i), ctl, p.w === 2);
				}).join('');
				bind(cds);
				var rs = '<select class="cbv-sel" data-brange aria-label="Date range">' + RANGES.filter(function (x) { return x[0] !== 'custom'; }).map(function (x) { return '<option value="' + x[0] + '"' + (b.r === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>';
				return head(b.n, esc(d[0] === d[1] ? wdLabel(d[0]) : dayLabel(d[0]) + ' – ' + dayLabel(d[1])), pick + rs + (edit ? '<button class="cbv-btn pri" data-bop="add">Add panel</button><button class="cbv-btn" data-bop="rename">Rename</button><button class="cbv-btn" data-bop="delete">Delete board</button><button class="cbv-btn" data-bop="edit">Done</button>' : '<button class="cbv-btn" data-bop="edit">Edit board</button><button class="cbv-btn" data-bop="new">New board</button>')) +
					'<div class="cbv-body-in"><div class="cbv-grid2 cbv-board" style="margin-top:0">' + (cards || '<div class="cbv-empty">This board is empty. Press Edit board, then Add panel.</div>') + '</div></div>';
			});
		});
	};
	function panelDialog(b) {
		dialog('<h3>Add a panel</h3><label>What it shows</label><select class="cbv-sel" id="pn-t">' + Object.keys(PANELS).map(function (k) { return '<option value="' + k + '">' + esc(PANELS[k][0]) + '</option>'; }).join('') + '</select>' +
			'<label>Site</label><select class="cbv-sel" id="pn-s"><option value="all">All sites</option>' + C.sites.map(function (s) { return '<option value="' + s.k + '">' + esc(s.name) + '</option>'; }).join('') + '</select>' +
			'<label class="chk"><input type="checkbox" id="pn-w"> Full width</label><div class="acts"><button class="cbv-btn" data-close>Cancel</button><button class="cbv-btn pri" id="pn-ok">Add</button></div>', function (box, close) {
			box.querySelector('#pn-ok').addEventListener('click', function () { b.p.push({ t: box.querySelector('#pn-t').value, s: box.querySelector('#pn-s').value, w: box.querySelector('#pn-w').checked ? 2 : 1 }); close(); saveBoards().then(function () { render(); }); });
		});
	}

	/* ---------- Links (short links that count clicks) and Pixels (invisible images that count views) ---------- */
	function copyBtn(text) { return '<button class="cbv-btn" data-copy="' + esc(text) + '">Copy</button>'; }
	function linkDialog(kind, cur) {
		var L = kind === 'l';
		dialog('<h3>' + (cur ? 'Edit ' : 'New ') + (L ? 'link' : 'pixel') + '</h3><label for="lk-n">Name</label><input class="cbv-in" id="lk-n" maxlength="120" value="' + esc(cur ? cur.name : '') + '" placeholder="' + (L ? 'e.g. Chanukah flyer QR code' : 'e.g. December newsletter') + '">' +
			(L ? '<label for="lk-u">Goes to</label><input class="cbv-in" id="lk-u" value="' + esc(cur ? cur.url : '') + '" placeholder="https://…" autocapitalize="none" spellcheck="false">' : '') +
			'<label for="lk-s">Short name <span class="mut" style="font-weight:400">(optional: letters, numbers, dashes)</span></label><input class="cbv-in" id="lk-s" maxlength="40" value="' + esc(cur ? cur.slug : '') + '" placeholder="made for you if left empty" autocapitalize="none" spellcheck="false">' +
			'<div class="acts"><button class="cbv-btn" data-close>Cancel</button><button class="cbv-btn pri" id="lk-ok">Save</button></div>', function (box, close) {
			var n = box.querySelector('#lk-n'); n.focus();
			function ok() {
				api('links', { method: 'POST', body: { op: 'save', kind: kind, id: cur ? cur.id : 0, name: n.value.trim(), url: L ? box.querySelector('#lk-u').value.trim() : '', slug: box.querySelector('#lk-s').value.trim() } })
					.then(function () { close(); render(); }).catch(function (e) { toast(e.message || 'Could not save'); });
			}
			box.querySelector('#lk-ok').addEventListener('click', ok);
			box.addEventListener('keydown', function (e) { if (e.key === 'Enter') ok(); });
		});
	}
	function linksView(kind) {
		var SH = kind === 's', L = kind !== 'p', word = SH ? 'shared link' : L ? 'link' : 'pixel', view = SH ? 'shared' : L ? 'links' : 'pixels', CL = SH ? 'Opens' : L ? 'Clicks' : 'Views';
		return function () {
			var bindCopy = function (main) { main.addEventListener('click', function (e) { var c = e.target.closest('[data-copy]'); if (!c) return; try { navigator.clipboard.writeText(c.dataset.copy).then(function () { toast('Copied'); }); } catch (x) { prompt('Copy:', c.dataset.copy); } }); };
			if (st.q.l) {
				var d = rangeDays();
				return api('linkstats?id=' + encodeURIComponent(st.q.l) + '&from=' + d[0] + '&to=' + d[1]).then(function (j) {
					var h = j.hits, l = j.link, people = {}; h.forEach(function (x) { people[x[1]] = 1; });
					var days = {}; for (var dd = d[0], i = 0; dd <= d[1] && i < 400; dd = ymdAdd(dd, 1), i++) days[dd] = 0;
					h.forEach(function (x) { var k = ymd(x[0]); if (k in days) days[k]++; });
					var dayRows = Object.keys(days).map(function (k) { return [wdLabel(k), days[k]]; });
					var img = '<img src="' + l.href + '" width="1" height="1" alt="">';
					after(function (main) { bindCopy(main); onExport(main, function () { csv(view + '-' + l.slug, [['Time', 'Country', 'Region', 'City', 'Browser', 'System', 'Device', 'Came from']].concat(h.map(function (x) { return [fdt(x[0]), x[2], x[3], x[4], bname(x[5]), x[6], x[7], x[8]]; }))); }); });
					return head(l.name, esc(rangeLabel()) + ' · ' + nf(h.length) + ' ' + CL.toLowerCase(), '<a class="cbv-btn" href="' + esc(href(view, { l: '' })) + '">‹ All ' + word + 's</a>' + rangeSel() + exportBtn()) + '<div class="cbv-body-in">' +
						'<div class="cbv-panel pad cbv-copyrow"><code>' + esc(L ? l.href : img) + '</code>' + copyBtn(L ? l.href : img) + (SH ? '<span class="mut">' + (l.kind === 'r' ? 'A shared replay.' : 'A shared visitor log.') + ' Your own opens, while signed in, are not counted.</span>' : L ? '<span class="mut">goes to ' + link(l.url) + '</span>' : '<span class="mut">Paste this into the email or page you want to count.</span>') + '</div>' +
						'<div style="margin-top:12px">' + tiles([[CL, nf(h.length)], ['People', nf(Object.keys(people).length), 'Different IP addresses'], ['Today', nf(days[today()] || 0)], ['Countries', nf(count(h, function (x) { return x[2] || null; }).length)]]) + '</div>' +
						'<div class="cbv-grid2">' + card('By day', topTable(dayRows, h.length, { h: 'Day', c: CL })) +
						card('Where they are', topTable(count(h, function (x) { return [x[4], rname(x[3]), cname(x[2])].filter(Boolean).join(', ') || null; }), h.length, { h: 'Place', c: CL, limit: 12, empty: 'Nothing in this range yet.' })) +
						card('Came from', topTable(count(h, function (x) { return x[8] || '(no referring page)'; }), h.length, { h: 'Site', c: CL, limit: 12 })) +
						card('Devices and browsers', topTable(count(h, function (x) { return (x[7] ? devName(x[7]) + ' · ' : '') + (x[5] === 'gmail' ? 'Gmail (opened in Gmail)' : bname(x[5])); }), h.length, { h: 'Device', c: CL, limit: 12 })) + '</div>' +
						(SH ? '<div style="margin-top:12px">' + card('Every open', fullTable(['Time', 'Place', 'Device', 'Came from'], h.slice(0, 200).map(function (x) { return [esc(fds(x[0])), '<span class="cbv-flag">' + flag(x[2]) + '</span>' + esc([x[4], rname(x[3]), cname(x[2])].filter(Boolean).join(', ') || 'Unknown'), esc((x[7] ? devName(x[7]) + ' · ' : '') + bname(x[5]) + (x[6] && x[6] !== 'unknown' ? ' / ' + x[6] : '')), esc(x[8] || '–')]; }), { resp: true, empty: 'Nobody has opened it in this range.' }), '', true) + '</div>' : '') + '</div>';
				});
			}
			return api('links').then(function (j) {
				var rows = j.rows.filter(function (r) { return SH ? r.kind === 'r' || r.kind === 'v' : r.kind === kind; }), by = {};
				rows.forEach(function (r) { by[r.id] = r; });
				after(function (main) {
					bindCopy(main);
					main.addEventListener('click', function (e) {
						var b = e.target.closest('[data-lk]'); if (!b) return;
						var op = b.dataset.lk, r = by[b.dataset.id];
						if (op === 'new') linkDialog(kind);
						else if (op === 'edit') linkDialog(kind, r);
						else if (op === 'stop') { if (confirm('Stop sharing “' + r.name + '”? The link stops working and its counts are removed.')) api(r.kind === 'r' ? 'unshare' : 'logunshare', { method: 'POST', body: { token: r.slug } }).then(function () { render(); }); }
						else if (op === 'del' && confirm('Delete the ' + word + ' “' + r.name + '” and its counts?' + (L ? ' The short address stops working.' : ''))) api('links', { method: 'POST', body: { op: 'delete', id: r.id } }).then(function () { render(); });
					});
				});
				var copyText = function (r) { return L ? r.href : '<img src="' + r.href + '" width="1" height="1" alt="">'; };
				if (SH) return head('Shared links', 'Replays and visitor logs you shared by link, and how often each was opened.', '', 'A replay is shared from the share button at the top of its player; a visitor’s log from the Share button on Magnify Visitor. Every open is counted with its time, place and device. Not counted: your own opens while signed in, search engines and link previews (WhatsApp, Facebook…). “Stop sharing” makes the link stop working and removes its counts.') +
					'<div class="cbv-body-in"><div class="cbv-panel">' + fullTable(['Shared', 'Link', 'Opens', 'People', 'Last 7 days', 'Last open', ''], rows.map(function (r) {
						return ['<a href="' + esc(href(view, { l: r.id })) + '"><b>' + esc(r.name) + '</b></a><div class="mut">shared ' + esc(fdm(r.created * 1000)) + '</div>',
							'<span class="cbv-copyrow"><code class="cbv-clip">' + esc(r.href.replace(/^https:\/\//, '').slice(0, 34)) + '…</code>' + copyBtn(r.href) + '</span>', nf(r.n), nf(r.u), nf(r.w), r.last ? esc(fdm(r.last)) : '<span class="mut">never</span>',
							'<a class="cbv-btn" href="' + esc(href(view, { l: r.id })) + '">Who opened it</a> <button class="cbv-btn" data-lk="stop" data-id="' + r.id + '">Stop sharing</button>'];
					}), { resp: true, empty: 'Nothing is shared. Open a replay and press the share button, or press Share on a visitor’s Magnify page.' }) + '</div></div>';
				return head(L ? 'Links' : 'Pixels', L ? 'Short addresses that count every click, then send the visitor on. Use one per flyer, QR code, email button or ad.' : 'Invisible images that count views where our tracker cannot run: an email, or a page on someone else’s site.', '<button class="cbv-btn pri" data-lk="new">New ' + word + '</button>',
					L ? 'Give each place you share a link its own short address, and you can see which one people used. A click by a search engine or a link preview (WhatsApp, Facebook…) is not counted.' : 'Put the pixel’s image tag in the email or page. Each time it is shown, one view is counted. Many mail apps load images through their own servers (Gmail) or only when the reader allows pictures, so email numbers are a guide, not an exact count.') +
					'<div class="cbv-body-in"><div class="cbv-panel">' + fullTable(['Name', L ? 'Short address' : 'Image tag', L ? 'Clicks' : 'Views', 'People', 'Last 7 days', L ? 'Last click' : 'Last view', ''], rows.map(function (r) {
						return ['<a href="' + esc(href(view, { l: r.id })) + '"><b>' + esc(r.name) + '</b></a>' + (L ? '<div class="mut cbv-clip">→ ' + esc(r.url.replace(/^https?:\/\/(www\.)?/, '')) + '</div>' : ''),
							'<span class="cbv-copyrow"><code>' + esc(L ? r.href.replace(/^https:\/\//, '') : '/p/' + r.slug + '.gif') + '</code>' + copyBtn(copyText(r)) + '</span>', nf(r.n), nf(r.u), nf(r.w), r.last ? esc(fdm(r.last)) : '<span class="mut">never</span>',
							'<a class="cbv-btn" href="' + esc(href(view, { l: r.id })) + '">Stats</a> <button class="cbv-btn" data-lk="edit" data-id="' + r.id + '">Edit</button> <button class="cbv-btn" data-lk="del" data-id="' + r.id + '">Delete</button>'];
					}), { resp: true, empty: 'No ' + word + 's yet. Press “New ' + word + '”.' }) + '</div></div>';
			});
		};
	}
	VIEWS.links = linksView('l');
	VIEWS.pixels = linksView('p');
	VIEWS.shared = linksView('s'); // replays and visitor logs shared by link, and who opened them (share.php)

	/* ---------- Keywords: what people typed into Google (Search Console), plus the few words other engines still pass along ---------- */
	function gscTable(rows, h, fmt, lim) {
		if (!rows.length) return '<div class="cbv-empty">Google has nothing for these days yet (its numbers arrive about two days late).</div>';
		var mx = Math.max.apply(null, rows.map(function (r) { return r[2]; }).concat([1]));
		return '<div class="cbv-scroll"><table class="cbv-tbl"><thead><tr><th>' + h + '</th><th class="n">Clicks</th><th class="n" title="Times we were shown in the results">Shown</th><th class="n" title="Average place in the results">Place</th></tr></thead><tbody>' +
			rows.slice(0, lim || rows.length).map(function (r) { return '<tr><td class="cbv-bar" style="--w:' + Math.max(1, r[2] / mx * 100).toFixed(1) + '%">' + (fmt ? fmt(r[0]) : esc(r[0])) + '</td><td class="n">' + nf(r[1]) + '</td><td class="n">' + nf(r[2]) + '</td><td class="n">' + r[3].toFixed(1) + '</td></tr>'; }).join('') + '</tbody></table></div>';
	}
	function gscLoad() { var d = rangeDays(); return api('gsc?site=' + st.site + '&from=' + d[0] + '&to=' + d[1]).catch(function (e) { return { ok: 0, why: e.message || 'Search Console could not be read.' }; }); }
	VIEWS['tr-keywords'] = function () {
		return Promise.all([loadRange(), gscLoad()]).then(function (r) {
			var vs = applyF(r[0].visits), g = r[1], kw = count(vs, function (v) { return v._src.kw || null; });
			var sum = function (i) { return (g.q || []).reduce(function (a, x) { return a + x[i]; }, 0); };
			after(function (main) { onExport(main, function () { csv('keywords-' + st.site + '-' + rangeDays().join('-'), [['Google search', 'Clicks', 'Shown', 'Average place']].concat(g.q || []).concat([[], ['Passed by other engines', 'Sessions']]).concat(kw)); }); });
			var pfmt = function (u) { return link(u, u.replace(/^https?:\/\/(www\.)?/, ''), 'url'); };
			return head('Keywords', esc(rangeLabel()), rangeSel() + exportBtn(), 'The first two lists come from <b>Google Search Console</b>: the real words people typed into Google, how often we were shown, how many clicked, and our average place in the results. Google’s numbers arrive about two days late and leave out very rare searches. The last list is the few words that Bing, DuckDuckGo, Yahoo or tagged ads still pass along with a visit.') +
				'<div class="cbv-body-in">' + (g.ok ? tiles([['Clicks from Google', nf(sum(1))], ['Times shown', nf(sum(2))], ['Different searches', nf(g.q.length)], ['Clicked of shown', pct(sum(1), sum(2))]]) +
					'<div class="cbv-grid2">' + card('What people searched on Google', gscTable(g.q, 'Search', null, 100)) + card('Pages they found', gscTable(g.p, 'Page', pfmt, 100)) + '</div>'
					: '<div class="cbv-panel pad mut">' + esc(g.why || 'Search Console is not available.') + '</div>') +
				'<div class="cbv-grid2">' + card('Words passed along by other search engines', '<div>' + topTable(kw, vs.length, { h: 'Keyword', c: 'Sessions', empty: 'None in this range — that is normal.' }) + '</div>') + '</div></div>';
		});
	};

	/* ---------- Settings / Help (filled by settings module) ---------- */
	VIEWS.settings = function () {
		return api('settings').then(function (s) { return window.CBV_SETTINGS ? window.CBV_SETTINGS(s, { head: head, esc: esc, api: api, toast: toast, render: render, setHide: setHide, after: after, $: $, $$: $$, SITES: SITES, C: C, fdm: fdm }) : head('Settings', '') + '<div class="cbv-body-in">Settings are not available.</div>'; });
	};
	VIEWS.help = function () {
		var H = [['Projects', 'Page views per site today, yesterday, this month and in total.'],
			['Summary', 'The tiles along the top are today so far: who is on the site now (last 5 minutes), page views, sessions, visitors, bounce rate and average visit; they refresh every minute. Today’s unfinished part of the chart is a dashed line. In Sources, Referrers, Countries, Regions and Cities, click a name to filter everything by it. Below the tiles: a chart for the range you pick, and the top pages, sources, systems, places, exit links, downloads and conversions. Every card has a “Full Report”.'],
			['Sessions, visitors', 'A <b>session</b> is one visit (it ends after 30 minutes without activity, and also at the top of each hour when the visitor opens a new page). A <b>visitor</b> is one person/device: our add-on keeps a random id in the browser, otherwise a monthly id is used.'],
			['Visitor Activity', 'One block per session, newest first. The round play button on the left shows only when that session has a replay. Click a block or the magnifier next to Total Sessions to see all of that visitor’s sessions and paths. The tag icon after the IP names the visitor. Day buttons and pages are along the bottom.'],
			['Filters', '“Add Filter” narrows any list or report. Each filter can include (=) or exclude (≠). Filters stay in the page address, so you can bookmark a filtered view.'],
			['IP / ISP / phone model', 'The provider and city come from files on this server (<a href="https://db-ip.com" target="_blank" rel="noopener">IP Geolocation by DB-IP</a>) or from Cloudflare if your site uses it. Nothing about a visitor is sent to anyone else.'],
			['Live', 'On Visitor Activity (in the menu right under Summary) and the Recent Activity lists, “Live” refreshes every 30 seconds; new or updated sessions flash blue.'],
			['Bots', 'Counted by WordPress on this website, because the recorder ignores bots. Pages answered by a cache are not counted.'],
			['Realtime', 'The last 30 minutes: who is on the site now, page views per minute, the pages being read, and each page view as it happens. Refreshes every 15 seconds.'],
			['Boards', 'A board is a page of panels you choose (totals, chart, top pages, sources, countries…), each for one site or all of them. Press Edit board to add, move or remove panels; New board starts another.'],
			['Links', 'A short address (' + esc(C.host) + '/q/…) that counts each click and then sends the visitor on. Make one for each flyer, QR code, ad or email button to see which one people used.'],
			['Pixels', 'An invisible image that counts a view where our tracker cannot run, such as an email. Paste its image tag into the email.'],
			['Keywords', 'The real words people typed into Google, from Google Search Console, about two days behind. Needs Google’s Site Kit plugin, connected.'],
			['One journey across our sites', 'When a visitor goes from one of our sites to another (same device, within 30 minutes), All sites shows it as one session: every site is named in the tag (“Main site → Hebrew School”), the pages of all of them are in order, and the recording plays through from one site to the next. With one site picked, that site’s part is shown and the tag still names the whole journey.'],
			['Notifications', 'Project Config → Alerts, Reports & API → Notifications on this device: a notification for every new visit, or only for labelled visitors you asked to be told about. Each phone or computer is switched on separately.'],
			['Replays & heatmaps', 'Sessions are recorded; the round play button plays the recording right here, and Recent Activity → Session Replays lists them all. Recordings are kept ' + (C.keep || 30) + ' days. The share button at the top of a recording makes a link anyone can open without signing in; Magnify Visitor has a Share button for that visitor’s log. Shared links lists them all with how often each was opened. Heatmaps shows where people click and how far they scroll on a page.'],
			['Click a row to see the people', 'In the reports, click a page, a source, a referring site, a country, a city, a campaign, a browser… and a screen opens with its numbers and every session in it, in the same blocks as Visitor Activity. The small arrow next to a page or link opens the page itself. Inside that screen, clicking a source or country narrows it (a filter chip appears on top; click the chip to remove it).'],
			['Exports', 'Every list and report has “Export CSV” for what is on screen (with filters).']];
		return head('Help', 'What each report means') + '<div class="cbv-body-in"><div class="cbv-panel pad">' + H.map(function (h) { return '<h3 class="cbv-h">' + esc(h[0]) + '</h3><p style="margin:0;color:var(--mut)">' + h[1] + '</p>'; }).join('') + '</div></div>';
	};

	/* deep links: /?site=cb&view=summary|activity|paths|pageviews|pages|sources (used in the report emails) */
	var VMAP = { pages: 'pages-top', sources: 'tr-sources', projects: 'projects' }, VREV = { 'pages-top': 'pages', 'tr-sources': 'sources' };
	(function () {
		if (location.hash.length > 2) return;
		var sp = new URLSearchParams(location.search), v = sp.get('view') || '', s = sp.get('site') || '';
		if (!v && !s) return;
		v = VMAP[v] || v;
		if (!VIEWS[v] || v === 'visitor') v = 'projects';
		history.replaceState(null, '', location.pathname + location.search + '#/' + v + (s && (SITES[s] || s === 'all') ? '?site=' + s : ''));
	})();
	function syncQuery() { // called by onRoute after each screen change
		if (!st) return;
		var v = VREV[st.view] || st.view;
		var qs = '?site=' + encodeURIComponent(st.site) + '&view=' + encodeURIComponent(v);
		if (!C.inAdmin && location.search !== qs) history.replaceState(null, '', location.pathname + qs + location.hash);
	}

	(function () {
		if (!('ontouchstart' in window)) return;
		var pill = null, y0 = 0, x0 = 0, dy = 0, on = false, busy = false, TH = 64;
		function mainEl() { return APP && $('.cbv-main', APP); }
		function el() {
			if (!pill) { pill = document.createElement('div'); pill.className = 'cbv-ptr'; pill.setAttribute('aria-hidden', 'true'); pill.innerHTML = '<i></i>'; document.body.appendChild(pill); }
			return pill;
		}
		function place(d) {
			var m = mainEl(), p = el();
			p.style.top = (m ? m.getBoundingClientRect().top : 0) + 'px';
			p.style.transform = 'translate(-50%,' + Math.round(Math.min(d, 100) - 46) + 'px) rotate(' + Math.round(d * 4) + 'deg)';
			p.style.opacity = Math.min(1, d / TH);
			p.classList.toggle('ready', d >= TH);
		}
		function hide() { dy = 0; if (pill) { pill.classList.remove('show', 'ready'); pill.style.opacity = 0; pill.style.transform = 'translate(-50%,-46px)'; } }
		document.addEventListener('touchstart', function (e) {
			var m = mainEl();
			on = !busy && !!m && e.touches.length === 1 && m.contains(e.target) && m.scrollTop <= 0 && !$('.cbv-dlg-bg') && !$('.cbv-rp-bg') && !APP.classList.contains('drawer');
			if (on) { dy = 0; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; }
		}, { passive: true });
		document.addEventListener('touchmove', function (e) {
			if (!on) return;
			var m = mainEl(), d = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
			if (!dy && (dx > Math.abs(d) || d < 0 || m.scrollTop > 0)) { if (Math.abs(d) > 8 || dx > 8) on = false; return; } // a side swipe or a scroll: not ours
			if (d <= 0) { hide(); return; }
			dy = d * 0.5;
			if (e.cancelable) e.preventDefault();
			el().classList.add('show');
			place(dy);
		}, { passive: false });
		function end() {
			if (!on) return;
			on = false;
			if (dy < TH) { hide(); return; }
			busy = true;
			var p = el(), done = false;
			p.classList.add('spin'); place(TH);
			var fin = function () { if (done) return; done = true; PULLING = false; busy = false; p.classList.remove('spin'); hide(); };
			PULLING = true;
			Promise.resolve(render(true)).then(fin, fin);
			setTimeout(fin, 20000); // never leave the arrow spinning
		}
		document.addEventListener('touchend', end);
		document.addEventListener('touchcancel', function () { on = false; hide(); });
	})();

	if ('serviceWorker' in navigator) {
		navigator.serviceWorker.addEventListener('message', function (e) {
			var d = e.data || {};
			if (!d.cbvGo) return;
			if (e.ports && e.ports[0]) e.ports[0].postMessage(1);
			var h = ''; try { h = new URL(d.cbvGo).hash; } catch (x) {}
			if (!h) return;
			APP.classList.remove('drawer');
			$$('.cbv-rp-bg .rpx').forEach(function (x) { x.click(); }); // closes a replay properly (stops the player)
			$$('.cbv-dlg-bg, .cbv-rp-bg').forEach(function (x) { x.remove(); });
			document.documentElement.style.overflow = '';
			if (location.hash === h) { render(false); return; }
			if (/^#\/?visitor/.test(h) && st.view !== 'activity') {
				var a = activityHash(), main = $('.cbv-main', APP);
				if (main && LASTH) SCR[LASTH] = main.scrollTop;
				history.pushState(null, '', location.pathname + location.search + a);
				LASTH = a; NAV.push(a);
			}
			location.hash = h;
		});
		var pid = ''; try { pid = localStorage.getItem('cbv_push_id') || ''; } catch (x) {}
		if (pid && window.caches) setTimeout(function () {
			api('push?id=' + encodeURIComponent(pid)).then(function (j) {
				if (j && j.on && j.k) return caches.open('cbv-push').then(function (c) { return c.match('/push-secret').then(function (r) { return r ? r.text() : ''; }).then(function (old) { if (old !== j.k) return c.put('/push-secret', new Response(j.k)); }); });
			}).catch(function () {});
		}, 3000);
	}

	LASTH = location.hash; NAV = [LASTH]; // the deep-link step above may have rewritten the address

	var GUARD = !C.inAdmin && (function () { try { return ['standalone', 'minimal-ui', 'fullscreen', 'window-controls-overlay'].some(function (m) { return matchMedia('(display-mode: ' + m + ')').matches; }) || navigator.standalone === true; } catch (x) { return false; } })();
	var base = location.pathname + location.search;
	if (/^#\/?visitor/.test(location.hash)) {
		parseHash();
		var vh = location.hash, ah = activityHash();
		history.replaceState(GUARD ? { cbvGuard: 1 } : null, '', base + ah);
		if (GUARD) history.pushState(null, '', base + ah);
		history.pushState(null, '', base + vh);
		NAV = [ah, vh]; LASTH = vh;
	} else if (GUARD) {
		history.replaceState({ cbvGuard: 1 }, '', location.href);
		history.pushState(null, '', location.href);
	}
	if (GUARD) window.addEventListener('popstate', function (e) {
		var old = $('.cbv-leave');
		if (!(e.state && e.state.cbvGuard)) { if (old) old.remove(); return; }
		// Back with something open on top: it closes that, the app stays where it was
		var open = APP.classList.contains('drawer') || $('.cbv-dlg-bg:not(.cbv-leave)') || $('.cbv-rp-bg') || popEl;
		if (open) {
			APP.classList.remove('drawer');
			$$('.cbv-rp-bg .rpx').forEach(function (x) { x.click(); });
			$$('.cbv-dlg-bg:not(.cbv-leave), .cbv-rp-bg').forEach(function (x) { x.remove(); });
			if (popEl) closePop();
			document.documentElement.style.overflow = '';
			history.forward();
			return;
		}
		if (!old) leaveAsk();
	});
	function leaveAsk() {
		var push = false; try { push = !!localStorage.getItem('cbv_push_id'); } catch (x) {}
		var bg = document.createElement('div');
		bg.className = 'cbv-dlg-bg cbv-leave';
		bg.innerHTML = '<div class="cbv-dlg" role="alertdialog" aria-modal="true" aria-labelledby="cbv-leave-h">' +
			'<h3 id="cbv-leave-h">Done for now?</h3><p class="cbv-leave-p">' +
			(push ? 'Chabad Stats will close. New visitors will still reach you as notifications.' : 'Chabad Stats will close. Visits keep counting while you’re away, and they’ll be here when you come back.') +
			'</p><div class="acts"><button type="button" class="cbv-btn" data-leave="go">Close app</button><button type="button" class="cbv-btn pri" data-leave="stay">Keep looking</button></div></div>';
		document.body.appendChild(bg);
		function stay() { bg.remove(); document.removeEventListener('keydown', esck); history.forward(); }
		function esck(e) { if (e.key === 'Escape') stay(); }
		document.addEventListener('keydown', esck);
		bg.addEventListener('click', function (e) {
			var b = e.target.closest('[data-leave]');
			if (e.target === bg || (b && b.dataset.leave === 'stay')) { stay(); return; }
			if (b) {
				try { window.close(); } catch (x) {}
				setTimeout(function () { // the phone did not let the page close itself: one more Back does it
					$('.cbv-leave-p', bg).textContent = 'Press your phone’s Back button once more and Chabad Stats closes.';
					b.remove();
				}, 400);
			}
		});
		setTimeout(function () { var s = $('[data-leave="stay"]', bg); if (s) s.focus(); }, 0);
	}
	render();
	syncQuery();
})();
