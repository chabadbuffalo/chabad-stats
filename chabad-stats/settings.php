<?php

if ( ! defined( 'ABSPATH' ) ) exit;

function cbv_default_goals() {
	return array(
		array( 'id' => 'donation', 'n' => 'Donation', 't' => 'event', 'm' => 'donation' ),
		array( 'id' => 'form', 'n' => 'Form sent', 't' => 'event', 'm' => 'form' ),
		array( 'id' => 'rsvp', 'n' => 'RSVP page', 't' => 'url', 'm' => 'rsvp' ),
		array( 'id' => 'download', 'n' => 'Download', 't' => 'event', 'm' => 'download' ),
		array( 'id' => 'outbound', 'n' => 'Exit link click', 't' => 'event', 'm' => 'outbound' ),
	);
}
function cbv_settings() {
	$s = get_option( 'cbv_settings' );
	$d = array( 'alert_to' => (string) get_option( 'admin_email' ), 'isp_alerts' => array(), 'report_to' => (string) get_option( 'admin_email' ), 'report_freq' => 'weekly',
		'report_sites' => array_fill_keys( array_keys( cbv_sites() ), 1 ), 'goals' => cbv_default_goals(), 'api' => array(), 'hide_ips' => array() );
	return is_array( $s ) ? array_merge( $d, $s ) : $d;
}
function cbv_settings_save( $s ) { update_option( 'cbv_settings', $s, false ); }

add_filter( 'cbv_boot', function ( $b ) { $s = cbv_settings(); $b['goals'] = $s['goals']; $b['hide'] = array_values( (array) $s['hide_ips'] ); return $b; } );

add_action( 'rest_api_init', function () {
	register_rest_route( 'cbv/v1', '/settings', array(
		array( 'methods' => 'GET', 'callback' => 'cbv_r_settings_get', 'permission_callback' => 'cbv_can' ),
		array( 'methods' => 'POST', 'callback' => 'cbv_r_settings_post', 'permission_callback' => 'cbv_can' ),
	) );
	// read-only API with a key (Settings → API)
	foreach ( array( 'visits' => 'cbv_r_visits', 'projects' => 'cbv_r_projects', 'report' => 'cbv_r_api_report', 'bots' => 'cbv_r_bots' ) as $r => $cb ) {
		register_rest_route( 'cbv/v1', '/api/' . $r, array( 'methods' => 'GET', 'callback' => $cb, 'permission_callback' => 'cbv_api_key_ok' ) );
	}
} );

function cbv_r_settings_get() {
	$s = cbv_settings();
	$keys = array();
	foreach ( (array) $s['api'] as $k ) $keys[] = array( 'id' => $k['id'], 'hint' => $k['hint'], 'name' => $k['name'], 'at' => $k['at'], 'used' => $k['used'] ?? 0 );
	$q = (array) get_option( 'cbv_alert_queue', array() );
	return array( 'alert_to' => $s['alert_to'], 'isp_alerts' => array_values( (array) $s['isp_alerts'] ), 'report_to' => $s['report_to'], 'report_freq' => $s['report_freq'],
		'report_sites' => $s['report_sites'], 'goals' => $s['goals'], 'hide_ips' => array_values( (array) $s['hide_ips'] ), 'my_ip' => cbv_ip_real(), 'api' => $keys, 'queued' => count( $q ), 'sites' => wp_list_pluck( cbv_sites(), 'name' ),
		'api_base' => rest_url( 'cbv/v1/api/' ), 'last_report' => get_option( 'cbv_last_report' ) );
}
function cbv_emails( $s ) {
	$out = array();
	foreach ( preg_split( '/[\s,;]+/', (string) $s ) as $e ) if ( is_email( $e ) ) $out[] = sanitize_email( $e );
	return implode( ', ', array_unique( $out ) );
}
function cbv_r_settings_post( WP_REST_Request $q ) {
	$b  = $q->get_json_params();
	$s  = cbv_settings();
	$op = (string) ( $b['op'] ?? 'save' );
	if ( 'save' === $op ) {
		if ( isset( $b['alert_to'] ) ) $s['alert_to'] = cbv_emails( $b['alert_to'] ) ?: (string) get_option( 'admin_email' );
		if ( isset( $b['report_to'] ) ) $s['report_to'] = cbv_emails( $b['report_to'] ) ?: (string) get_option( 'admin_email' );
		if ( isset( $b['report_freq'] ) && in_array( $b['report_freq'], array( 'daily', 'weekly', 'monthly', 'off' ), true ) ) $s['report_freq'] = $b['report_freq'];
		if ( isset( $b['report_sites'] ) && is_array( $b['report_sites'] ) ) { $rs = array(); foreach ( cbv_sites() as $k => $x ) $rs[ $k ] = empty( $b['report_sites'][ $k ] ) ? 0 : 1; $s['report_sites'] = $rs; }
		if ( isset( $b['goals'] ) && is_array( $b['goals'] ) ) {
			$g = array();
			foreach ( array_slice( $b['goals'], 0, 30 ) as $x ) {
				$n = trim( sanitize_text_field( (string) ( $x['n'] ?? '' ) ) ); $m = trim( sanitize_text_field( (string) ( $x['m'] ?? '' ) ) );
				if ( '' === $n || '' === $m ) continue;
				$g[] = array( 'id' => sanitize_key( $x['id'] ?? '' ) ?: 'g' . substr( md5( $n . $m ), 0, 6 ), 'n' => substr( $n, 0, 60 ), 't' => ( $x['t'] ?? '' ) === 'url' ? 'url' : 'event', 'm' => substr( $m, 0, 120 ) );
			}
			$s['goals'] = $g;
		}
		if ( isset( $b['isp_alerts'] ) && is_array( $b['isp_alerts'] ) ) {
			$i = array();
			foreach ( array_slice( $b['isp_alerts'], 0, 50 ) as $x ) { $asn = (int) ( $x['asn'] ?? 0 ); $nm = sanitize_text_field( (string) ( $x['name'] ?? '' ) ); if ( $asn || $nm ) $i[] = array( 'asn' => $asn, 'name' => substr( $nm, 0, 80 ) ); }
			$s['isp_alerts'] = $i;
		}
		cbv_settings_save( $s );
		return cbv_r_settings_get();
	}
	if ( 'hide_ip' === $op || 'unhide_ip' === $op ) {
		$ip = filter_var( trim( (string) ( $b['ip'] ?? '' ) ), FILTER_VALIDATE_IP );
		if ( ! $ip ) return new WP_Error( 'ip', 'That is not an IP address.', array( 'status' => 400 ) );
		$h = array_values( array_diff( (array) $s['hide_ips'], array( $ip ) ) );
		if ( 'hide_ip' === $op ) $h[] = $ip;
		$s['hide_ips'] = array_slice( $h, -200 );
		cbv_settings_save( $s );
		return cbv_r_settings_get();
	}
	if ( 'newkey' === $op ) {
		$key = 'cbv_' . wp_generate_password( 36, false, false );
		$s['api'][] = array( 'id' => substr( md5( $key ), 0, 8 ), 'hash' => hash( 'sha256', $key ), 'hint' => substr( $key, 0, 8 ) . '…' . substr( $key, -4 ), 'name' => substr( sanitize_text_field( (string) ( $b['name'] ?? 'API key' ) ), 0, 60 ), 'at' => time() );
		cbv_settings_save( $s );
		return array( 'key' => $key ) + cbv_r_settings_get();
	}
	if ( 'delkey' === $op ) {
		$s['api'] = array_values( array_filter( (array) $s['api'], function ( $k ) use ( $b ) { return $k['id'] !== ( $b['id'] ?? '' ); } ) );
		cbv_settings_save( $s );
		return cbv_r_settings_get();
	}
	if ( 'testreport' === $op ) {
		$site = isset( cbv_sites()[ $b['site'] ?? '' ] ) ? $b['site'] : cbv_home_site();
		$ok   = cbv_send_report( $site, $s['report_freq'] === 'off' ? 'weekly' : $s['report_freq'], true );
		return array( 'ok' => $ok, 'to' => $s['report_to'] );
	}
	return new WP_Error( 'bad', 'Unknown action', array( 'status' => 400 ) );
}

function cbv_api_key_ok( WP_REST_Request $q ) {
	$key = (string) ( $_SERVER['HTTP_X_CBV_KEY'] ?? ( $q['key'] ?? '' ) );
	if ( strlen( $key ) < 20 ) return false;
	$h = hash( 'sha256', $key );
	$s = cbv_settings();
	foreach ( (array) $s['api'] as $i => $k ) {
		if ( hash_equals( $k['hash'], $h ) ) {
			if ( ( $k['used'] ?? 0 ) < time() - 3600 ) { $s['api'][ $i ]['used'] = time(); cbv_settings_save( $s ); }
			return true;
		}
	}
	return false;
}
function cbv_r_api_report( WP_REST_Request $q ) {
	$site = isset( cbv_sites()[ $q['site'] ] ) ? $q['site'] : cbv_home_site();
	$t    = cbv_today();
	$f    = cbv_ymd( $q['from'], ( new DateTime( $t, cbv_tz() ) )->modify( '-6 days' )->format( 'Y-m-d' ) );
	$e    = cbv_ymd( $q['to'], $t );
	return cbv_report_data( array( $site ), $f, $e );
}

/* ---------- Shabbat ---------- */
function cbv_is_shabbat( $ts = null ) {
	$d = new DateTime( '@' . ( $ts ?: time() ) );
	$d->setTimezone( cbv_tz() );
	$w = (int) $d->format( 'N' ); $h = (int) $d->format( 'G' );
	return ( 5 === $w && $h >= 15 ) || 6 === $w;
}
function cbv_mail( $to, $subject, $html ) {
	if ( cbv_is_shabbat() ) return false;
	return wp_mail( $to, $subject, $html, array( 'Content-Type: text/html; charset=UTF-8' ) );
}

/* ---------- alerts ---------- */
function cbv_alert_check( $r, $lid ) {
	$s     = cbv_settings();
	$L     = cbv_labels()['l'];
	$why   = '';
	$tkey  = '';
	if ( $lid && ! empty( $L[ $lid ]['a'] ) ) { $why = $L[ $lid ]['n'] . ' is back'; $tkey = 'l' . $lid; }
	else foreach ( (array) $s['isp_alerts'] as $a ) {
		if ( ( $a['asn'] && (int) $a['asn'] === (int) $r['asn'] ) || ( ! $a['asn'] && $a['name'] && false !== stripos( $r['isp'], $a['name'] ) ) ) { $why = 'Visitor from ' . ( $r['isp'] ?: $a['name'] ); $tkey = 'i' . $r['ip']; break; }
	}
	if ( ! $why ) return;
	$t = 'cbv_al_' . md5( $tkey );
	if ( get_transient( $t ) ) return; // at most one email per visitor per 30 minutes (one per visit)
	set_transient( $t, 1, 30 * MINUTE_IN_SECONDS );
	$q   = (array) get_option( 'cbv_alert_queue', array() );
	$q[] = array( 'why' => $why, 'r' => $r, 'at' => time() );
	update_option( 'cbv_alert_queue', array_slice( $q, -100 ), false );
	if ( ! cbv_is_shabbat() ) cbv_alert_flush();
}
function cbv_alert_flush() {
	$q = (array) get_option( 'cbv_alert_queue', array() );
	if ( ! $q || cbv_is_shabbat() ) return;
	$s     = cbv_settings();
	$rows  = '';
	foreach ( $q as $a ) {
		$r    = $a['r'];
		$site = cbv_sites()[ $r['site'] ]['name'] ?? $r['site'];
		$link = CBV_URL . ( '/#/visitor?s=' . rawurlencode( $r['site'] ) . '&sid=' . rawurlencode( $r['sess'] ) . '&vid=' . rawurlencode( $r['vid'] ) . '&v=' . rawurlencode( $r['visit'] ) );
		$rows .= '<tr><td style="padding:10px 0;border-bottom:1px solid #eee"><b style="color:#1b4580">' . esc_html( $a['why'] ) . '</b><br>' . esc_html( $site . ( $r['page'] ? ' · ' . $r['page'] : '' ) ) .
			'<br><span style="color:#666">' . esc_html( wp_date( 'D j M, g:i a', $a['at'], cbv_tz() ) . ' · ' . trim( $r['md'] . ' ' . $r['br'] ) . ' · ' . $r['isp'] . ' (' . $r['ip'] . ')' ) . '</span><br><a href="' . esc_url( $link ) . '">See this visitor ›</a></td></tr>';
	}
	$subj = count( $q ) === 1 ? $q[0]['why'] . ' on ' . ( cbv_sites()[ $q[0]['r']['site'] ]['name'] ?? '' ) : count( $q ) . ' visitor alerts';
	$html = '<div style="font:15px/1.5 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#222;max-width:560px"><h2 style="color:#1b4580;margin:0 0 8px">Visitor alert</h2><table width="100%" cellpadding="0" cellspacing="0">' . $rows . '</table><p style="color:#888;font-size:12px">From Chabad Stats. Turn alerts off under Visitor Labels or Alerts, Reports &amp; API.</p></div>';
	if ( cbv_mail( $s['alert_to'], $subj, $html ) ) delete_option( 'cbv_alert_queue' );
}
add_filter( 'cron_schedules', function ( $s ) { $s['cbv_5min'] = array( 'interval' => 300, 'display' => 'Every 5 minutes' ); return $s; } );
add_action( 'cbv_alert_tick', 'cbv_alert_flush' );
add_action( 'init', function () {
	if ( ! wp_next_scheduled( 'cbv_alert_tick' ) ) wp_schedule_event( time() + 300, 'cbv_5min', 'cbv_alert_tick' );
	if ( ! wp_next_scheduled( 'cbv_report_tick' ) ) {
		$t = new DateTime( 'tomorrow 08:00', cbv_tz() );
		wp_schedule_event( $t->getTimestamp(), 'daily', 'cbv_report_tick' );
	}
} );

/* ---------- reports ---------- */
add_action( 'cbv_report_tick', function () {
	$s = cbv_settings();
	if ( 'off' === $s['report_freq'] || cbv_is_shabbat() ) return;
	$now = new DateTime( 'now', cbv_tz() );
	$dow = (int) $now->format( 'N' ); $dom = (int) $now->format( 'j' );
	$due = ( 'weekly' === $s['report_freq'] && 1 === $dow ) || ( 'daily' === $s['report_freq'] && 6 !== $dow ) || ( 'monthly' === $s['report_freq'] && ( 1 === $dom || ( 2 === $dom && 7 === $dow ) ) );
	if ( 'monthly' === $s['report_freq'] && 1 === $dom && 6 === $dow ) $due = false; // the 1st is Shabbat: send on the 2nd
	if ( ! $due ) return;
	foreach ( cbv_sites() as $k => $x ) if ( ! empty( $s['report_sites'][ $k ] ) ) cbv_send_report( $k, $s['report_freq'], false );
	update_option( 'cbv_last_report', time(), false );
} );

function cbv_report_range( $freq ) {
	$t = new DateTime( 'today', cbv_tz() );
	if ( 'daily' === $freq ) {
		$y = ( clone $t )->modify( '-1 day' );
		if ( 7 === (int) $t->format( 'N' ) ) $y = ( clone $t )->modify( '-2 days' ); // Sunday report covers Friday + Shabbat
		$from = $y->format( 'Y-m-d' ); $to = ( clone $t )->modify( '-1 day' )->format( 'Y-m-d' );
		$n = count( cbv_days_between( $from, $to ) );
		return array( $from, $to, ( new DateTime( $from, cbv_tz() ) )->modify( "-$n days" )->format( 'Y-m-d' ), ( new DateTime( $from, cbv_tz() ) )->modify( '-1 day' )->format( 'Y-m-d' ) );
	}
	if ( 'monthly' === $freq ) {
		$a = ( clone $t )->modify( 'first day of last month' ); $b = ( clone $t )->modify( 'last day of last month' );
		$pa = ( clone $a )->modify( 'first day of last month' ); $pb = ( clone $a )->modify( 'last day of last month' );
		return array( $a->format( 'Y-m-d' ), $b->format( 'Y-m-d' ), $pa->format( 'Y-m-d' ), $pb->format( 'Y-m-d' ) );
	}
	$mon = ( clone $t )->modify( 'monday this week' )->modify( '-7 days' );
	return array( $mon->format( 'Y-m-d' ), ( clone $mon )->modify( '+6 days' )->format( 'Y-m-d' ), ( clone $mon )->modify( '-7 days' )->format( 'Y-m-d' ), ( clone $mon )->modify( '-1 day' )->format( 'Y-m-d' ) );
}

/** Traffic channel of a visit (same rules as the app). */
function cbv_channel( $v ) {
	parse_str( (string) ( $v['p'][0][2] ?? '' ), $q );
	$q   = array_change_key_case( $q );
	$d   = $v['r'] ? preg_replace( '/^(www|l|lm|m|mobile)\./', '', strtolower( $v['r'][0] ) ) : '';
	$med = strtolower( (string) ( $q['utm_medium'] ?? '' ) ); $us = strtolower( (string) ( $q['utm_source'] ?? '' ) );
	if ( ! empty( $q['gclid'] ) || ! empty( $q['gad_source'] ) || ! empty( $q['gbraid'] ) || ! empty( $q['wbraid'] ) || ! empty( $q['msclkid'] ) || preg_match( '/^(cpc|ppc|paid|paidsocial|paid_social|cpm|display|ads?)$/', $med ) || ( ! empty( $q['fbclid'] ) && ( ! empty( $q['utm_id'] ) || ! empty( $q['utm_campaign'] ) ) ) ) return array( 'paid', $q );
	if ( preg_match( '/^e-?mail$|newsletter/', $med ) || preg_match( '/newsletter|mail/', $us ) || ( $d && preg_match( '/mail\.google\.com$|outlook\.|mail\.yahoo|webmail|^mail\./', $d ) ) ) return array( 'email', $q );
	if ( preg_match( '/chatgpt\.com$|openai\.com$|perplexity\.ai$|claude\.ai$|gemini\.google\.com$|copilot\.microsoft\.com$|(^|\.)meta\.ai$|deepseek\.com$|grok\.com$/', $d . ' ' . $us ) ) return array( 'ai', $q );
	if ( preg_match( '/(^|\.)google\.|(^|\.)bing\.com$|(^|\.)yahoo\.|duckduckgo\.com$|ecosia\.org$|search\.brave\.com$|baidu\.com$|yandex\./', $d ) ) return array( 'search', $q );
	if ( preg_match( '/facebook\.com$|fb\.com$|instagram\.com$|^t\.co$|twitter\.com$|(^|\.)x\.com$|linkedin\.com$|lnkd\.in$|reddit\.com$|pinterest\.|youtube\.com$|youtu\.be$|tiktok\.com$|whatsapp\.com$|threads\.|nextdoor\.com$/', $d ) || ! empty( $q['fbclid'] ) || preg_match( '/social/', $med ) ) return array( 'social', $q );
	if ( $d || $us ) return array( 'referral', $q );
	return array( 'direct', $q );
}
function cbv_goal_hits( $v, $goals ) {
	$hit = array();
	foreach ( $goals as $g ) {
		$m = strtolower( $g['m'] );
		if ( 'event' === $g['t'] ) { foreach ( $v['e'] as $e ) if ( strtolower( $e[1] ) === $m ) { $hit[] = $g['id']; break; } }
		else foreach ( $v['p'] as $p ) if ( false !== strpos( strtolower( $p[1] . ( $p[2] ? '?' . $p[2] : '' ) ), $m ) ) { $hit[] = $g['id']; break; }
	}
	return $hit;
}

/** All numbers for a report / API. */
function cbv_report_data( array $sites, $from, $to ) {
	$vs    = cbv_visits( $sites, cbv_day_ms( $from )[0], cbv_day_ms( $to )[1] );
	$goals = cbv_settings()['goals'];
	$days  = array();
	foreach ( cbv_days_between( $from, $to ) as $d ) $days[ $d ] = array( 'pv' => 0, 'u' => array(), 'n' => array() );
	$top = $entry = $exit = $src = $ref = $kw = $camp = $cc = $city = $dev = $br = $conv = array();
	$len = 0; $lenN = 0; $bounce = 0; $labels = array(); $paid = 0; $paidConv = 0;
	$host = function ( $v ) { return cbv_sites()[ $v['s'] ]['host']; };
	$inc = function ( &$a, $k, $n = 1 ) { if ( '' === $k || null === $k ) return; $a[ $k ] = ( $a[ $k ] ?? 0 ) + $n; };
	foreach ( $vs as $v ) {
		$vk = $v['s'] . ':' . ( $v['x']['vid'] ?? '' ?: $v['sid'] );
		foreach ( $v['p'] as $p ) { $d = wp_date( 'Y-m-d', (int) ( $p[0] / 1000 ), cbv_tz() ); if ( isset( $days[ $d ] ) ) $days[ $d ]['pv']++; $inc( $top, $p[1] ); }
		$d0 = wp_date( 'Y-m-d', (int) ( $v['t0'] / 1000 ), cbv_tz() );
		if ( isset( $days[ $d0 ] ) ) { $days[ $d0 ]['u'][ $vk ] = 1; if ( $v['nw'] ) $days[ $d0 ]['n'][ $vk ] = 1; }
		if ( $v['p'] ) { $inc( $entry, $v['p'][0][1] ); $inc( $exit, $v['p'][ count( $v['p'] ) - 1 ][1] ); }
		list( $ch, $q ) = cbv_channel( $v );
		$inc( $src, $ch );
		if ( $v['r'] ) $inc( $ref, preg_replace( '/^www\./', '', $v['r'][0] ) );
		parse_str( (string) ( $v['r'][2] ?? '' ), $rq );
		$k = (string) ( $rq['q'] ?? ( $rq['p'] ?? '' ) );
		if ( '' === $k && isset( $q['utm_term'] ) && ! preg_match( '/^[\d_-]+$/', $q['utm_term'] ) ) $k = $q['utm_term']; // ad ids are not keywords
		$inc( $kw, $k );
		$g = cbv_goal_hits( $v, $goals );
		foreach ( $g as $id ) $inc( $conv, $id );
		if ( 'paid' === $ch ) { $paid++; if ( $g ) $paidConv++; $inc( $camp, $q['utm_campaign'] ?? ( isset( $q['gad_campaignid'] ) ? 'Google Ads #' . $q['gad_campaignid'] : 'Ads' ) ); }
		$inc( $cc, $v['cc'] );
		$inc( $city, $v['ct'] ? $v['ct'] . ( $v['rg'] ? ', ' . preg_replace( '/^[A-Z]{2}-/', '', $v['rg'] ) : ', ' . $v['cc'] ) : '' );
		$inc( $dev, 'mobile' === $v['dv'] ? 'Mobile' : ( 'tablet' === $v['dv'] ? 'Tablet' : 'Desktop' ) );
		static $bn = array( 'ios' => 'Safari (iOS)', 'crios' => 'Chrome for iOS', 'edge-chromium' => 'Edge', 'samsung' => 'Samsung Internet', 'facebook' => 'Facebook app', 'instagram' => 'Instagram app', 'fxios' => 'Firefox for iOS', 'chromium-webview' => 'Android WebView', 'ios-webview' => 'iOS WebView' );
		$inc( $br, $v['x']['br'] ?? '' ? preg_replace( '/ [\d.]+$/', '', $v['x']['br'] ) : ( $bn[ $v['b'] ] ?? ucfirst( $v['b'] ) ) );
		if ( $v['n'] > 1 ) { $len += $v['t1'] - $v['t0']; $lenN++; } else $bounce++;
		if ( $v['lb'] ) $labels[ $v['lb'] ] = ( $labels[ $v['lb'] ] ?? 0 ) + 1;
	}
	global $wpdb;
	$in   = implode( ',', array_fill( 0, count( $sites ), '%s' ) );
	$args = array_merge( $sites, array( gmdate( 'Y-m-d H:i:s', (int) ( cbv_day_ms( $from )[0] / 1000 ) ), gmdate( 'Y-m-d H:i:s', (int) ( cbv_day_ms( $to )[1] / 1000 ) ) ) );
	$clk  = $wpdb->get_results( $wpdb->prepare( 'SELECT type, url, COUNT(*) n FROM ' . cbv_t()['c'] . " WHERE site IN ($in) AND created >= %s AND created < %s GROUP BY type, url ORDER BY n DESC", $args ), ARRAY_A );
	$exl = $dls = array();
	foreach ( $clk as $c ) { if ( 'download' === $c['type'] ) $dls[ $c['url'] ] = (int) $c['n']; else $exl[ $c['url'] ] = (int) $c['n']; }
	foreach ( array( 'top', 'entry', 'exit', 'src', 'ref', 'kw', 'camp', 'cc', 'city', 'dev', 'br' ) as $a ) arsort( $$a );
	$daily = array();
	foreach ( $days as $d => $x ) { $u = count( $x['u'] ); $n = count( $x['n'] ); $daily[ $d ] = array( 'pv' => $x['pv'], 'uv' => $u, 'first' => $n, 'ret' => $u - $n ); }
	$Ln = array();
	$LL = cbv_labels()['l'];
	foreach ( $labels as $id => $n ) if ( isset( $LL[ $id ] ) ) $Ln[ $LL[ $id ]['n'] ] = $n;
	return array( 'from' => $from, 'to' => $to, 'sessions' => count( $vs ), 'daily' => $daily, 'top' => $top, 'entry' => $entry, 'exit' => $exit, 'sources' => $src, 'referrers' => $ref, 'keywords' => $kw,
		'campaigns' => $camp, 'paid' => $paid, 'paid_conv' => $paidConv, 'conversions' => $conv, 'goals' => $goals, 'countries' => $cc, 'cities' => $city, 'devices' => $dev, 'browsers' => $br,
		'exit_links' => $exl, 'downloads' => $dls, 'avg_len' => $lenN ? round( $len / $lenN / 1000 ) : 0, 'bounce' => count( $vs ) ? round( $bounce / count( $vs ) * 100 ) : 0, 'labels' => $Ln );
}

function cbv_send_report( $site, $freq, $test ) {
	list( $f, $t, $pf, $pt ) = cbv_report_range( $freq );
	$cur  = cbv_report_data( array( $site ), $f, $t );
	$prev = cbv_report_data( array( $site ), $pf, $pt );
	$name = cbv_sites()[ $site ]['name'];
	$fmtd = function ( $d ) { return ( new DateTime( $d, cbv_tz() ) )->format( 'j M' ); };
	$label = $fmtd( $f ) . ' - ' . $fmtd( $t ) . ' ' . substr( $t, 0, 4 );
	$kind = array( 'daily' => 'Daily', 'weekly' => 'Weekly', 'monthly' => 'Monthly' )[ $freq ] ?? 'Weekly';
	$subj = $name . ' - ' . $kind . ' Stats Report ' . $label . ( $test ? ' (test)' : '' );
	$html = cbv_report_html( $site, $cur, $prev, $kind, $label );
	return cbv_mail( cbv_settings()['report_to'], $subj, $html );
}

function cbv_report_html( $site, $c, $p, $kind, $label ) {
	$S   = cbv_sites()[ $site ];
	$e   = 'esc_html';
	$nd  = max( 1, count( $c['daily'] ) ); $pd = max( 1, count( $p['daily'] ) );
	$sum = function ( $r, $k ) { return array_sum( array_column( $r['daily'], $k ) ); };
	$tile = function ( $t, $a, $b ) use ( $e ) {
		$ch = $b ? round( ( $a - $b ) / $b * 100 ) : ( $a ? 100 : 0 );
		$arrow = $ch >= 0 ? '<span style="color:#137333">▲ ' . $ch . '%</span>' : '<span style="color:#b3261e">▼ ' . abs( $ch ) . '%</span>';
		return '<td width="25%" style="padding:6px" valign="top"><div style="border:1px solid #e3e3e3;border-radius:10px;padding:10px 8px;text-align:center"><div style="font-size:12px;color:#666">' . $e( $t ) . '</div><div style="font-size:24px;font-weight:600;color:#222">' . number_format( $a, 1 ) . '</div><div style="font-size:11px;color:#888">Prev: ' . number_format( $b, 1 ) . '</div><div style="font-size:12px">' . $arrow . '</div></div></td>';
	};
	$list = function ( $title, $rows, $total = 0, $lim = 10, $fmt = null ) use ( $e ) {
		if ( ! $rows ) return '';
		$h = '<h3 style="font-size:16px;color:#1b4580;margin:22px 0 6px">' . $e( $title ) . '</h3><table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px">';
		foreach ( array_slice( $rows, 0, $lim, true ) as $k => $n ) $h .= '<tr><td style="padding:4px 0;border-bottom:1px solid #f0f0f0;word-break:break-all">' . ( $fmt ? $fmt( $k ) : $e( $k ) ) . '</td><td align="right" style="padding:4px 0 4px 8px;border-bottom:1px solid #f0f0f0;white-space:nowrap">' . number_format( $n ) . ( $total ? ' <span style="color:#888">(' . round( $n / $total * 100 ) . '%)</span>' : '' ) . '</td></tr>';
		return $h . '</table>';
	};
	$CH = array( 'direct' => 'Direct', 'search' => 'Organic Search', 'ai' => 'AI Chatbot', 'referral' => 'Website Referrals', 'social' => 'Organic Social', 'paid' => 'Paid Traffic', 'email' => 'Email' );
	$src = array(); foreach ( $c['sources'] as $k => $n ) $src[ $CH[ $k ] ?? $k ] = $n;
	$gl = array(); foreach ( $c['goals'] as $g ) $gl[ $g['n'] ] = $c['conversions'][ $g['id'] ] ?? 0;
	$cn = array(); foreach ( $c['countries'] as $k => $n ) $cn[ ( class_exists( 'Locale' ) ? Locale::getDisplayRegion( '-' . $k, 'en' ) : $k ) ] = $n;
	$dayrows = '';
	foreach ( $c['daily'] as $d => $x ) $dayrows .= '<tr><td style="padding:5px 4px;border-bottom:1px solid #f0f0f0">' . ( new DateTime( $d, cbv_tz() ) )->format( 'D j M' ) . '</td><td align="right" style="padding:5px 4px;border-bottom:1px solid #f0f0f0">' . $x['pv'] . '</td><td align="right" style="padding:5px 4px;border-bottom:1px solid #f0f0f0">' . $x['uv'] . '</td><td align="right" style="padding:5px 4px;border-bottom:1px solid #f0f0f0">' . $x['first'] . '</td><td align="right" style="padding:5px 4px;border-bottom:1px solid #f0f0f0">' . $x['ret'] . '</td></tr>';
	$tot = array( $sum( $c, 'pv' ), $sum( $c, 'uv' ), $sum( $c, 'first' ), $sum( $c, 'ret' ) );
	$dayrows .= '<tr style="font-weight:600"><td style="padding:5px 4px">Total</td><td align="right">' . $tot[0] . '</td><td align="right">' . $tot[1] . '</td><td align="right">' . $tot[2] . '</td><td align="right">' . $tot[3] . '</td></tr>';
	$dayrows .= '<tr style="color:#666"><td style="padding:5px 4px">Avg</td><td align="right">' . round( $tot[0] / $nd, 1 ) . '</td><td align="right">' . round( $tot[1] / $nd, 1 ) . '</td><td align="right">' . round( $tot[2] / $nd, 1 ) . '</td><td align="right">' . round( $tot[3] / $nd, 1 ) . '</td></tr>';
	$url  = function ( $path ) use ( $S, $e ) { return '<a href="' . esc_url( 'https://' . $S['host'] . $path ) . '" style="color:#0b57d0;text-decoration:none">' . $e( $path ) . '</a>'; };
	$lnk  = function ( $u ) use ( $e ) { return '<a href="' . esc_url( $u ) . '" style="color:#0b57d0;text-decoration:none">' . $e( preg_replace( '#^https?://(www\.)?#', '', $u ) ) . '</a>'; };
	$full = CBV_URL . ( '/?site=' . $site . '&view=summary#/summary?site=' . $site . '&r=custom&from=' . $c['from'] . '&to=' . $c['to'] );
	$h  = '<div style="background:#f6f8fc;padding:16px 8px"><table align="center" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#fff;border-radius:14px;font:14px/1.45 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#222"><tr><td style="padding:22px 20px">';
	$h .= '<div style="height:4px;background:linear-gradient(90deg,#1b4580,#2e6fd0);border-radius:2px;margin:-8px 0 16px"></div>';
	$h .= '<div style="font-size:13px;color:#666">' . $e( $kind ) . ' Stats Report</div><h1 style="margin:2px 0 0;font-size:22px;color:#1b4580"><a href="https://' . $e( $S['host'] ) . '/" style="color:#1b4580;text-decoration:none">' . $e( $S['name'] ) . '</a></h1><div style="color:#444">' . $e( $label ) . '</div>';
	$h .= '<h3 style="font-size:16px;color:#1b4580;margin:20px 0 4px">Average Daily Traffic</h3><table width="100%" cellpadding="0" cellspacing="0"><tr>' .
		$tile( 'Page Views', $tot[0] / $nd, $sum( $p, 'pv' ) / $pd ) . $tile( 'Unique Visits', $tot[1] / $nd, $sum( $p, 'uv' ) / $pd ) . '</tr><tr>' .
		$tile( 'First Time Visits', $tot[2] / $nd, $sum( $p, 'first' ) / $pd ) . $tile( 'Returning Visits', $tot[3] / $nd, $sum( $p, 'ret' ) / $pd ) . '</tr></table>';
	$h .= '<h3 style="font-size:16px;color:#1b4580;margin:22px 0 6px">Daily Traffic Breakdown</h3><table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px"><tr style="color:#666;font-size:12px"><td style="padding:4px">Day</td><td align="right">Page Views</td><td align="right">Unique Visits</td><td align="right">First Time</td><td align="right">Returning</td></tr>' . $dayrows . '</table>';
	$h .= '<p style="margin:14px 0 0;color:#444">Sessions: <b>' . number_format( $c['sessions'] ) . '</b> · Avg. session length (2+ pages): <b>' . gmdate( $c['avg_len'] >= 3600 ? 'G\h i\m' : 'i\m s\s', $c['avg_len'] ) . '</b> · Bounce rate: <b>' . $c['bounce'] . '%</b></p>';
	$h .= $list( 'Top Pages', $c['top'], $tot[0], 10, $url ) . $list( 'Entry Pages', $c['entry'], $c['sessions'], 10, $url ) . $list( 'Exit Pages', $c['exit'], $c['sessions'], 10, $url );
	$h .= $list( 'Traffic Sources', $src, $c['sessions'], 10 ) . $list( 'Top Referrers', $c['referrers'], $c['sessions'], 10 ) . $list( 'Search Keywords', $c['keywords'], 0, 10 );
	if ( $c['paid'] ) $h .= $list( 'Paid Traffic — ' . $c['paid'] . ' sessions, ' . $c['paid_conv'] . ' converted', $c['campaigns'], $c['paid'], 10 );
	$h .= $list( 'Conversions (sessions)', $gl, $c['sessions'], 20 );
	$h .= $list( 'Countries', $cn, $c['sessions'], 5 ) . $list( 'Cities', $c['cities'], $c['sessions'], 5 ) . $list( 'Devices', $c['devices'], $c['sessions'], 5 ) . $list( 'Browsers', $c['browsers'], $c['sessions'], 5 );
	$h .= $list( 'Exit Links', $c['exit_links'], 0, 5, $lnk ) . $list( 'Downloads', $c['downloads'], 0, 5, $lnk );
	if ( $c['labels'] ) $h .= $list( 'Labelled visitors seen', $c['labels'], 0, 20 );
	$h .= '<p style="text-align:center;margin:26px 0 8px"><a href="' . esc_url( $full ) . '" style="display:inline-block;background:#1b4580;color:#fff;text-decoration:none;padding:12px 22px;border-radius:24px;font-weight:600">View full report</a></p>';
	$h .= '<p style="color:#999;font-size:11px;text-align:center">From Chabad Stats, our own visitor records. Change or stop these emails: Chabad Stats → Alerts, Reports &amp; API.</p></td></tr></table></div>';
	return $h;
}

/* ---------- GiveWP donations → "donation" event ---------- */
// The donation form runs in an iframe without the tracker, so the server records the gift. The donor's IP + browser are
// saved when the donation is created (their own request), then sent with the event when GiveWP marks it complete.
add_action( 'give_insert_payment', function ( $payment_id ) {
	if ( ! function_exists( 'give_update_meta' ) ) return;
	$ua = substr( (string) ( $_SERVER['HTTP_USER_AGENT'] ?? '' ), 0, 400 );
	if ( $ua ) give_update_meta( $payment_id, '_cbv_ua', $ua );
	$ip = cbv_visitor_ip();
	if ( $ip ) give_update_meta( $payment_id, '_cbv_ip', $ip );
	$ref = (string) ( $_SERVER['HTTP_REFERER'] ?? '' );
	if ( $ref ) give_update_meta( $payment_id, '_cbv_ref', substr( $ref, 0, 500 ) );
}, 5 );
add_action( 'give_complete_donation', 'cbv_donation_event', 50 );
function cbv_donation_event( $payment_id, $name = 'donation' ) {
	if ( ! function_exists( 'give_get_meta' ) ) return false;
	$form  = (int) give_get_payment_form_id( $payment_id );
	$site  = cbv_home_site();
	$ua    = (string) give_get_meta( $payment_id, '_cbv_ua', true );
	$ip    = (string) give_get_meta( $payment_id, '_cbv_ip', true ) ?: (string) give_get_meta( $payment_id, '_give_payment_donor_ip', true );
	$ref   = (string) give_get_meta( $payment_id, '_cbv_ref', true );
	$path  = '/';
	if ( $ref && false === strpos( $ref, 'givewp-route' ) ) $path = (string) parse_url( $ref, PHP_URL_PATH ) ?: '/';
	$amount = function_exists( 'give_donation_amount' ) ? (float) give_donation_amount( $payment_id ) : 0;
	return cbv_event( $site, $name, array( 'form' => $form, 'amount' => round( $amount, 2 ) ), $path, $ip, $ua );
}
