<?php

if ( ! defined( 'ABSPATH' ) ) exit;

add_action( 'rest_api_init', function () {
	register_rest_route( 'cbv/v1', '/who', array( 'methods' => 'POST', 'callback' => 'cbv_r_who', 'permission_callback' => '__return_true' ) );
	register_rest_route( 'cbv/v1', '/click', array( 'methods' => 'POST', 'callback' => 'cbv_r_click', 'permission_callback' => '__return_true' ) );
	register_rest_route( 'cbv/v1', '/optout', array( 'methods' => 'POST', 'callback' => 'cbv_r_optout', 'permission_callback' => '__return_true' ) );
} );

function cbv_optout_list() { $l = get_option( 'cbv_optout', array() ); return is_array( $l ) ? $l : array(); }
function cbv_is_off( $vid ) { return $vid && isset( cbv_optout_list()[ $vid ] ); }
function cbv_r_optout( WP_REST_Request $req ) {
	$site = cbv_origin_site();
	if ( ! $site ) return new WP_REST_Response( array( 'ok' => 0 ), 403 );
	if ( ! cbv_rate_ok( 'optout', 20 ) ) return cbv_cors( new WP_REST_Response( array( 'ok' => 0 ), 429 ) );
	$b   = cbv_body();
	$vid = cbv_vid( $b['vid'] ?? '' );
	if ( ! $vid ) return cbv_cors( new WP_REST_Response( array( 'ok' => 1 ), 200 ) );
	$l = cbv_optout_list();
	if ( empty( $b['undo'] ) ) {
		$l[ $vid ] = time();
		global $wpdb;
		$t = cbv_t();
		$wpdb->delete( $t['v'], array( 'vid' => $vid ) );
		$wpdb->delete( $t['c'], array( 'vid' => $vid ) );
	} else {
		unset( $l[ $vid ] );
	}
	update_option( 'cbv_optout', array_slice( $l, -5000, null, true ), false );
	return cbv_cors( new WP_REST_Response( array( 'ok' => 1 ), 200 ) );
}

function cbv_origin_site() {
	$o = (string) ( $_SERVER['HTTP_ORIGIN'] ?? '' );
	if ( '' === $o ) $o = (string) ( $_SERVER['HTTP_REFERER'] ?? '' ); // some browsers leave Origin out on the same site
	return cbv_site_of_origin( $o );
}
function cbv_visitor_ip() { return cbv_ip_real(); }
function cbv_rate_ok( $what, $max ) {
	$k = 'cbv_rl_' . $what . '_' . md5( cbv_visitor_ip() );
	$n = (int) get_transient( $k );
	if ( $n >= $max ) return false;
	set_transient( $k, $n + 1, 10 * MINUTE_IN_SECONDS );
	return true;
}
function cbv_body() {
	$raw = file_get_contents( 'php://input' );
	if ( strlen( $raw ) > 4000 ) return array();
	$j = json_decode( $raw, true );
	return is_array( $j ) ? $j : array();
}
function cbv_cors( WP_REST_Response $r ) {
	$o = (string) ( $_SERVER['HTTP_ORIGIN'] ?? '' );
	if ( $o && cbv_site_of_origin( $o ) ) { $r->header( 'Access-Control-Allow-Origin', $o ); $r->header( 'Vary', 'Origin' ); }
	return $r;
}

function cbv_r_who( WP_REST_Request $req ) {
	$site = cbv_origin_site();
	if ( ! $site ) return new WP_REST_Response( array( 'ok' => 0 ), 403 );
	if ( ! cbv_rate_ok( 'who', 60 ) ) return cbv_cors( new WP_REST_Response( array( 'ok' => 0 ), 429 ) );
	$b     = cbv_body();
	$sess  = cbv_uuid( $b['s'] ?? '' );
	$visit = cbv_uuid( $b['v'] ?? '' );
	$vid   = cbv_vid( $b['vid'] ?? '' );
	if ( cbv_is_off( $vid ) ) return cbv_cors( new WP_REST_Response( array( 'ok' => 0, 'off' => 1 ), 200 ) );
	$ip    = cbv_visitor_ip();
	$ua    = substr( (string) ( $_SERVER['HTTP_USER_AGENT'] ?? '' ), 0, 400 );
	if ( in_array( $ip, (array) cbv_opt( 'skip_ips' ), true ) ) return cbv_cors( new WP_REST_Response( array( 'ok' => 0 ), 200 ) );
	$d     = cbv_ua( $ua, is_array( $b['ch'] ?? null ) ? $b['ch'] : array() );
	list( $asn, $isp ) = cbv_asn_lookup( $ip );
	$out = array( 'ok' => 1 );
	if ( $visit && $sess ) {
		global $wpdb;
		$t   = cbv_t()['v'];
		$now = gmdate( 'Y-m-d H:i:s' );
		$n   = $wpdb->query( $wpdb->prepare(
			"INSERT INTO $t (site, sess, visit, vid, ip, asn, isp, browser, os, model, ua, hits, created, updated) VALUES (%s,%s,%s,%s,%s,%d,%s,%s,%s,%s,%s,1,%s,%s)
			 ON DUPLICATE KEY UPDATE hits = hits + 1, updated = VALUES(updated), ip = VALUES(ip), asn = VALUES(asn), isp = VALUES(isp), vid = IF(VALUES(vid) = '', vid, VALUES(vid))",
			$site, $sess, $visit, $vid, $ip, $asn, $isp, $d['br'], $d['os'], $d['md'], $ua, $now, $now ) );
		if ( 1 === $n ) cbv_on_new_visit( array( 'site' => $site, 'sess' => $sess, 'visit' => $visit, 'vid' => $vid, 'ip' => $ip, 'asn' => $asn, 'isp' => $isp,
			'br' => $d['br'], 'os' => $d['os'], 'md' => $d['md'], 'page' => substr( (string) ( $b['p'] ?? '' ), 0, 300 ), 'ref' => esc_url_raw( substr( (string) ( $b['r'] ?? '' ), 0, 300 ) ) ) );
	}
	return cbv_cors( new WP_REST_Response( $out, 200 ) );
}

function cbv_r_click( WP_REST_Request $req ) {
	$site = cbv_origin_site();
	if ( ! $site ) return new WP_REST_Response( array( 'ok' => 0 ), 403 );
	if ( ! cbv_rate_ok( 'click', 120 ) ) return cbv_cors( new WP_REST_Response( array( 'ok' => 0 ), 429 ) );
	$b  = cbv_body();
	$ty = in_array( $b['ty'] ?? '', array( 'outbound', 'download' ), true ) ? $b['ty'] : '';
	$u  = esc_url_raw( (string) ( $b['u'] ?? '' ) );
	if ( ! $ty || ! $u ) return cbv_cors( new WP_REST_Response( array( 'ok' => 0 ), 400 ) );
	if ( cbv_is_off( cbv_vid( $b['vid'] ?? '' ) ) ) return cbv_cors( new WP_REST_Response( array( 'ok' => 0, 'off' => 1 ), 200 ) );
	global $wpdb;
	$wpdb->insert( cbv_t()['c'], array( 'site' => $site, 'sess' => cbv_uuid( $b['s'] ?? '' ), 'visit' => cbv_uuid( $b['v'] ?? '' ), 'vid' => cbv_vid( $b['vid'] ?? '' ),
		'type' => $ty, 'url' => substr( $u, 0, 800 ), 'page' => substr( sanitize_text_field( (string) ( $b['pg'] ?? '' ) ), 0, 600 ), 'created' => gmdate( 'Y-m-d H:i:s' ) ) );
	return cbv_cors( new WP_REST_Response( array( 'ok' => 1 ), 200 ) );
}

/** A visit we have not seen before: keep labels attached (IP+device match → add the visitor id), then alerts. */
function cbv_on_new_visit( $r ) {
	$L   = cbv_labels();
	$idx = cbv_label_index();
	$keys = array();
	if ( $r['vid'] ) $keys[] = 'v:' . $r['vid'];
	$sig = cbv_ipsig( $r['ip'], $r['md'], $r['br'] );
	if ( $sig ) $keys[] = $sig;
	$lid = '';
	foreach ( $keys as $k ) if ( isset( $idx[ $k ] ) ) { $lid = $idx[ $k ]; break; }
	if ( $lid ) {
		$changed = false;
		foreach ( $keys as $k ) if ( ! isset( $idx[ $k ] ) ) { $L['l'][ $lid ]['k'][] = $k; $changed = true; }
		if ( $changed ) { $L['l'][ $lid ]['k'] = array_slice( array_values( array_unique( $L['l'][ $lid ]['k'] ) ), -60 ); cbv_labels_save( $L ); }
	}
	if ( function_exists( 'cbv_alert_check' ) ) cbv_alert_check( $r, $lid );
	do_action( 'cbv_new_visit', $r, $lid );
}

/* ---------- browser / OS / device model ---------- */
function cbv_ua( $ua, array $ch ) {
	$br = ''; $os = ''; $md = '';
	$v2 = function ( $v ) { $p = explode( '.', (string) $v ); return $p[0] . ( isset( $p[1] ) ? '.' . $p[1] : '' ); };
	$ios = preg_match( '/\((iPhone|iPad|iPod)/', $ua, $im );
	if ( preg_match( '/SamsungBrowser\/([\d.]+)/', $ua, $m ) ) $br = 'Samsung Internet ' . $v2( $m[1] );
	elseif ( preg_match( '/EdgA?\/([\d.]+)|EdgiOS\/([\d.]+)/', $ua, $m ) ) $br = 'Edge ' . $v2( $m[1] ?: $m[2] );
	elseif ( preg_match( '/OPR\/([\d.]+)/', $ua, $m ) ) $br = 'Opera ' . $v2( $m[1] );
	elseif ( preg_match( '/CriOS\/([\d.]+)/', $ua, $m ) ) $br = 'Chrome for ' . ( $ios ? $im[1] : 'iOS' ) . ' ' . $v2( $m[1] );
	elseif ( preg_match( '/FxiOS\/([\d.]+)/', $ua, $m ) ) $br = 'Firefox for iOS ' . $v2( $m[1] );
	elseif ( preg_match( '/FBAN|FBAV|FB_IAB/', $ua ) ) $br = 'Facebook app';
	elseif ( preg_match( '/Instagram/', $ua ) ) $br = 'Instagram app';
	elseif ( preg_match( '/GSA\/([\d.]+)/', $ua, $m ) ) $br = 'Google app ' . $v2( $m[1] );
	elseif ( preg_match( '/DuckDuckGo\/([\d.]+)/', $ua, $m ) ) $br = 'DuckDuckGo ' . $v2( $m[1] );
	elseif ( preg_match( '/Firefox\/([\d.]+)/', $ua, $m ) ) $br = 'Firefox ' . $v2( $m[1] );
	elseif ( preg_match( '/Chrome\/([\d.]+)/', $ua, $m ) ) $br = ( preg_match( '/; wv\)/', $ua ) ? 'Android WebView ' : 'Chrome ' ) . $v2( $m[1] );
	elseif ( preg_match( '/Version\/([\d.]+).*Safari/', $ua, $m ) ) $br = 'Safari ' . $v2( $m[1] );
	elseif ( preg_match( '/Safari/', $ua ) ) $br = 'Safari';
	// UA client hints carry the real full version (Chrome / Edge / Samsung freeze theirs)
	if ( ! empty( $ch['fv'] ) && is_array( $ch['fv'] ) && preg_match( '/^(Chrome|Edge|Opera|Samsung Internet|Android WebView) /', $br, $bm ) ) {
		$want = array( 'Chrome' => 'Google Chrome', 'Edge' => 'Microsoft Edge', 'Opera' => 'Opera', 'Samsung Internet' => 'Samsung Internet', 'Android WebView' => 'Android WebView' )[ $bm[1] ];
		foreach ( $ch['fv'] as $x ) if ( is_array( $x ) && ( $x['brand'] ?? '' ) === $want && ! empty( $x['version'] ) ) { $br = $bm[1] . ' ' . $v2( $x['version'] ); break; }
	}

	$pv = (string) ( $ch['pv'] ?? '' );
	if ( $ios ) {
		$os = preg_match( '/OS (\d+)_(\d+)/', $ua, $m ) ? 'iOS ' . $m[1] . '.' . $m[2] : 'iOS';
		$md = 'Apple ' . ( 'iPod' === $im[1] ? 'iPod' : $im[1] );
	} elseif ( preg_match( '/Android ?([\d.]*)/', $ua, $m ) ) {
		$ver = $pv ? explode( '.', $pv )[0] : $m[1];
		$os  = 'Android' . ( $ver && '10' !== $ver || $pv ? ' ' . $ver : '' );
		$model = trim( (string) ( $ch['md'] ?? '' ) );
		if ( '' === $model && preg_match( '/Android [\d.]+; ([^;)]+?)(?: Build|\))/', $ua, $mm ) && 'K' !== trim( $mm[1] ) ) $model = trim( $mm[1] );
		$md = cbv_model_name( $model );
	} elseif ( preg_match( '/Windows NT ([\d.]+)/', $ua, $m ) ) {
		$os = '10.0' === $m[1] ? ( $pv && (int) $pv >= 13 ? 'Win11' : ( $pv ? 'Win10' : 'Windows 10/11' ) ) : 'Windows ' . $m[1];
	} elseif ( preg_match( '/Macintosh/', $ua ) ) {
		$os = 'OS X'; // Safari/Chrome freeze the Mac version at 10.15.7
		if ( $pv ) $os = 'macOS ' . implode( '.', array_slice( explode( '.', $pv ), 0, 2 ) );
		$md = 'Apple Mac';
	} elseif ( preg_match( '/CrOS/', $ua ) ) {
		$os = 'ChromeOS';
		$md = 'Chromebook';
	} elseif ( preg_match( '/Linux/', $ua ) ) {
		$os = 'Linux';
	}
	return array( 'br' => substr( $br, 0, 80 ), 'os' => substr( $os, 0, 80 ), 'md' => substr( $md, 0, 80 ) );
}

function cbv_model_name( $m ) {
	$m = trim( (string) $m );
	if ( '' === $m ) return '';
	if ( preg_match( '/^SM-([A-Z])(\d{3})/i', $m, $x ) ) {
		$code = strtoupper( $x[1] ) . $x[2];
		static $sam = array(
			'S931' => 'Galaxy S25', 'S936' => 'Galaxy S25+', 'S938' => 'Galaxy S25 Ultra', 'S937' => 'Galaxy S25 Edge', 'S731' => 'Galaxy S25 FE',
			'S921' => 'Galaxy S24', 'S926' => 'Galaxy S24+', 'S928' => 'Galaxy S24 Ultra', 'S721' => 'Galaxy S24 FE',
			'S911' => 'Galaxy S23', 'S916' => 'Galaxy S23+', 'S918' => 'Galaxy S23 Ultra', 'S711' => 'Galaxy S23 FE',
			'S901' => 'Galaxy S22', 'S906' => 'Galaxy S22+', 'S908' => 'Galaxy S22 Ultra',
			'G991' => 'Galaxy S21 5G', 'G996' => 'Galaxy S21+ 5G', 'G998' => 'Galaxy S21 Ultra 5G', 'G990' => 'Galaxy S21 FE 5G',
			'G981' => 'Galaxy S20 5G', 'G986' => 'Galaxy S20+ 5G', 'G988' => 'Galaxy S20 Ultra 5G', 'G780' => 'Galaxy S20 FE', 'G781' => 'Galaxy S20 FE 5G',
			'G973' => 'Galaxy S10', 'G975' => 'Galaxy S10+', 'G970' => 'Galaxy S10e', 'N986' => 'Galaxy Note20 Ultra 5G', 'N981' => 'Galaxy Note20 5G', 'N975' => 'Galaxy Note10+',
			'F966' => 'Galaxy Z Fold7', 'F956' => 'Galaxy Z Fold6', 'F946' => 'Galaxy Z Fold5', 'F936' => 'Galaxy Z Fold4', 'F926' => 'Galaxy Z Fold3',
			'F766' => 'Galaxy Z Flip7', 'F741' => 'Galaxy Z Flip6', 'F731' => 'Galaxy Z Flip5', 'F721' => 'Galaxy Z Flip4', 'F711' => 'Galaxy Z Flip3',
			'A566' => 'Galaxy A56 5G', 'A556' => 'Galaxy A55 5G', 'A546' => 'Galaxy A54 5G', 'A536' => 'Galaxy A53 5G', 'A526' => 'Galaxy A52 5G',
			'A366' => 'Galaxy A36 5G', 'A356' => 'Galaxy A35 5G', 'A346' => 'Galaxy A34 5G', 'A266' => 'Galaxy A26 5G', 'A256' => 'Galaxy A25 5G', 'A236' => 'Galaxy A23 5G',
			'A166' => 'Galaxy A16 5G', 'A165' => 'Galaxy A16', 'A156' => 'Galaxy A15 5G', 'A155' => 'Galaxy A15', 'A146' => 'Galaxy A14 5G', 'A145' => 'Galaxy A14',
			'A136' => 'Galaxy A13 5G', 'A135' => 'Galaxy A13', 'A037' => 'Galaxy A03s', 'A035' => 'Galaxy A03', 'A102' => 'Galaxy A10e', 'A716' => 'Galaxy A71 5G', 'A516' => 'Galaxy A51 5G', 'A515' => 'Galaxy A51',
			'S166' => 'Galaxy A16 5G', 'S156' => 'Galaxy A15 5G', 'S146' => 'Galaxy A14 5G', 'S136' => 'Galaxy A13 5G', 'S134' => 'Galaxy A03s', 'S135' => 'Galaxy A02s', 'S236' => 'Galaxy A23 5G', 'S367' => 'Galaxy A36 5G',
		);
		if ( isset( $sam[ $code ] ) ) return 'Samsung ' . $sam[ $code ];
		if ( preg_match( '/^[XTP]/', $code ) ) return 'Samsung Galaxy Tab (' . $m . ')';
		return 'Samsung ' . $m;
	}
	if ( preg_match( '/^Pixel/i', $m ) ) return 'Google ' . $m;
	if ( preg_match( '/^moto/i', $m ) ) return 'Motorola ' . $m;
	if ( preg_match( '/^(LM-|LG)/i', $m ) ) return 'LG ' . $m;
	if ( preg_match( '/^(CPH|RMX)\d/i', $m ) ) return 'Oppo / OnePlus ' . $m;
	if ( preg_match( '/^(KB|LE|IN|NE|PJ|CPH)\d{4}/i', $m ) ) return 'OnePlus ' . $m;
	if ( preg_match( '/^(Redmi|POCO|Mi |M\d{4}|2\d{3}[A-Z0-9]{3,})/i', $m ) ) return 'Xiaomi ' . $m;
	if ( preg_match( '/^(TCL|T\d{3}[A-Z])/i', $m ) ) return 'TCL ' . $m;
	return $m;
}
